const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema({
  // Basic file information
  originalName: {
    type: String,
    required: true,
    trim: true
  },
  fileName: {
    type: String,
    required: true,
    unique: true
  },
  filePath: {
    type: String,
    required: true
  },
  mimeType: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    required: true
  },
  fileExtension: {
    type: String,
    required: true
  },

  // File metadata
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    trim: true,
    default: ''
  },
  tags: [{
    type: String,
    trim: true
  }],

  // Organization
  folderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Folder',
    default: null
  },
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

  // Public sharing
  isPublic: {
    type: Boolean,
    default: false
  },
  publicLink: {
    type: String,
    unique: true,
    sparse: true
  },
  publicExpiry: {
    type: Date,
    default: null
  },

  // Versioning
  version: {
    type: Number,
    default: 1
  },
  versions: [{
    version: Number,
    fileName: String,
    filePath: String,
    fileSize: Number,
    uploadedAt: {
      type: Date,
      default: Date.now
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    changeDescription: String
  }],

  // Thumbnail and preview
  thumbnailPath: {
    type: String,
    default: null
  },
  previewPath: {
    type: String,
    default: null
  },

  // File processing status
  processingStatus: {
    type: String,
    enum: ['pending', 'processing', 'completed', 'failed'],
    default: 'pending'
  },
  processingError: {
    type: String,
    default: null
  },

  // Security and access
  isEncrypted: {
    type: Boolean,
    default: false
  },
  encryptionKey: {
    type: String,
    default: null
  },

  // Analytics
  downloadCount: {
    type: Number,
    default: 0
  },
  viewCount: {
    type: Number,
    default: 0
  },
  lastAccessed: {
    type: Date,
    default: null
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
fileSchema.index({ owner: 1, isDeleted: 1 });
fileSchema.index({ folderId: 1, isDeleted: 1 });
fileSchema.index({ collectionId: 1, isDeleted: 1 });
fileSchema.index({ tags: 1, isDeleted: 1 });
fileSchema.index({ publicLink: 1 });
fileSchema.index({ 'sharedWith.user': 1, isDeleted: 1 });

// Virtual for file type category
fileSchema.virtual('fileType').get(function () {
  const mimeType = this.mimeType;
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.includes('pdf')) return 'pdf';
  if (mimeType.includes('document') || mimeType.includes('word')) return 'document';
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'spreadsheet';
  if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) return 'presentation';
  if (mimeType.includes('text/') || mimeType.includes('markdown')) return 'text';
  if (mimeType.includes('archive') || mimeType.includes('zip')) return 'archive';
  return 'other';
});

// Virtual for formatted file size
fileSchema.virtual('formattedSize').get(function () {
  const bytes = this.fileSize;
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
});

// Virtual for is image
fileSchema.virtual('isImage').get(function () {
  return this.mimeType.startsWith('image/');
});

// Virtual for is video
fileSchema.virtual('isVideo').get(function () {
  return this.mimeType.startsWith('video/');
});

// Virtual for is audio
fileSchema.virtual('isAudio').get(function () {
  return this.mimeType.startsWith('audio/');
});

// Virtual for is document
fileSchema.virtual('isDocument').get(function () {
  return this.mimeType.includes('document') ||
    this.mimeType.includes('pdf') ||
    this.mimeType.includes('text/');
});

// Methods
fileSchema.methods.generatePublicLink = function () {
  const crypto = require('crypto');
  this.publicLink = crypto.randomBytes(32).toString('hex');
  return this.publicLink;
};

fileSchema.methods.incrementDownloadCount = function () {
  this.downloadCount += 1;
  this.lastAccessed = new Date();
  return this.save();
};

fileSchema.methods.incrementViewCount = function () {
  this.viewCount += 1;
  this.lastAccessed = new Date();
  return this.save();
};

fileSchema.methods.addVersion = function (fileData, uploadedBy, changeDescription) {
  const newVersion = {
    version: this.version + 1,
    fileName: fileData.fileName,
    filePath: fileData.filePath,
    fileSize: fileData.fileSize,
    uploadedAt: new Date(),
    uploadedBy: uploadedBy,
    changeDescription: changeDescription || 'File updated'
  };

  this.versions.push(newVersion);
  this.version = newVersion.version;
  this.fileName = fileData.fileName;
  this.filePath = fileData.filePath;
  this.fileSize = fileData.fileSize;

  return this.save();
};

fileSchema.methods.shareWithUser = function (userId, permission = 'view') {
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

fileSchema.methods.removeShare = function (userId) {
  this.sharedWith = this.sharedWith.filter(share => share.user.toString() !== userId.toString());
  return this.save();
};

fileSchema.methods.softDelete = function () {
  this.isDeleted = true;
  this.deletedAt = new Date();
  return this.save();
};

fileSchema.methods.restore = function () {
  this.isDeleted = false;
  this.deletedAt = null;
  return this.save();
};

// Static methods
fileSchema.statics.generateFileName = function (originalName) {
  const crypto = require('crypto');
  const timestamp = Date.now();
  const randomString = crypto.randomBytes(8).toString('hex');
  const extension = originalName.split('.').pop();
  return `${timestamp}_${randomString}.${extension}`;
};

fileSchema.statics.getFileStats = async function (userId) {
  const stats = await this.aggregate([
    { $match: { owner: new mongoose.Types.ObjectId(userId), isDeleted: false } },
    {
      $group: {
        _id: null,
        totalFiles: { $sum: 1 },
        totalSize: { $sum: '$fileSize' },
        averageSize: { $avg: '$fileSize' },
        fileTypes: { $addToSet: '$mimeType' }
      }
    }
  ]);

  return stats[0] || { totalFiles: 0, totalSize: 0, averageSize: 0, fileTypes: [] };
};

// Ensure virtuals are included in JSON output
fileSchema.set('toJSON', { virtuals: true });
fileSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('File', fileSchema);
