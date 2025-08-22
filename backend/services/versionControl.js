const Version = require('../models/Version');
const Branch = require('../models/Branch');
const Document = require('../models/Document');
const crypto = require('crypto');

class VersionControlService {
  // Create initial version for a new document
  async createInitialVersion(documentId, content, author, title = 'Initial commit', message = '') {
    try {
      // Generate initial commit hash
      const commitHash = this.generateCommitHash(content, null, Date.now());
      
      // Create initial version
      const version = await Version.create({
        documentId,
        content,
        author: author.id,
        authorName: author.fullName || `${author.firstName} ${author.lastName}`,
        title,
        message,
        commitHash,
        parentHash: null,
        branchName: 'main',
        changes: [],
        versionId: Version.generateVersionId()
      });

      // Create default branch
      await Branch.createDefaultBranch(documentId, author.id, commitHash);

      return version;
    } catch (error) {
      throw new Error(`Failed to create initial version: ${error.message}`);
    }
  }

  // Create a new commit/version
  async createCommit(documentId, content, author, title, message, branchName = 'main', parentHash = null) {
    try {
      // Get current branch head
      const branch = await Branch.findOne({ documentId, name: branchName });
      if (!branch) {
        throw new Error(`Branch '${branchName}' not found`);
      }

      // Use branch head as parent if not specified
      if (!parentHash) {
        parentHash = branch.headCommit;
      }

      // Generate commit hash
      const commitHash = this.generateCommitHash(content, parentHash, Date.now());

      // Calculate changes from parent
      const parentVersion = await Version.findOne({ commitHash: parentHash });
      const changes = parentVersion ? this.calculateChanges(parentVersion.content, content) : [];

      // Create new version
      const version = await Version.create({
        documentId,
        content,
        author: author.id,
        authorName: author.fullName || `${author.firstName} ${author.lastName}`,
        title,
        message,
        commitHash,
        parentHash,
        branchName,
        changes,
        versionId: Version.generateVersionId()
      });

      // Update branch head
      await branch.updateHead(commitHash);
      await branch.incrementCommitCount();
      await branch.addContributor(author.id);

      // Update document with latest content
      await Document.findByIdAndUpdate(documentId, {
        content,
        lastModified: new Date()
      });

      return version;
    } catch (error) {
      throw new Error(`Failed to create commit: ${error.message}`);
    }
  }

  // Get commit history for a document
  async getCommitHistory(documentId, branchName = 'main', limit = 50, offset = 0) {
    try {
      const versions = await Version.find({ documentId, branchName })
        .sort({ createdAt: -1 })
        .limit(limit)
        .skip(offset)
        .populate('author', 'fullName initials')
        .lean();

      return versions.map(version => ({
        ...version,
        shortHash: version.commitHash.substring(0, 8),
        timeAgo: this.getTimeAgo(version.createdAt)
      }));
    } catch (error) {
      throw new Error(`Failed to get commit history: ${error.message}`);
    }
  }

  // Get specific version by commit hash
  async getVersion(commitHash) {
    try {
      const version = await Version.findOne({ commitHash })
        .populate('author', 'fullName initials')
        .lean();

      if (!version) {
        throw new Error('Version not found');
      }

      return {
        ...version,
        shortHash: version.commitHash.substring(0, 8),
        timeAgo: this.getTimeAgo(version.createdAt)
      };
    } catch (error) {
      throw new Error(`Failed to get version: ${error.message}`);
    }
  }

  // Compare two versions
  async compareVersions(commitHash1, commitHash2) {
    try {
      const version1 = await Version.findOne({ commitHash: commitHash1 });
      const version2 = await Version.findOne({ commitHash: commitHash2 });

      if (!version1 || !version2) {
        throw new Error('One or both versions not found');
      }

      const diff = this.calculateDetailedDiff(version1.content, version2.content);
      
      return {
        version1: {
          commitHash: version1.commitHash,
          shortHash: version1.commitHash.substring(0, 8),
          title: version1.title,
          author: version1.authorName,
          createdAt: version1.createdAt
        },
        version2: {
          commitHash: version2.commitHash,
          shortHash: version2.commitHash.substring(0, 8),
          title: version2.title,
          author: version2.authorName,
          createdAt: version2.createdAt
        },
        diff,
        summary: {
          additions: diff.filter(d => d.type === 'insert').length,
          deletions: diff.filter(d => d.type === 'delete').length,
          modifications: diff.filter(d => d.type === 'replace').length
        }
      };
    } catch (error) {
      throw new Error(`Failed to compare versions: ${error.message}`);
    }
  }

