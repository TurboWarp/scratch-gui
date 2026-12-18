import {test, beforeEach, afterEach, mock} from 'node:test';
import assert from 'node:assert/strict';
import CloudProvider from '../src/lib/cloud-provider.js';

class FakeWebSocket {
    constructor (url) {
        this.url = url;
        this.readyState = FakeWebSocket.CONNECTING;
        this.sent = [];
        this.closed = false;
        FakeWebSocket.instances.push(this);
    }
    send (data) {
        if (this.readyState !== FakeWebSocket.OPEN) {
            throw new Error('Not open');
        }
        this.sent.push(JSON.parse(data));
    }
    close () {
        this.closed = true;
        this.readyState = FakeWebSocket.CLOSED;
    }
    _open () {
        this.readyState = FakeWebSocket.OPEN;
        this.onopen();
    }
    _close (code) {
        this.readyState = FakeWebSocket.CLOSED;
        this.onclose({code});
    }
    _receive (data) {
        this.onmessage({data});
    }
}
FakeWebSocket.CONNECTING = 0;
FakeWebSocket.OPEN = 1;
FakeWebSocket.CLOSING = 2;
FakeWebSocket.CLOSED = 3;

const createVM = () => ({
    received: [],
    postIOData (device, data) {
        this.received.push([device, data]);
    }
});

// Buffered messages are sent in a microtask, after the current frame's scripts.
const endOfFrame = () => Promise.resolve();

const createConnectedProvider = () => {
    const provider = new CloudProvider('wss://example.com', createVM(), 'user', '123');
    const ws = provider.connection;
    ws._open();
    return {provider, ws};
};

const summarize = messages => messages.map(m => [m.method, m.name, m.value]);

beforeEach(() => {
    FakeWebSocket.instances = [];
    globalThis.WebSocket = FakeWebSocket;
    globalThis.location = {protocol: 'https:'};
    mock.timers.enable({apis: ['setTimeout']});
});

afterEach(() => {
    mock.timers.reset();
    mock.restoreAll();
});

test('adds protocol to cloud host if missing', () => {
    const a = new CloudProvider('example.com', createVM(), 'user', '123');
    assert.equal(a.connection.url, 'wss://example.com');
    const b = new CloudProvider('ws://localhost:9080', createVM(), 'user', '123');
    assert.equal(b.connection.url, 'ws://localhost:9080');
});

test('handshake includes anonymized username and project ID', () => {
    const provider = new CloudProvider('wss://example.com', createVM(), 'player1234', '123');
    provider.connection._open();
    assert.deepEqual(provider.connection.sent, [{method: 'handshake', user: 'player', project_id: '123'}]);
});

test('updates are sent at the end of the frame', async () => {
    const {provider, ws} = createConnectedProvider();
    provider.updateVariable('☁ a', 1);
    provider.updateVariable('☁ b', 2);
    provider.updateVariable('☁ c', 3);
    assert.equal(ws.sent.length, 1);
    await endOfFrame();
    assert.deepEqual(summarize(ws.sent.slice(1)), [
        ['set', '☁ a', 1],
        ['set', '☁ b', 2],
        ['set', '☁ c', 3]
    ]);
});

test('each variable is sent at most once per frame with its final value', async () => {
    const {provider, ws} = createConnectedProvider();
    provider.updateVariable('☁ a', 1);
    provider.updateVariable('☁ a', 2);
    provider.updateVariable('☁ b', 10);
    provider.updateVariable('☁ a', 3);
    await endOfFrame();
    provider.updateVariable('☁ a', 4);
    provider.updateVariable('☁ a', 5);
    await endOfFrame();
    assert.deepEqual(summarize(ws.sent.slice(1)), [
        ['set', '☁ a', 3],
        ['set', '☁ b', 10],
        ['set', '☁ a', 5]
    ]);
});

test('sets are not reordered across other messages for the same variable', async () => {
    const {provider, ws} = createConnectedProvider();
    provider.updateVariable('☁ a', 1);
    provider.deleteVariable('☁ a');
    provider.updateVariable('☁ a', 2);
    provider.renameVariable('☁ b', '☁ c');
    provider.updateVariable('☁ c', 3);
    provider.createVariable('☁ d', 4);
    provider.updateVariable('☁ d', 5);
    await endOfFrame();
    assert.deepEqual(ws.sent.slice(1).map(({user, project_id: projectId, ...m}) => m), [
        {method: 'set', name: '☁ a', value: 1},
        {method: 'delete', name: '☁ a'},
        {method: 'set', name: '☁ a', value: 2},
        {method: 'rename', name: '☁ b', new_name: '☁ c'},
        {method: 'set', name: '☁ c', value: 3},
        {method: 'create', name: '☁ d', value: 4},
        {method: 'set', name: '☁ d', value: 5}
    ]);
});

test('messages made while connecting are sent after handshake', async () => {
    const provider = new CloudProvider('wss://example.com', createVM(), 'user', '123');
    provider.createVariable('☁ a', 1);
    provider.updateVariable('☁ b', 2);
    provider.updateVariable('☁ b', 3);
    await endOfFrame();
    provider.connection._open();
    await endOfFrame();
    assert.deepEqual(summarize(provider.connection.sent), [
        ['handshake', undefined, undefined],
        ['create', '☁ a', 1],
        ['set', '☁ b', 3]
    ]);
});

test('reconnects and sends messages made while disconnected', async () => {
    mock.method(Math, 'random', () => 0);
    const {provider, ws} = createConnectedProvider();
    ws._close(1006);
    provider.updateVariable('☁ a', 1);
    provider.renameVariable('☁ b', '☁ c');
    await endOfFrame();
    mock.timers.tick(0);

    const ws2 = provider.connection;
    assert.notEqual(ws, ws2);
    ws2._open();
    assert.deepEqual(summarize(ws2.sent), [
        ['handshake', undefined, undefined],
        ['set', '☁ a', 1],
        ['rename', '☁ b', undefined]
    ]);
});

test('does not reconnect on special close codes', () => {
    for (const code of [4002, 4003, 4004]) {
        const {provider, ws} = createConnectedProvider();
        let invalidUsername = false;
        provider.onInvalidUsername = () => {
            invalidUsername = true;
        };
        ws._close(code);
        mock.timers.tick(100000);
        assert.equal(provider.connection, ws);
        assert.equal(invalidUsername, code === 4002);
    }
});

test('received sets are posted to the VM', () => {
    const {provider, ws} = createConnectedProvider();
    const vm = provider.vm;
    ws._receive('{"method":"set","name":"☁ a","value":"1"}\n{"method":"set","name":"☁ b","value":2}');
    assert.deepEqual(vm.received, [
        ['cloud', {varUpdate: {name: '☁ a', value: '1'}}],
        ['cloud', {varUpdate: {name: '☁ b', value: 2}}]
    ]);
});

test('requestCloseConnection closes without reconnecting or sending', async () => {
    mock.method(Math, 'random', () => 0);
    const {provider, ws} = createConnectedProvider();
    provider.updateVariable('☁ a', 1);
    provider.requestCloseConnection();
    await endOfFrame();
    mock.timers.tick(100000);
    assert.equal(ws.closed, true);
    assert.equal(ws.sent.length, 1);
    assert.equal(provider.connection, null);
    assert.equal(FakeWebSocket.instances.length, 1);
});

test('requestCloseConnection cancels pending reconnect', () => {
    mock.method(Math, 'random', () => 0.5);
    const {provider, ws} = createConnectedProvider();
    ws._close(1006);
    provider.requestCloseConnection();
    mock.timers.tick(100000);
    assert.equal(FakeWebSocket.instances.length, 1);
});
