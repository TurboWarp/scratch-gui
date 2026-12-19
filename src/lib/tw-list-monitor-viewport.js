class ListViewportTracker {
    /**
     * @param {Array<unknown>} initialList
     */
    constructor (initialList) {
        /** @type {Array<unknown>} */
        this._list = initialList;
        /** @type {number} */
        this._length = initialList.length;
        /** @type {number} */
        this._start = 0;
        /** @type {number} */
        this._stop = -1;
        /** @type {Array<unknown>} */
        this._rows = [];
    }

    /**
     * @param {Array<unknown>} list
     * @param {number} start
     * @param {number} stop
     */
    setRenderedRange (list, start, stop) {
        this._start = start;
        this._stop = stop;
        this._snapshot(list);
    }

    /**
     * @param {Array<unknown>} list
     * @returns {boolean}
     */
    _matches (list) {
        if (list !== this._list || list.length !== this._length) {
            return false;
        }
        const count = this._rows.length;
        for (let i = 0; i < count; i++) {
            if (!Object.is(list[this._start + i], this._rows[i])) {
                return false;
            }
        }
        return true;
    }

    /**
     * @param {Array<unknown>} list
     */
    _snapshot (list) {
        this._list = list;
        this._length = list.length;
        this._rows.length = 0;
        const stop = Math.min(this._stop, list.length - 1);
        for (let i = this._start; i <= stop; i++) {
            this._rows.push(list[i]);
        }
    }

    /**
     * @param {Array<unknown>} list
     * @returns {boolean}
     */
    update (list) {
        if (this._matches(list)) {
            return false;
        }
        this._snapshot(list);
        return true;
    }
}

export default ListViewportTracker;
