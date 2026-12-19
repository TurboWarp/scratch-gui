import bindAll from 'lodash.bindall';
import PropTypes from 'prop-types';
import React from 'react';
import VM from 'scratch-vm';
import {setVariableValue} from '../lib/variable-utils';
import {formatMonitorValue, getMonitorValue} from '../lib/monitor-adapter.js';

import SliderMonitorComponent from '../components/monitor/slider-monitor.jsx';

class SliderMonitor extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleAfterExecute',
            'handleSliderUpdate'
        ]);

        const rawValue = getMonitorValue(props.vm, props.id);
        this.lastRawValue = rawValue;
        this.state = {
            value: formatMonitorValue(rawValue)
        };
    }
    componentDidMount () {
        this.props.vm.runtime.on('AFTER_EXECUTE', this.handleAfterExecute);
    }
    componentWillUnmount () {
        this.props.vm.runtime.off('AFTER_EXECUTE', this.handleAfterExecute);
    }
    handleAfterExecute () {
        const monitor = this.props.vm.runtime.getMonitorState().get(this.props.id);
        if (!monitor || !monitor.visible || Object.is(monitor.value, this.lastRawValue)) {
            return;
        }
        this.lastRawValue = monitor.value;
        const nextValue = formatMonitorValue(monitor.value);
        if (nextValue !== this.state.value) {
            this.setState({value: nextValue});
        }
    }
    handleSliderUpdate (e) {
        const numericValue = Number(e.target.value);
        this.lastRawValue = numericValue;
        this.setState({value: formatMonitorValue(numericValue)});
        const {vm, targetId, id: variableId} = this.props;
        setVariableValue(vm, targetId, variableId, numericValue);
    }
    render () {
        const {
            vm,
            ...props
        } = this.props;
        return (
            <SliderMonitorComponent
                {...props}
                value={this.state.value}
                onSliderUpdate={this.handleSliderUpdate}
            />
        );
    }
}

SliderMonitor.propTypes = {
    id: PropTypes.string.isRequired,
    targetId: PropTypes.string,
    vm: PropTypes.instanceOf(VM).isRequired
};

export default SliderMonitor;
