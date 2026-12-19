import React from 'react';
import PropTypes from 'prop-types';
import VM from 'scratch-vm';
import ScalarMonitorValue from '../../containers/scalar-monitor-value.jsx';
import styles from './monitor.css';

const DefaultMonitor = ({categoryColor, id, label, vm}) => (
    <div className={styles.defaultMonitor}>
        <div className={styles.row}>
            <div className={styles.label}>
                {label}
            </div>
            <ScalarMonitorValue
                className={styles.value}
                id={id}
                style={{
                    background: categoryColor.background,
                    color: categoryColor.text
                }}
                vm={vm}
            />
        </div>
    </div>
);

DefaultMonitor.propTypes = {
    categoryColor: PropTypes.shape({
        background: PropTypes.string.isRequired,
        text: PropTypes.string.isRequired
    }).isRequired,
    id: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    vm: PropTypes.instanceOf(VM).isRequired
};

export default DefaultMonitor;
