const mongoose = require('mongoose');

const folderSchema = new mongoose.Schema({
    // Basic folder information
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        trim: true,
        default: ''
    },

    // Hierarchy
    parentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Folder',
        default: null
    },
    path: {
        type: String,
        required: true
    },
    level: {
        type: Number,
        default: 0
    },

    // Organization
    collectionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Collection',
        default: null
    },

    // Ownership and permissions
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    sharedWith: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        permission: {
            type: String,
            enum: ['view', 'edit', 'admin'],
            default: 'view'
        },
        sharedAt: {
            type: Date,
            default: Date.now
        }
    }],

    // Folder properties
    color: {
        type: String,
        default: '#3B82F6'
    },
    icon: {
        type: String,
        default: 'folder'
    },
    isDefault: {
        type: Boolean,
        default: false
    },
    isSystem: {
        type: Boolean,
        default: false
    },

    // Statistics
    fileCount: {
        type: Number,
        default: 0
    },
    folderCount: {
        type: Number,
        default: 0
    },
    totalSize: {
        type: Number,
        default: 0
    },

    // Soft delete
    isDeleted: {
        type: Boolean,
        default: false
    },
    deletedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

// Indexes for better performance
folderSchema.index({ owner: 1, isDeleted: 1 });
folderSchema.index({ parentId: 1, isDeleted: 1 });
folderSchema.index({ collectionId: 1, isDeleted: 1 });
folderSchema.index({ path: 1, owner: 1 });
folderSchema.index({ 'sharedWith.user': 1, isDeleted: 1 });

// Virtual for full path
folderSchema.virtual('fullPath').get(function () {
    return this.path;
});

// Virtual for formatted total size
folderSchema.virtual('formattedTotalSize').get(function () {
    const bytes = this.totalSize;
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
});

// Virtual for is root
folderSchema.virtual('isRoot').get(function () {
    return this.parentId === null;
});

// Methods
folderSchema.methods.updateStats = async function () {
    const File = mongoose.model('File');
    const Folder = mongoose.model('Folder');

    // Get file stats
    const fileStats = await File.aggregate([
        { $match: { folderId: this._id, isDeleted: false } },
        {
            $group: {
                _id: null,
                count: { $sum: 1 },
                totalSize: { $sum: '$fileSize' }
            }
        }
    ]);

    // Get subfolder stats
    const subfolderStats = await Folder.aggregate([
        { $match: { parentId: this._id, isDeleted: false } },
        {
            $group: {
                _id: null,
                count: { $sum: 1 }
            }
        }
    ]);

    this.fileCount = fileStats[0]?.count || 0;
    this.folderCount = subfolderStats[0]?.count || 0;
    this.totalSize = fileStats[0]?.totalSize || 0;

    return this.save();
};

folderSchema.methods.getChildren = async function () {
    const File = mongoose.model('File');
    const Folder = mongoose.model('Folder');

    const files = await File.find({ folderId: this._id, isDeleted: false })
        .sort({ createdAt: -1 })
        .lean();

    const folders = await Folder.find({ parentId: this._id, isDeleted: false })
        .sort({ name: 1 })
        .lean();

    return { files, folders };
};

folderSchema.methods.shareWithUser = function (userId, permission = 'view') {
    const existingShare = this.sharedWith.find(share => share.user.toString() === userId.toString());

    if (existingShare) {
        existingShare.permission = permission;
        existingShare.sharedAt = new Date();
    } else {
        this.sharedWith.push({
            user: userId,
            permission: permission,
            sharedAt: new Date()
        });
    }

    return this.save();
};

folderSchema.methods.removeShare = function (userId) {
    this.sharedWith = this.sharedWith.filter(share => share.user.toString() !== userId.toString());
    return this.save();
};

folderSchema.methods.softDelete = function () {
    this.isDeleted = true;
    this.deletedAt = new Date();
    return this.save();
};

folderSchema.methods.restore = function () {
    this.isDeleted = false;
    this.deletedAt = null;
    return this.save();
};

// Static methods
folderSchema.statics.createDefaultFolders = async function (userId) {
    const defaultFolders = [
        { name: 'Documents', description: 'General documents', icon: 'file-text', color: '#3B82F6' },
        { name: 'Images', description: 'Images and photos', icon: 'image', color: '#10B981' },
        { name: 'Videos', description: 'Video files', icon: 'video', color: '#F59E0B' },
        { name: 'Audio', description: 'Audio files', icon: 'music', color: '#8B5CF6' },
        { name: 'Archives', description: 'Compressed files', icon: 'archive', color: '#6B7280' }
    ];

    const createdFolders = [];

    for (const folderData of defaultFolders) {
        const folder = await this.create({
            ...folderData,
            owner: userId,
            path: `/${folderData.name}`,
            level: 0,
            isDefault: true
        });
        createdFolders.push(folder);
    }

    return createdFolders;
};

folderSchema.statics.getFolderTree = async function (userId, collectionId = null) {
    const matchQuery = { owner: userId, isDeleted: false };
    if (collectionId) {
        matchQuery.collectionId = collectionId;
    }

    const folders = await this.find(matchQuery)
        .sort({ level: 1, name: 1 })
        .lean();

    return this.buildTree(folders);
};

folderSchema.statics.buildTree = function (folders, parentId = null) {
    const tree = [];

    for (const folder of folders) {
        if (folder.parentId?.toString() === parentId?.toString()) {
            const children = this.buildTree(folders, folder._id);
            tree.push({
                ...folder,
                children
            });
        }
    }

    return tree;
};

// Ensure virtuals are included in JSON output
folderSchema.set('toJSON', { virtuals: true });
folderSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('Folder', folderSchema);
