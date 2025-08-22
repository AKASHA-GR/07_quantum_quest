const mongoose = require('mongoose');

const CollectionSchema = new mongoose.Schema(
    {
        name: { type: String, required: true },
        description: { type: String, default: '' },
        parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Collection', default: null },
        author: { type: String, required: true },
        color: { type: String, default: '#3B82F6' }, // Default blue color
        icon: { type: String, default: 'folder' },
        isRoot: { type: Boolean, default: false }
    },
    { timestamps: true }
);

module.exports = mongoose.model('Collection', CollectionSchema);
