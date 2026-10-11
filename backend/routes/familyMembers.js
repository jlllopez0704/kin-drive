
const express = require('express');
const db = require('../database/database');

const router = express.Router();

// GET /api/family-members
router.get('/', (req, res) => {
    const members = db.prepare(`
        SELECT * FROM family_members
        ORDER BY id DESC
    `).all();

    res.json(members);
});

// POST /api/family-members
router.post('/', (req, res) => {
    const {
        first_name,
        last_name,
        relationship,
        birth_date,
        contact_number
    } = req.body;

    if (
        typeof first_name !== 'string' ||
        !first_name.trim() ||
        typeof last_name !== 'string' ||
        !last_name.trim()
    ) {
        return res.status(400).json({
            message: 'First name and last name are required.'
        });
    }

    const insertMember = db.prepare(`
        INSERT INTO family_members (
            first_name,
            last_name,
            relationship,
            birth_date,
            contact_number
        )
        VALUES (?, ?, ?, ?, ?)
    `);

    const result = insertMember.run(
        first_name.trim(),
        last_name.trim(),
        relationship || null,
        birth_date || null,
        contact_number || null
    );

    const member = db.prepare(`
        SELECT * FROM family_members WHERE id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(member);
});

// GET /api/family-members/:id
router.get('/:id', (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({
            message: 'Invalid family member ID.'
        });
    }

    const member = db.prepare(`
        SELECT * FROM family_members WHERE id = ?
    `).get(id);

    if (!member) {
        return res.status(404).json({
            message: 'Family member not found.'
        });
    }

    res.json(member);
});

// DELETE /api/family-members/:id
router.delete('/:id', (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({
            message: 'Invalid family member ID.'
        });
    }

    const result = db.prepare(`
        DELETE FROM family_members WHERE id = ?
    `).run(id);

    if (result.changes === 0) {
        return res.status(404).json({
            message: 'Family member not found.'
        });
    }

    res.status(204).send();
});

module.exports = router;
