const crypto = require('crypto');

/**
 * Hash a password using PBKDF2 with salt.
 * @param {string} password 
 * @returns {string} salt:hash format
 */
function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return `${salt}:${hash}`;
}

/**
 * Verify password against stored salt:hash string.
 * @param {string} password 
 * @param {string} storedHash 
 * @returns {boolean}
 */
function verifyPassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(':')) {
        return false;
    }
    const [salt, key] = storedHash.split(':');
    const hashToVerify = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(hashToVerify, 'hex'));
}

module.exports = {
    hashPassword,
    verifyPassword
};
