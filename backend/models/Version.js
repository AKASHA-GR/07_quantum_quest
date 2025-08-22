const mongoose = require('mongoose');

const versionSchema = new mongoose.Schema({
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    required: true,
    index: true
  },
  
  // Version identification
  versionId: {
    type: String,
    required: true,
    unique: true
  },
  
  // Git-like commit information
  commitHash: {
    type: String,
    required: true,
    unique: true
  },
  
  parentHash: {
    type: String,
    default: null // Root version has no parent
  },
  
  // Branch information
  branchName: {
    type: String,
    required: true,
    default: 'main'
  },
  
  // Commit metadata
  title: {
    type: String,
    required: true,
    trim: true
  },
  
  message: {
    type: String,
    trim: true
  },
  
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  authorName: {
    type: String,
    required: true
  },
  
  // Version content
  content: {
    type: String,
    required: true
  },
  
  // Change tracking
  changes: [{
    type: {
      type: String,
      enum: ['insert', 'delete', 'replace'],
      required: true
    },
    position: {
      start: Number,
      end: Number
    },
    oldText: String,
    newText: String,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  
  // File metadata
  fileSize: {
    type: Number,
    default: 0
  },
  
  wordCount: {
    type: Number,
    default: 0
  },
  
  // Tags and labels
  tags: [{
    name: {
      type: String,
      trim: true
    },
    color: {
      type: String,
      default: '#3B82F6'
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    addedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Merge information
  isMergeCommit: {
    type: Boolean,
    default: false
  },
  
  mergeFrom: {
    branchName: String,
    commitHash: String
  },
  
  // Status
  status: {
    type: String,
    enum: ['draft', 'published', 'archived'],
    default: 'published'
  },
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now
  },
  
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Indexes for efficient querying
versionSchema.index({ documentId: 1, branchName: 1 });
versionSchema.index({ documentId: 1, createdAt: -1 });
versionSchema.index({ commitHash: 1 });
versionSchema.index({ author: 1, createdAt: -1 });

// Virtual for commit short hash
versionSchema.virtual('shortHash').get(function() {
  return this.commitHash.substring(0, 8);
});

// Virtual for time ago
versionSchema.virtual('timeAgo').get(function() {
  const now = new Date();
  const diffInMinutes = Math.floor((now - this.createdAt) / (1000 * 60));
  
  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
  if (diffInMinutes < 43200) return `${Math.floor(diffInMinutes / 1440)}d ago`;
  return `${Math.floor(diffInMinutes / 43200)}mo ago`;
});

// Methods
versionSchema.methods.getDiff = function(otherVersion) {
  // Calculate diff between this version and another
  const changes = [];
  
  if (!otherVersion) {
    // Compare with parent
    return this.changes;
  }
  
  // Simple diff calculation (in production, use a proper diff library)
  const currentLines = this.content.split('\n');
  const otherLines = otherVersion.content.split('\n');
  
  let i = 0, j = 0;
  while (i < currentLines.length || j < otherLines.length) {
    if (i >= currentLines.length) {
      changes.push({
        type: 'insert',
        position: { start: i, end: i },
        newText: otherLines[j],
        timestamp: new Date()
      });
      j++;
    } else if (j >= otherLines.length) {
      changes.push({
        type: 'delete',
        position: { start: i, end: i },
        oldText: currentLines[i],
        timestamp: new Date()
      });
      i++;
    } else if (currentLines[i] !== otherLines[j]) {
      changes.push({
        type: 'replace',
        position: { start: i, end: i },
        oldText: currentLines[i],
        newText: otherLines[j],
        timestamp: new Date()
      });
      i++;
      j++;
    } else {
      i++;
      j++;
    }
  }
  
  return changes;
};

versionSchema.methods.addTag = function(tagName, color, userId) {
  const existingTag = this.tags.find(tag => tag.name === tagName);
  if (existingTag) {
    existingTag.color = color;
    existingTag.addedAt = new Date();
  } else {
    this.tags.push({
      name: tagName,
      color: color,
      addedBy: userId,
      addedAt: new Date()
    });
  }
  return this.save();
};

versionSchema.methods.removeTag = function(tagName) {
  this.tags = this.tags.filter(tag => tag.name !== tagName);
  return this.save();
};

// Static methods
versionSchema.statics.generateCommitHash = function(content, parentHash, timestamp) {
  const crypto = require('crypto');
  const data = `${content}${parentHash || ''}${timestamp || Date.now()}`;
  return crypto.createHash('sha1').update(data).digest('hex');
};

versionSchema.statics.generateVersionId = function() {
  return `v${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

// Pre-save middleware
versionSchema.pre('save', function(next) {
  // Generate commit hash if not provided
  if (!this.commitHash) {
    this.commitHash = this.constructor.generateCommitHash(
      this.content,
      this.parentHash,
      this.createdAt
    );
  }
  
  // Generate version ID if not provided
  if (!this.versionId) {
    this.versionId = this.constructor.generateVersionId();
  }
  
  // Calculate word count
  this.wordCount = this.content.split(/\s+/).filter(word => word.length > 0).length;
  
  // Calculate file size
  this.fileSize = Buffer.byteLength(this.content, 'utf8');
  
  next();
});

module.exports = mongoose.model('Version', versionSchema);
