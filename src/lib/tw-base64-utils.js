export const base64ToArrayBuffer = base64 => {
    if (typeof Uint8Array.fromBase64 === 'function') {
        return Uint8Array.fromBase64(base64).buffer;
    }
    const binaryString = atob(base64);
    const len = binaryString.length;
    const array = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        array[i] = binaryString.charCodeAt(i);
    }
    return array.buffer;
};

export const arrayBufferToBase64 = buffer => {
    const bytes = new Uint8Array(buffer);
    if (typeof bytes.toBase64 === 'function') {
        return bytes.toBase64();
    }

    const chunkSize = 3 * 8192;
    let base64 = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, i + chunkSize);
        base64 += btoa(String.fromCharCode.apply(null, chunk));
    }
    return base64;
};
