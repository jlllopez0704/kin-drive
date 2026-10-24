
const fs = require('fs');
const path = require('path');
const db = require('./database/database');

try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    db.exec(schema);

    console.log('KinDrive database initialized successfully.');
} catch (error) {
    console.error('Database initialization failed:', error.message);
    process.exitCode = 1;
} finally {
    db.close();
}
