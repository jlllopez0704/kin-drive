const crypto = require('crypto');

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;
const REFRESH_COOKIE = 'kindrive_refresh';
const secret = process.env.AUTH_ACCESS_TOKEN_SECRET || (process.env.NODE_ENV === 'production' ? null : crypto.randomBytes(32).toString('hex'));
if (!secret) throw new Error('AUTH_ACCESS_TOKEN_SECRET must be configured in production.');
if (Buffer.byteLength(secret) < 32) throw new Error('AUTH_ACCESS_TOKEN_SECRET must be at least 32 bytes.');

function signAccessToken(user, sessionId) {
    const now = Math.floor(Date.now() / 1000);
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const unsigned = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
        sub: user.id, sid: sessionId, ver: user.auth_version || 0, iat: now, exp: now + ACCESS_TTL_SECONDS,
    })}`;
    const signature = crypto.createHmac('sha256', secret).update(unsigned).digest('base64url');
    return `${unsigned}.${signature}`;
}

function verifyAccessToken(token) {
    const parts = typeof token === 'string' ? token.split('.') : [];
    if (parts.length !== 3) return null;
    const expected = crypto.createHmac('sha256', secret).update(`${parts[0]}.${parts[1]}`).digest();
    const actual = Buffer.from(parts[2], 'base64url');
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
    try {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        if (!Number.isSafeInteger(payload.sub) || !payload.sid || payload.exp <= Date.now() / 1000) return null;
        return payload;
    } catch {
        return null;
    }
}

function createOpaqueToken() { return crypto.randomBytes(32).toString('base64url'); }
function hashToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }

function readCookie(req, name) {
    for (const part of (req.headers.cookie || '').split(';')) {
        const [key, ...value] = part.trim().split('=');
        if (key === name) return decodeURIComponent(value.join('='));
    }
    return null;
}

function setRefreshCookie(res, token, rememberMe = true) {
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    const maxAge = rememberMe ? `; Max-Age=${REFRESH_TTL_SECONDS}` : '';
    res.setHeader('Set-Cookie', `${REFRESH_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/api/auth${maxAge}${secure}`);
}

function clearRefreshCookie(res) {
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    res.setHeader('Set-Cookie', `${REFRESH_COOKIE}=; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=0${secure}`);
}

module.exports = {
    ACCESS_TTL_SECONDS, REFRESH_TTL_SECONDS, REFRESH_COOKIE,
    signAccessToken, verifyAccessToken, createOpaqueToken, hashToken,
    readCookie, setRefreshCookie, clearRefreshCookie,
};
