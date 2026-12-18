// Based on WebSocketProvider from TurboWarp/packager (src/scaffolding/cloud.js).
// Method names are kept the same where possible so changes are easy to sync.

import log from './log.js';

const anonymizeUsername = username => {
    if (/^player\d{2,7}$/i.test(username)) {
        return 'player';
    }
    return username;
};

const normalizeCloudHost = cloudHost => {
    if (!cloudHost || (!cloudHost.includes('ws://') && !cloudHost.includes('wss://'))) {
        return (location.protocol === 'http:' ? 'ws://' : 'wss://') + cloudHost;
    }
    return cloudHost;
};

/**
 * @param {object} message A buffered message.
 * @param {string} name Variable name.
 * @returns {boolean} True if the message affects the variable.
 */
const messageAffectsVariable = (message, name) => message.name === name || message.new_name === name;

class CloudProvider {
    /**
     * Manages a WebSocket connection to a cloud variable server.
     * Messages are buffered and sent together once the current frame's scripts finish.
     * @param {string|string[]} cloudHost Servers to connect to. If an array, tries each one in turn.
     * @param {VirtualMachine} vm The VM to send variable updates to.
     * @param {string} username Username sent to the server.
     * @param {string} projectId Project ID sent to the server.
     */
    constructor (cloudHost, vm, username, projectId) {
        this.cloudHosts = (Array.isArray(cloudHost) ? cloudHost : [cloudHost]).map(normalizeCloudHost);
        this.vm = vm;
        this.username = anonymizeUsername(username);
        this.projectId = projectId;

        this.attemptedConnections = 0;
        /** @type {Array<{method: string, name?: string, new_name?: string, value?: unknown}>} */
        this.bufferedMessages = [];
        this.scheduledBufferedSend = false;
        /** @type {ReturnType<typeof setTimeout>|null} */
        this.reconnectTimeout = null;
        /** @type {WebSocket|null} */
        this.ws = null;

        this.openConnection = this.openConnection.bind(this);
        this._scheduledSendBufferedMessages = this._scheduledSendBufferedMessages.bind(this);

        this.openConnection();
    }

    /**
     * cloud-manager-hoc checks this to see if the provider is active.
     * @returns {WebSocket|null} The current connection.
     */
    get connection () {
        return this.ws;
    }

    openConnection () {
        this.currentCloudHost = this.cloudHosts[this.attemptedConnections % this.cloudHosts.length];
        this.attemptedConnections++;
        try {
            this.ws = new WebSocket(this.currentCloudHost);
        } catch (e) {
            log.warn('Could not open cloud connection', e);
            this.ws = null;
            return;
        }
        this.ws.onerror = this.onerror.bind(this);
        this.ws.onmessage = this.onmessage.bind(this);
        this.ws.onopen = this.onopen.bind(this);
        this.ws.onclose = this.onclose.bind(this);
    }

    onerror (event) {
        // Always followed by close, which handles reconnecting.
        log.error('Cloud WebSocket error', event);
    }

    onmessage (event) {
        for (const line of event.data.split('\n')) {
            if (line) {
                const parsed = JSON.parse(line);
                if (parsed.method === 'set') {
                    this.vm.postIOData('cloud', {
                        varUpdate: {
                            name: parsed.name,
                            value: parsed.value
                        }
                    });
                }
            }
        }
    }

    onopen () {
        this.attemptedConnections = 0;
        this.writeToServer({
            method: 'handshake'
        });
        this.sendBufferedMessages();
        log.info('Connected to cloud data server');
    }

    onclose (e) {
        // https://github.com/TurboWarp/cloud-server/blob/master/doc/protocol.md#status-codes
        if (e && e.code === 4002) {
            log.info('Cloud username is invalid; not reconnecting.');
            this.onInvalidUsername();
            return;
        }
        if (e && e.code === 4003) {
            log.info('Cloud server is full; not reconnecting.');
            return;
        }
        if (e && e.code === 4004) {
            log.info('Cloud variables are disabled for this project; not reconnecting.');
            return;
        }
        const timeout = Math.random() * (Math.pow(2, Math.min(this.attemptedConnections + 1, 5)) - 1) * 1000;
        log.info(`Cloud connection closed with code ${e && e.code}; reconnecting in ${Math.round(timeout)}ms`);
        this.reconnectTimeout = setTimeout(this.openConnection, timeout);
    }

    // replaced by cloud-manager-hoc
    onInvalidUsername () {}

    canWriteToServer () {
        return !!this.ws && this.ws.readyState === WebSocket.OPEN;
    }

    scheduleBufferedSend () {
        if (!this.scheduledBufferedSend) {
            this.scheduledBufferedSend = true;
            // Runs after the current frame's scripts, so we send at most once per frame.
            Promise.resolve().then(this._scheduledSendBufferedMessages);
        }
    }

    _scheduledSendBufferedMessages () {
        this.scheduledBufferedSend = false;
        if (this.canWriteToServer()) {
            this.sendBufferedMessages();
        }
    }

    sendBufferedMessages () {
        for (const message of this.bufferedMessages) {
            this.writeToServer(message);
        }
        this.bufferedMessages.length = 0;
    }

    bufferedWriteToServer (message) {
        this.bufferedMessages.push(message);
        this.scheduleBufferedSend();
    }

    writeToServer (message) {
        message.user = this.username;
        message.project_id = this.projectId;
        this.ws.send(JSON.stringify(message));
    }

    handleUpdateVariable (name, value) {
        // If this variable's latest buffered message is a set, replace its value.
        // Stop at any other message for it so eg. set, delete, set stays in order.
        for (let i = this.bufferedMessages.length - 1; i >= 0; i--) {
            const message = this.bufferedMessages[i];
            if (messageAffectsVariable(message, name)) {
                if (message.method === 'set') {
                    message.value = value;
                    return;
                }
                break;
            }
        }
        this.bufferedWriteToServer({
            method: 'set',
            name,
            value
        });
    }

    createVariable (name, value) {
        this.bufferedWriteToServer({
            method: 'create',
            name,
            value
        });
    }

    updateVariable (name, value) {
        this.handleUpdateVariable(name, value);
    }

    renameVariable (oldName, newName) {
        this.bufferedWriteToServer({
            method: 'rename',
            name: oldName,
            new_name: newName
        });
    }

    deleteVariable (name) {
        this.bufferedWriteToServer({
            method: 'delete',
            name
        });
    }

    /**
     * Close without reconnecting and drop all references to the project.
     */
    requestCloseConnection () {
        if (this.ws) {
            log.info('Closing cloud connection without reconnecting');
            this.ws.onclose = null;
            this.ws.onerror = null;
            this.ws.onmessage = null;
            this.ws.onopen = null;
            this.ws.close();
        }
        clearTimeout(this.reconnectTimeout);
        this.reconnectTimeout = null;
        this.ws = null;
        this.vm = null;
        this.username = null;
        this.projectId = null;
        this.bufferedMessages.length = 0;
    }
}

export default CloudProvider;
