import bindAll from 'lodash.bindall';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';
import {formatMonitorValue, getMonitorValue} from '../lib/monitor-adapter.js';

class ScalarMonitorValue extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleAfterExecute',
            'setRef'
        ]);
        this.element = null;
        this.lastRawValue = null;
        this.lastValue = '';
    }
    componentDidMount () {
        const rawValue = getMonitorValue(this.props.vm, this.props.id);
        const formatted = formatMonitorValue(rawValue);
        this.lastRawValue = rawValue;
        this.lastValue = formatted;
        this.element.textContent = formatted;
        this.props.vm.runtime.on('AFTER_EXECUTE', this.handleAfterExecute);
    }
    componentWillUnmount () {
        this.props.vm.runtime.off('AFTER_EXECUTE', this.handleAfterExecute);
    }
    setRef (element) {
        this.element = element;
    }
    handleAfterExecute () {
        const monitor = this.props.vm.runtime.getMonitorState().get(this.props.id);
        if (!monitor || !monitor.visible || Object.is(monitor.value, this.lastRawValue)) {
            return;
        }
        this.lastRawValue = monitor.value;
        const formatted = formatMonitorValue(monitor.value);
        if (formatted !== this.lastValue) {
            this.lastValue = formatted;
            this.element.textContent = formatted;
        }
    }
    render () {
        return (
            <div
                className={this.props.className}
                ref={this.setRef}
                style={this.props.style}
            />
        );
    }
}

ScalarMonitorValue.propTypes = {
    className: PropTypes.string,
    id: PropTypes.string.isRequired,
    style: PropTypes.object,
    vm: PropTypes.instanceOf(VM).isRequired
};

export default ScalarMonitorValue;