  // Create a new branch
  async createBranch(documentId, branchName, displayName, description, fromBranch, author) {
    try {
      // Check if branch already exists
      const existingBranch = await Branch.findOne({ documentId, name: branchName });
      if (existingBranch) {
        throw new Error(`Branch '${branchName}' already exists`);
      }

      // Get source branch
      const sourceBranch = await Branch.findOne({ documentId, name: fromBranch });
      if (!sourceBranch) {
        throw new Error(`Source branch '${fromBranch}' not found`);
      }

      // Create new branch
      const newBranch = await Branch.createBranch(
        documentId,
        branchName,
        displayName,
        description,
        fromBranch,
        sourceBranch.headCommit,
        author.id
      );

      return newBranch;
    } catch (error) {
      throw new Error(`Failed to create branch: ${error.message}`);
    }
  }

  // Get all branches for a document
  async getBranches(documentId) {
    try {
      const branches = await Branch.find({ documentId, status: 'active' })
        .populate('createdBy', 'fullName')
        .populate('stats.contributors.user', 'fullName')
        .sort({ isDefault: -1, createdAt: -1 })
        .lean();

      return branches.map(branch => ({
        ...branch,
        lastCommitAgo: this.getTimeAgo(branch.stats.lastCommitAt)
      }));
    } catch (error) {
      throw new Error(`Failed to get branches: ${error.message}`);
    }
  }

  // Switch to a different branch
  async switchBranch(documentId, branchName) {
    try {
      const branch = await Branch.findOne({ documentId, name: branchName });
      if (!branch) {
        throw new Error(`Branch '${branchName}' not found`);
      }

      const version = await Version.findOne({ commitHash: branch.headCommit });
      if (!version) {
        throw new Error('Branch head version not found');
      }

      return {
        branch,
        version: {
          ...version.toObject(),
          shortHash: version.commitHash.substring(0, 8)
        }
      };
    } catch (error) {
      throw new Error(`Failed to switch branch: ${error.message}`);
    }
  }

  // Request a merge
  async requestMerge(documentId, sourceBranch, targetBranch, author) {
    try {
      const source = await Branch.findOne({ documentId, name: sourceBranch });
      const target = await Branch.findOne({ documentId, name: targetBranch });

      if (!source || !target) {
        throw new Error('Source or target branch not found');
      }

      // Check for conflicts
      const conflicts = await this.detectMergeConflicts(source.headCommit, target.headCommit);
      
      // Request merge
      await source.requestMerge(targetBranch, source.headCommit, author.id);

      return {
        mergeRequest: {
          sourceBranch,
          targetBranch,
          conflicts: conflicts.length > 0,
          conflictCount: conflicts.length
        },
        conflicts
      };
    } catch (error) {
      throw new Error(`Failed to request merge: ${error.message}`);
    }
  }

  // Execute a merge
  async executeMerge(documentId, sourceBranch, targetBranch, author, resolution = 'auto') {
    try {
      const source = await Branch.findOne({ documentId, name: sourceBranch });
      const target = await Branch.findOne({ documentId, name: targetBranch });

      if (!source || !target) {
        throw new Error('Source or target branch not found');
      }

      // Get versions
      const sourceVersion = await Version.findOne({ commitHash: source.headCommit });
      const targetVersion = await Version.findOne({ commitHash: target.headCommit });

      if (!sourceVersion || !targetVersion) {
        throw new Error('Source or target version not found');
      }

      // Merge content based on resolution
      let mergedContent;
      if (resolution === 'source') {
        mergedContent = sourceVersion.content;
      } else if (resolution === 'target') {
        mergedContent = targetVersion.content;
      } else {
        // Auto-merge (simple concatenation for now)
        mergedContent = this.autoMergeContent(sourceVersion.content, targetVersion.content);
      }

      // Create merge commit
      const mergeCommit = await this.createCommit(
        documentId,
        mergedContent,
        author,
        `Merge ${sourceBranch} into ${targetBranch}`,
        `Merge branch '${sourceBranch}' into '${targetBranch}'`,
        targetBranch,
        target.headCommit
      );

      // Mark merge as completed
      await source.completeMerge(author.id);
      await target.updateHead(mergeCommit.commitHash);

      return mergeCommit;
    } catch (error) {
      throw new Error(`Failed to execute merge: ${error.message}`);
    }
  }

