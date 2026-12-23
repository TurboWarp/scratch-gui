import log from '../log';

const MAX_DIMENSION = 96; // 3x the maximum displayed size of 32px

/**
 * @param {string} url
 * @returns {Promise<HTMLImageElement>}
 */
const loadImage = url => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not load image'));
    image.src = url;
});

/**
 * @param {HTMLImageElement} image
 * @returns {Promise<string>}
 */
const renderThumbnail = image => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!image || image.height < 1 || image.width < 1) {
        canvas.width = canvas.height = MAX_DIMENSION;
        // drawImage can fail if image height/width is less than 1
        // Use blank image; the costume is too small to render anyway
    } else {
        if (image.height > image.width) {
            canvas.height = MAX_DIMENSION;
            canvas.width = Math.max(1, (MAX_DIMENSION / image.height) * image.width);
        } else {
            canvas.width = MAX_DIMENSION;
            canvas.height = Math.max(1, (MAX_DIMENSION / image.width) * image.height);
        }
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    }

    // PNG allows using transparency while JPEG does not.
    // A white background looks quite ugly in dark mode.
    return canvas.toDataURL('image/png').replace('data:image/png;base64,', '');
};

/**
 * @param {string} dataUrl
 * @returns {Promise<string|null>}
 */
const createThumbnail = async dataUrl => {
    try {
        return renderThumbnail(await loadImage(dataUrl));
    } catch (e) {
        log.error(e);
        return renderThumbnail(null);
    }
};

export default createThumbnail;
