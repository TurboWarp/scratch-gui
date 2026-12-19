import {base64ToArrayBuffer} from './tw-base64-utils';

/**
 * Convert a Base64 data URI to a Blob.
 * @param {string} dataURI the data uri to blobify
 * @return {Blob} a blob representing the data uri
 */
export default function dataURItoBlob (dataURI) {
    const [header, base64] = dataURI.split(',', 2);
    const type = header.slice(5).split(';')[0];
    return new Blob([base64ToArrayBuffer(base64)], {type});
}
