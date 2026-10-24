const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const dataDirectory = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDirectory, { recursive: true });

const databasePath = path.join(dataDirectory, 'homenest.db');
const db = new Database(databasePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

const schema = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
db.exec(schema);

function columns(table) {
    return db.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name);
}

const userColumns = columns('users');
if (!userColumns.includes('role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'standard'");
}
if (!userColumns.includes('auth_version')) {
    db.exec('ALTER TABLE users ADD COLUMN auth_version INTEGER NOT NULL DEFAULT 0');
}
db.prepare("UPDATE users SET role = 'administrator' WHERE role = 'admin'").run();
db.prepare("UPDATE users SET role = 'standard' WHERE role = 'user'").run();

const memberColumns = columns('family_members');
if (!memberColumns.includes('user_id')) {
    db.exec('ALTER TABLE family_members ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE SET NULL');
}

db.exec(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
        id TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at INTEGER NOT NULL,
        revoked_at INTEGER,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX IF NOT EXISTS refresh_tokens_user_id_idx ON refresh_tokens(user_id);
    CREATE TABLE IF NOT EXISTS download_tickets (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        file_path TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    );
    CREATE INDEX IF NOT EXISTS download_tickets_expires_at_idx ON download_tickets(expires_at);
`);

const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
if (userCount === 0) {
    const { hashPassword } = require('../utils/auth');
    const username = process.env.ADMIN_USERNAME || 'admin';
    const password = process.env.ADMIN_PASSWORD || 'admin123';
    db.prepare('INSERT INTO users (username, password_hash, name, role) VALUES (?, ?, ?, ?)')
        .run(username, hashPassword(password), 'Administrator', 'administrator');
    console.log(`Default user created: username="${username}" (role=administrator)`);
}

module.exports = db;
