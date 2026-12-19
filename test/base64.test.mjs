import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arrayBufferToBase64, base64ToArrayBuffer} from '../src/lib/tw-base64-utils.js';
import dataURItoBlob from '../src/lib/data-uri-to-blob.js';

const checkRoundTrips = () => {
    for (const length of [0, 1, 2, 24575, 24576, 24577, 100000]) {
        const bytes = Uint8Array.from({length}, (_, i) => i);
        const encoded = Buffer.from(bytes).toString('base64');
        assert.equal(arrayBufferToBase64(bytes.buffer), encoded);
        assert.deepEqual(base64ToArrayBuffer(encoded), bytes.buffer);
    }
};

test('Base64 round trips across chunk boundaries', checkRoundTrips);

test('Base64 round trips without native Uint8Array methods', () => {
    const {toBase64} = Uint8Array.prototype;
    const {fromBase64} = Uint8Array;
    try {
        Uint8Array.prototype.toBase64 = undefined;
        Uint8Array.fromBase64 = undefined;
        checkRoundTrips();
    } finally {
        Uint8Array.prototype.toBase64 = toBase64;
        Uint8Array.fromBase64 = fromBase64;
    }
});

test('thumbnail data URI preserves its MIME type and bytes', async () => {
    const blob = dataURItoBlob('data:image/png;base64,iVBORw0KGgo=');
    assert.equal(blob.type, 'image/png');
    assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]));
});
