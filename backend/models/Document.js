const mongoose = require('mongoose');

const DocumentSchema = new mongoose.Schema(
    {
        title: { type: String, required: true },
        content: { type: String, required: true },
        author: { type: String, required: true },
        collaborators: { type: Number, default: 1 },
        branch: { type: String, default: 'main' },
        status: { type: String, enum: ['draft', 'review', 'approved', 'published'], default: 'draft' },
        collectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Collection', default: null },
        tags: [{ type: String }],
        fileType: { type: String, enum: ['manual', 'pdf', 'docx', 'markdown'], default: 'manual' },
        originalFileName: { type: String }
    },
    { timestamps: true }
);

// Text index for full-text search
DocumentSchema.index({ title: 'text', content: 'text', tags: 'text' });

module.exports = mongoose.model('Document', DocumentSchema);
