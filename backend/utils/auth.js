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

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Check if a login session has expired.
 * A session expires if:
 * 1. It is missing or 0.
 * 2. At least 24 hours (1 day) have elapsed.
 * 3. The login calendar date is not the same as today's date (calendar day rollover).
 * 4. Clock anomaly (now < lastLoginAt).
 * @param {number} lastLoginAt - Timestamp in ms of user's last login
 * @param {number} [now=Date.now()]
 * @returns {boolean}
 */
function isLoginSessionExpired(lastLoginAt, now = Date.now()) {
    if (!lastLoginAt || typeof lastLoginAt !== 'number' || lastLoginAt <= 0) {
        return true;
    }
    if (now < lastLoginAt || now - lastLoginAt >= ONE_DAY_MS) {
        return true;
    }
    const loginDate = new Date(lastLoginAt);
    const currentDate = new Date(now);
    const sameLocalDate = (
        loginDate.getFullYear() === currentDate.getFullYear() &&
        loginDate.getMonth() === currentDate.getMonth() &&
        loginDate.getDate() === currentDate.getDate()
    );
    return !sameLocalDate;
}

module.exports = {
    hashPassword,
    verifyPassword,
    isLoginSessionExpired
};
