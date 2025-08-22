const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const versionControlService = require('../services/versionControl');
const { authenticateToken, requireRole } = require('../middleware/auth');
const router = express.Router();

// Apply authentication to all routes
router.use(authenticateToken);

// Create initial version for a new document
router.post('/documents/:documentId/initial-version', [
  param('documentId').isMongoId().withMessage('Invalid document ID'),
  body('content').notEmpty().withMessage('Content is required'),
  body('title').optional().isString().default('Initial commit'),
  body('message').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId } = req.params;
    const { content, title, message } = req.body;
    const author = req.user;

    const version = await versionControlService.createInitialVersion(
      documentId,
      content,
      author,
      title,
      message
    );

    res.status(201).json({
      success: true,
      message: 'Initial version created successfully',
      data: {
        ...version.toObject(),
        shortHash: version.commitHash.substring(0, 8)
      }
    });
  } catch (error) {
    console.error('Create initial version error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Create a new commit
router.post('/documents/:documentId/commits', [
  param('documentId').isMongoId().withMessage('Invalid document ID'),
  body('content').notEmpty().withMessage('Content is required'),
  body('title').notEmpty().withMessage('Commit title is required'),
  body('message').optional().isString(),
  body('branchName').optional().isString().default('main'),
  body('parentHash').optional().isString()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId } = req.params;
    const { content, title, message, branchName, parentHash } = req.body;
    const author = req.user;

    const commit = await versionControlService.createCommit(
      documentId,
      content,
      author,
      title,
      message,
      branchName,
      parentHash
    );

    res.status(201).json({
      success: true,
      message: 'Commit created successfully',
      data: {
        ...commit.toObject(),
        shortHash: commit.commitHash.substring(0, 8)
      }
    });
  } catch (error) {
    console.error('Create commit error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get commit history
router.get('/documents/:documentId/commits', [
  param('documentId').isMongoId().withMessage('Invalid document ID'),
  query('branchName').optional().isString().default('main'),
  query('limit').optional().isInt({ min: 1, max: 100 }).default(50),
  query('offset').optional().isInt({ min: 0 }).default(0)
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId } = req.params;
    const { branchName, limit, offset } = req.query;

    const commits = await versionControlService.getCommitHistory(
      documentId,
      branchName,
      parseInt(limit),
      parseInt(offset)
    );

    res.json({
      success: true,
      data: commits
    });
  } catch (error) {
    console.error('Get commit history error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get specific version
router.get('/versions/:commitHash', [
  param('commitHash').isString().withMessage('Invalid commit hash')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { commitHash } = req.params;
    const version = await versionControlService.getVersion(commitHash);

    res.json({
      success: true,
      data: version
    });
  } catch (error) {
    console.error('Get version error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Compare two versions
router.get('/versions/compare', [
  query('commit1').isString().withMessage('First commit hash is required'),
  query('commit2').isString().withMessage('Second commit hash is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { commit1, commit2 } = req.query;
    const comparison = await versionControlService.compareVersions(commit1, commit2);

    res.json({
      success: true,
      data: comparison
    });
  } catch (error) {
    console.error('Compare versions error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Create a new branch
router.post('/documents/:documentId/branches', [
  param('documentId').isMongoId().withMessage('Invalid document ID'),
  body('name').notEmpty().withMessage('Branch name is required'),
  body('displayName').notEmpty().withMessage('Display name is required'),
  body('description').optional().isString(),
  body('fromBranch').optional().isString().default('main')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId } = req.params;
    const { name, displayName, description, fromBranch } = req.body;
    const author = req.user;

    const branch = await versionControlService.createBranch(
      documentId,
      name,
      displayName,
      description,
      fromBranch,
      author
    );

    res.status(201).json({
      success: true,
      message: 'Branch created successfully',
      data: branch
    });
  } catch (error) {
    console.error('Create branch error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get all branches for a document
router.get('/documents/:documentId/branches', [
  param('documentId').isMongoId().withMessage('Invalid document ID')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId } = req.params;
    const branches = await versionControlService.getBranches(documentId);

    res.json({
      success: true,
      data: branches
    });
  } catch (error) {
    console.error('Get branches error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Switch to a branch
router.post('/documents/:documentId/branches/:branchName/switch', [
  param('documentId').isMongoId().withMessage('Invalid document ID'),
  param('branchName').isString().withMessage('Branch name is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId, branchName } = req.params;
    const result = await versionControlService.switchBranch(documentId, branchName);

    res.json({
      success: true,
      message: `Switched to branch '${branchName}'`,
      data: result
    });
  } catch (error) {
    console.error('Switch branch error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Request a merge
router.post('/documents/:documentId/merges', [
  param('documentId').isMongoId().withMessage('Invalid document ID'),
  body('sourceBranch').notEmpty().withMessage('Source branch is required'),
  body('targetBranch').notEmpty().withMessage('Target branch is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId } = req.params;
    const { sourceBranch, targetBranch } = req.body;
    const author = req.user;

    const mergeRequest = await versionControlService.requestMerge(
      documentId,
      sourceBranch,
      targetBranch,
      author
    );

    res.status(201).json({
      success: true,
      message: 'Merge request created successfully',
      data: mergeRequest
    });
  } catch (error) {
    console.error('Request merge error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Execute a merge
router.post('/documents/:documentId/merges/execute', [
  param('documentId').isMongoId().withMessage('Invalid document ID'),
  body('sourceBranch').notEmpty().withMessage('Source branch is required'),
  body('targetBranch').notEmpty().withMessage('Target branch is required'),
  body('resolution').optional().isIn(['auto', 'source', 'target']).default('auto')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId } = req.params;
    const { sourceBranch, targetBranch, resolution } = req.body;
    const author = req.user;

    const mergeCommit = await versionControlService.executeMerge(
      documentId,
      sourceBranch,
      targetBranch,
      author,
      resolution
    );

    res.json({
      success: true,
      message: 'Merge completed successfully',
      data: {
        ...mergeCommit.toObject(),
        shortHash: mergeCommit.commitHash.substring(0, 8)
      }
    });
  } catch (error) {
    console.error('Execute merge error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Rollback to a previous version
router.post('/documents/:documentId/rollback', [
  param('documentId').isMongoId().withMessage('Invalid document ID'),
  body('commitHash').notEmpty().withMessage('Commit hash is required'),
  body('branchName').optional().isString().default('main')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId } = req.params;
    const { commitHash, branchName } = req.body;
    const author = req.user;

    const rollbackCommit = await versionControlService.rollback(
      documentId,
      commitHash,
      author,
      branchName
    );

    res.json({
      success: true,
      message: 'Rollback completed successfully',
      data: {
        ...rollbackCommit.toObject(),
        shortHash: rollbackCommit.commitHash.substring(0, 8)
      }
    });
  } catch (error) {
    console.error('Rollback error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Add tag to a version
router.post('/versions/:commitHash/tags', [
  param('commitHash').isString().withMessage('Invalid commit hash'),
  body('name').notEmpty().withMessage('Tag name is required'),
  body('color').optional().isHexColor().default('#3B82F6')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { commitHash } = req.params;
    const { name, color } = req.body;
    const userId = req.user.id;

    const version = await versionControlService.addTag(commitHash, name, color, userId);

    res.json({
      success: true,
      message: 'Tag added successfully',
      data: version
    });
  } catch (error) {
    console.error('Add tag error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Remove tag from a version
router.delete('/versions/:commitHash/tags/:tagName', [
  param('commitHash').isString().withMessage('Invalid commit hash'),
  param('tagName').isString().withMessage('Tag name is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { commitHash, tagName } = req.params;
    const version = await versionControlService.removeTag(commitHash, tagName);

    res.json({
      success: true,
      message: 'Tag removed successfully',
      data: version
    });
  } catch (error) {
    console.error('Remove tag error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Get version statistics
router.get('/documents/:documentId/version-stats', [
  param('documentId').isMongoId().withMessage('Invalid document ID'),
  query('branchName').optional().isString().default('main')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { documentId } = req.params;
    const { branchName } = req.query;

    // Get commit history for stats
    const commits = await versionControlService.getCommitHistory(documentId, branchName, 1000, 0);
    const branches = await versionControlService.getBranches(documentId);

    // Calculate statistics
    const stats = {
      totalCommits: commits.length,
      totalBranches: branches.length,
      contributors: {},
      commitFrequency: {},
      averageCommitSize: 0,
      totalChanges: 0
    };

    let totalSize = 0;
    const contributors = new Set();
    const commitDates = [];

    commits.forEach(commit => {
      // Contributors
      contributors.add(commit.authorName);
      if (!stats.contributors[commit.authorName]) {
        stats.contributors[commit.authorName] = 0;
      }
      stats.contributors[commit.authorName]++;

      // Commit frequency
      const date = new Date(commit.createdAt).toDateString();
      if (!stats.commitFrequency[date]) {
        stats.commitFrequency[date] = 0;
      }
      stats.commitFrequency[date]++;
      commitDates.push(date);

      // Size and changes
      totalSize += commit.fileSize || 0;
      stats.totalChanges += commit.changes?.length || 0;
    });

    stats.averageCommitSize = commits.length > 0 ? Math.round(totalSize / commits.length) : 0;
    stats.uniqueContributors = contributors.size;

    // Most active day
    const mostActiveDay = Object.entries(stats.commitFrequency)
      .sort(([,a], [,b]) => b - a)[0];
    stats.mostActiveDay = mostActiveDay ? {
      date: mostActiveDay[0],
      commits: mostActiveDay[1]
    } : null;

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Get version stats error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