  // Rollback to a previous version
  async rollback(documentId, commitHash, author, branchName = 'main') {
    try {
      const targetVersion = await Version.findOne({ commitHash });
      if (!targetVersion) {
        throw new Error('Target version not found');
      }

      // Create rollback commit
      const rollbackCommit = await this.createCommit(
        documentId,
        targetVersion.content,
        author,
        `Rollback to ${targetVersion.title}`,
        `Rollback to commit ${commitHash.substring(0, 8)}`,
        branchName
      );

      return rollbackCommit;
    } catch (error) {
      throw new Error(`Failed to rollback: ${error.message}`);
    }
  }

  // Add tag to a version
  async addTag(commitHash, tagName, color, userId) {
    try {
      const version = await Version.findOne({ commitHash });
      if (!version) {
        throw new Error('Version not found');
      }

      await version.addTag(tagName, color, userId);
      return version;
    } catch (error) {
      throw new Error(`Failed to add tag: ${error.message}`);
    }
  }

  // Remove tag from a version
  async removeTag(commitHash, tagName) {
    try {
      const version = await Version.findOne({ commitHash });
      if (!version) {
        throw new Error('Version not found');
      }

      await version.removeTag(tagName);
      return version;
    } catch (error) {
      throw new Error(`Failed to remove tag: ${error.message}`);
    }
  }

  // Utility methods
  generateCommitHash(content, parentHash, timestamp) {
    const data = `${content}${parentHash || ''}${timestamp}`;
    return crypto.createHash('sha1').update(data).digest('hex');
  }

  calculateChanges(oldContent, newContent) {
    const changes = [];
    const oldLines = oldContent.split('\n');
    const newLines = newContent.split('\n');

    let i = 0, j = 0;
    while (i < oldLines.length || j < newLines.length) {
      if (i >= oldLines.length) {
        changes.push({
          type: 'insert',
          position: { start: i, end: i },
          newText: newLines[j],
          timestamp: new Date()
        });
        j++;
      } else if (j >= newLines.length) {
        changes.push({
          type: 'delete',
          position: { start: i, end: i },
          oldText: oldLines[i],
          timestamp: new Date()
        });
        i++;
      } else if (oldLines[i] !== newLines[j]) {
        changes.push({
          type: 'replace',
          position: { start: i, end: i },
          oldText: oldLines[i],
          newText: newLines[j],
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
  }

  calculateDetailedDiff(oldContent, newContent) {
    // This is a simplified diff. In production, use a proper diff library
    const changes = [];
    const oldLines = oldContent.split('\n');
    const newLines = newContent.split('\n');

    for (let i = 0; i < Math.max(oldLines.length, newLines.length); i++) {
      if (i >= oldLines.length) {
        changes.push({
          type: 'insert',
          lineNumber: i + 1,
          oldText: '',
          newText: newLines[i]
        });
      } else if (i >= newLines.length) {
        changes.push({
          type: 'delete',
          lineNumber: i + 1,
          oldText: oldLines[i],
          newText: ''
        });
      } else if (oldLines[i] !== newLines[i]) {
        changes.push({
          type: 'replace',
          lineNumber: i + 1,
          oldText: oldLines[i],
          newText: newLines[i]
        });
      }
    }

    return changes;
  }

  async detectMergeConflicts(sourceCommit, targetCommit) {
    // Simplified conflict detection
    const sourceVersion = await Version.findOne({ commitHash: sourceCommit });
    const targetVersion = await Version.findOne({ commitHash: targetCommit });

    if (!sourceVersion || !targetVersion) {
      return [];
    }

    // Check for overlapping changes
    const conflicts = [];
    const sourceChanges = sourceVersion.changes;
    const targetChanges = targetVersion.changes;

    for (const sourceChange of sourceChanges) {
      for (const targetChange of targetChanges) {
        if (this.changesOverlap(sourceChange, targetChange)) {
          conflicts.push({
            type: 'overlapping_changes',
            sourceChange,
            targetChange,
            position: sourceChange.position
          });
        }
      }
    }

    return conflicts;
  }

  changesOverlap(change1, change2) {
    const pos1 = change1.position;
    const pos2 = change2.position;

    return !(pos1.end < pos2.start || pos2.end < pos1.start);
  }

  autoMergeContent(content1, content2) {
    // Simple auto-merge: concatenate with conflict markers
    return `${content1}\n\n--- MERGE CONFLICT ---\n\n${content2}`;
  }

  getTimeAgo(date) {
    const now = new Date();
    const diffInMinutes = Math.floor((now - date) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    if (diffInMinutes < 43200) return `${Math.floor(diffInMinutes / 1440)}d ago`;
    return `${Math.floor(diffInMinutes / 43200)}mo ago`;
  }
}

module.exports = new VersionControlService();
