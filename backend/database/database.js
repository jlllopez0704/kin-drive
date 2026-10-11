
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dataDirectory = path.join(__dirname, '..', 'data');

fs.mkdirSync(dataDirectory, { recursive: true });

const databasePath = path.join(dataDirectory, 'homenest.db');

const db = new Database(databasePath);

// Enable foreign key enforcement.
db.pragma('foreign_keys = ON');

// Create the family_members table.
db.exec(`
    CREATE TABLE IF NOT EXISTS family_members (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        relationship TEXT,
        birth_date TEXT,
        contact_number TEXT,
        created_at TEXT NOT NULL DEFAULT (
            strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        )
    );
`);

console.log('SQLite database connected.');

module.exports = db;
