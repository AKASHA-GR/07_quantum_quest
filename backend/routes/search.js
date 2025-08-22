const express = require('express');
const { query, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const Document = require('../models/Document');

const router = express.Router();

router.use(authenticateToken);

router.get('/', [
    query('q').notEmpty().withMessage('Query is required'),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('offset').optional().isInt({ min: 0 }).toInt(),
    query('collectionId').optional().isMongoId(),
    query('status').optional().isIn(['draft', 'review', 'approved', 'published'])
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ success: false, message: 'Validation failed', errors: errors.array() });
        }

        const { q, limit = 20, offset = 0, collectionId, status } = req.query;

        const match = {};
        if (collectionId) match.collectionId = collectionId;
        if (status) match.status = status;

        const results = await Document
            .find({ $text: { $search: q }, ...match }, { score: { $meta: 'textScore' } })
            .sort({ score: { $meta: 'textScore' }, updatedAt: -1 })
            .skip(offset)
            .limit(limit)
            .lean();

        const total = await Document.countDocuments({ $text: { $search: q }, ...match });

        res.json({ success: true, data: results, pagination: { total, limit, offset } });
    } catch (error) {
        console.error('Search error:', error);
        res.status(500).json({ success: false, message: 'Search failed' });
    }
});

module.exports = router;
