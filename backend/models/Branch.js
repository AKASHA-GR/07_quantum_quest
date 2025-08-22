const mongoose = require('mongoose');

const branchSchema = new mongoose.Schema({
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Document',
    required: true,
    index: true
  },
  
  // Branch identification
  name: {
    type: String,
    required: true,
    trim: true
  },
  
  // Branch metadata
  displayName: {
    type: String,
    required: true,
    trim: true
  },
  
  description: {
    type: String,
    trim: true
  },
  
  // Branch state
  isDefault: {
    type: Boolean,
    default: false
  },
  
  isProtected: {
    type: Boolean,
    default: false
  },
  
  // Current head commit
  headCommit: {
    type: String, // commit hash
    required: true
  },
  
  // Branch creation info
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  createdFrom: {
    branchName: String,
    commitHash: String
  },
  
  // Branch status
  status: {
    type: String,
    enum: ['active', 'merged', 'deleted'],
    default: 'active'
  },
  
  // Merge information
  mergeTarget: {
    branchName: String,
    commitHash: String,
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'merged'],
      default: 'pending'
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    requestedAt: Date,
    mergedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    mergedAt: Date
  },
  
  // Branch statistics
  stats: {
    commitCount: {
      type: Number,
      default: 0
    },
    lastCommitAt: Date,
    contributors: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      commitCount: {
        type: Number,
        default: 0
      },
      lastCommitAt: Date
    }]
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

// Indexes
branchSchema.index({ documentId: 1, name: 1 }, { unique: true });
branchSchema.index({ documentId: 1, isDefault: 1 });
branchSchema.index({ status: 1, createdAt: -1 });

// Virtual for branch short name
branchSchema.virtual('shortName').get(function() {
  return this.name.length > 20 ? this.name.substring(0, 20) + '...' : this.name;
});

// Virtual for time since last commit
branchSchema.virtual('lastCommitAgo').get(function() {
  if (!this.stats.lastCommitAt) return 'Never';
  
  const now = new Date();
  const diffInMinutes = Math.floor((now - this.stats.lastCommitAt) / (1000 * 60));
  
  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
  if (diffInMinutes < 43200) return `${Math.floor(diffInMinutes / 1440)}d ago`;
  return `${Math.floor(diffInMinutes / 43200)}mo ago`;
});

// Methods
branchSchema.methods.updateHead = function(commitHash) {
  this.headCommit = commitHash;
  this.stats.lastCommitAt = new Date();
  return this.save();
};

branchSchema.methods.incrementCommitCount = function() {
  this.stats.commitCount += 1;
  this.stats.lastCommitAt = new Date();
  return this.save();
};

branchSchema.methods.addContributor = function(userId) {
  const existingContributor = this.stats.contributors.find(
    c => c.user.toString() === userId.toString()
  );
  
  if (existingContributor) {
    existingContributor.commitCount += 1;
    existingContributor.lastCommitAt = new Date();
  } else {
    this.stats.contributors.push({
      user: userId,
      commitCount: 1,
      lastCommitAt: new Date()
    });
  }
  
  return this.save();
};

branchSchema.methods.requestMerge = function(targetBranch, commitHash, userId) {
  this.mergeTarget = {
    branchName: targetBranch,
    commitHash: commitHash,
    status: 'pending',
    requestedBy: userId,
    requestedAt: new Date()
  };
  return this.save();
};

branchSchema.methods.approveMerge = function(userId) {
  if (this.mergeTarget) {
    this.mergeTarget.status = 'approved';
  }
  return this.save();
};

branchSchema.methods.rejectMerge = function(userId) {
  if (this.mergeTarget) {
    this.mergeTarget.status = 'rejected';
  }
  return this.save();
};

branchSchema.methods.completeMerge = function(userId) {
  if (this.mergeTarget) {
    this.mergeTarget.status = 'merged';
    this.mergeTarget.mergedBy = userId;
    this.mergeTarget.mergedAt = new Date();
    this.status = 'merged';
  }
  return this.save();
};

// Static methods
branchSchema.statics.createDefaultBranch = function(documentId, userId, initialCommit) {
  return this.create({
    documentId: documentId,
    name: 'main',
    displayName: 'Main Branch',
    description: 'Default branch for this document',
    isDefault: true,
    headCommit: initialCommit,
    createdBy: userId,
    stats: {
      commitCount: 1,
      lastCommitAt: new Date(),
      contributors: [{
        user: userId,
        commitCount: 1,
        lastCommitAt: new Date()
      }]
    }
  });
};

branchSchema.statics.createBranch = function(documentId, name, displayName, description, fromBranch, commitHash, userId) {
  return this.create({
    documentId: documentId,
    name: name,
    displayName: displayName,
    description: description,
    headCommit: commitHash,
    createdBy: userId,
    createdFrom: {
      branchName: fromBranch,
      commitHash: commitHash
    },
    stats: {
      commitCount: 0,
      contributors: []
    }
  });
};

// Pre-save middleware
branchSchema.pre('save', function(next) {
  // Ensure only one default branch per document
  if (this.isDefault) {
    this.constructor.updateMany(
      { documentId: this.documentId, _id: { $ne: this._id } },
      { isDefault: false }
    ).exec();
  }
  
  next();
});

module.exports = mongoose.model('Branch', branchSchema);
