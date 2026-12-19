import OpcodeLabels from './opcode-labels.js';
import {safeStringify} from './tw-safe-stringify.js';

const isUndefined = a => typeof a === 'undefined';

/**
 * @param {unknown} value
 * @returns {string}
 */
export const formatMonitorValue = value => {
    // If value is a normal, round it to six decimal places. -0 is handled in safeStringify, so don't break it here.
    if (typeof value === 'number' && !Object.is(value, -0)) {
        value = Number(value.toFixed(6));
    }

    // Convert scalars to a string now. That should help avoid unnecessary re-renders in a few edge cases.
    return safeStringify(value);
};

/**
 * @param {object} block
 * @param {string} block.id
 * @param {string|null} [block.spriteName]
 * @param {string} block.opcode
 * @param {object} [block.params]
 * @param {import('scratch-vm')} [block.vm]
 * @returns {{id: string, label: string, category: string}}
 */
export const getMonitorMetadata = ({id, spriteName, opcode, params, vm}) => {
    // Extension monitors get their labels from the Runtime through `getLabelForOpcode`.
    // Other monitors' labels are hard-coded in `OpcodeLabels`.
    let {label, category, labelFn} = (vm && vm.runtime.getLabelForOpcode(opcode)) || OpcodeLabels.getLabel(opcode);

    // Use labelFn if provided for dynamic labelling (e.g. variables)
    if (!isUndefined(labelFn)) label = labelFn(params);

    // Append sprite name for sprite-specific monitors
    if (spriteName) {
        label = `${spriteName}: ${label}`;
    }

    return {id, label, category};
};

/**
 * @param {import('scratch-vm')} vm
 * @param {string} id
 * @returns {unknown}
 */
export const getMonitorValue = (vm, id) => {
    const monitor = vm.runtime.getMonitorState().get(id);
    return monitor ? monitor.value : undefined;
};

/**
 * Convert monitors from VM format to what the GUI needs to render.
 * - Convert opcode to a label and a category
 * @param {object} block - The monitor block data
 * @param {string} block.id - The id of the monitor block
 * @param {string} [block.mode] - The monitor display mode
 * @param {string} block.spriteName - Present only if the monitor applies only to the sprite
 *     with given target ID. The name of the target sprite when the monitor was created
 * @param {string} block.opcode - The opcode of the monitor
 * @param {object} block.params - Extra params to the monitor block
 * @param {string|number|Array} block.value - The monitor value
 * @param {import('scratch-vm')} block.vm - the VM instance which owns the block
 * @return {object} The adapted monitor with label and category
 */
export default function (block) {
    return {
        ...getMonitorMetadata(block),
        value: block.mode === 'list' ? block.value : formatMonitorValue(block.value)
    };
}
