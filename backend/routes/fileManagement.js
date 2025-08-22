const express = require('express');
const multer = require('multer');
const { body, param, query } = require('express-validator');
const { authenticateToken, requireRole } = require('../middleware/auth');
const fileManagementService = require('../services/fileManagement');
const Folder = require('../models/Folder');
const router = express.Router();

// Configure multer for file uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit
    },
    fileFilter: (req, file, cb) => {
        // Allow all file types for now, but you can restrict based on your needs
        cb(null, true);
    }
});

// Apply authentication middleware to all routes
router.use(authenticateToken);

// File upload routes
router.post('/upload', upload.single('file'), [
    body('title').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('tags').optional().isArray(),
    body('folderId').optional().isMongoId(),
    body('collectionId').optional().isMongoId()
], async (req, res) => {
    try {
        const { title, description, tags, folderId, collectionId } = req.body;
        const file = req.file;

        if (!file) {
            return res.status(400).json({
                success: false,
                message: 'No file provided'
            });
        }

        const metadata = {
            title: title || file.originalname,
            description: description || '',
            tags: tags || [],
            folderId: folderId || null,
            collectionId: collectionId || null
        };

        const uploadedFile = await fileManagementService.uploadFile(file, metadata, req.user.id);

        res.status(201).json({
            success: true,
            message: 'File uploaded successfully',
            data: uploadedFile
        });
    } catch (error) {
        console.error('File upload error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to upload file',
            error: error.message
        });
    }
});

// Bulk file upload
router.post('/upload/bulk', upload.array('files', 10), [
    body('folderId').optional().isMongoId(),
    body('collectionId').optional().isMongoId()
], async (req, res) => {
    try {
        const { folderId, collectionId } = req.body;
        const files = req.files;

        if (!files || files.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No files provided'
            });
        }

        const uploadPromises = files.map(file => {
            const metadata = {
                title: file.originalname,
                description: '',
                tags: [],
                folderId: folderId || null,
                collectionId: collectionId || null
            };
            return fileManagementService.uploadFile(file, metadata, req.user.id);
        });

        const uploadedFiles = await Promise.all(uploadPromises);

        res.status(201).json({
            success: true,
            message: `${uploadedFiles.length} files uploaded successfully`,
            data: uploadedFiles
        });
    } catch (error) {
        console.error('Bulk upload error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to upload files',
            error: error.message
        });
    }
});

// Get files with pagination and filtering
router.get('/', [
    query('folderId').optional().isMongoId(),
    query('collectionId').optional().isMongoId(),
    query('search').optional().isString(),
    query('fileType').optional().isString(),
    query('sortBy').optional().isIn(['title', 'createdAt', 'updatedAt', 'fileSize']),
    query('sortOrder').optional().isIn(['asc', 'desc']),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
    try {
        const options = {
            folderId: req.query.folderId,
            collectionId: req.query.collectionId,
            search: req.query.search,
            fileType: req.query.fileType,
            sortBy: req.query.sortBy || 'createdAt',
            sortOrder: req.query.sortOrder || 'desc',
            page: parseInt(req.query.page) || 1,
            limit: parseInt(req.query.limit) || 20
        };

        const result = await fileManagementService.getFiles(req.user.id, options);

        res.json({
            success: true,
            message: 'Files retrieved successfully',
            data: result.files,
            pagination: result.pagination
        });
    } catch (error) {
        console.error('Get files error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve files',
            error: error.message
        });
    }
});

// Get file by ID
router.get('/:fileId', [
    param('fileId').isMongoId()
], async (req, res) => {
    try {
        const file = await fileManagementService.getFileById(req.params.fileId, req.user.id);

        res.json({
            success: true,
            message: 'File retrieved successfully',
            data: file
        });
    } catch (error) {
        console.error('Get file error:', error);
        res.status(404).json({
            success: false,
            message: 'File not found or access denied',
            error: error.message
        });
    }
});

// Download file
router.get('/:fileId/download', [
    param('fileId').isMongoId()
], async (req, res) => {
    try {
        const file = await fileManagementService.getFileById(req.params.fileId, req.user.id);

        // Increment download count
        await fileManagementService.updateFile(req.params.fileId, {}, req.user.id);

        res.download(file.filePath, file.originalName);
    } catch (error) {
        console.error('Download file error:', error);
        res.status(404).json({
            success: false,
            message: 'File not found or access denied',
            error: error.message
        });
    }
});

// Update file metadata
router.put('/:fileId', [
    param('fileId').isMongoId(),
    body('title').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('tags').optional().isArray(),
    body('folderId').optional().isMongoId(),
    body('collectionId').optional().isMongoId()
], async (req, res) => {
    try {
        const updates = req.body;
        const updatedFile = await fileManagementService.updateFile(req.params.fileId, updates, req.user.id);

        res.json({
            success: true,
            message: 'File updated successfully',
            data: updatedFile
        });
    } catch (error) {
        console.error('Update file error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to update file',
            error: error.message
        });
    }
});

// Delete file
router.delete('/:fileId', [
    param('fileId').isMongoId()
], async (req, res) => {
    try {
        await fileManagementService.deleteFile(req.params.fileId, req.user.id);

        res.json({
            success: true,
            message: 'File deleted successfully'
        });
    } catch (error) {
        console.error('Delete file error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to delete file',
            error: error.message
        });
    }
});

// Restore deleted file
router.post('/:fileId/restore', [
    param('fileId').isMongoId()
], async (req, res) => {
    try {
        const restoredFile = await fileManagementService.restoreFile(req.params.fileId, req.user.id);

        res.json({
            success: true,
            message: 'File restored successfully',
            data: restoredFile
        });
    } catch (error) {
        console.error('Restore file error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to restore file',
            error: error.message
        });
    }
});

// Bulk operations
router.post('/bulk/delete', [
    body('fileIds').isArray().notEmpty()
], async (req, res) => {
    try {
        const { fileIds } = req.body;
        const result = await fileManagementService.bulkDeleteFiles(fileIds, req.user.id);

        res.json({
            success: true,
            message: `${result.deletedCount} files deleted successfully`,
            data: result
        });
    } catch (error) {
        console.error('Bulk delete error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to delete files',
            error: error.message
        });
    }
});

router.post('/bulk/move', [
    body('fileIds').isArray().notEmpty(),
    body('targetFolderId').isMongoId()
], async (req, res) => {
    try {
        const { fileIds, targetFolderId } = req.body;
        const result = await fileManagementService.bulkMoveFiles(fileIds, targetFolderId, req.user.id);

        res.json({
            success: true,
            message: `${result.movedCount} files moved successfully`,
            data: result
        });
    } catch (error) {
        console.error('Bulk move error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to move files',
            error: error.message
        });
    }
});

router.post('/bulk/copy', [
    body('fileIds').isArray().notEmpty(),
    body('targetFolderId').isMongoId()
], async (req, res) => {
    try {
        const { fileIds, targetFolderId } = req.body;
        const result = await fileManagementService.bulkCopyFiles(fileIds, targetFolderId, req.user.id);

        res.json({
            success: true,
            message: `${result.copiedCount} files copied successfully`,
            data: result
        });
    } catch (error) {
        console.error('Bulk copy error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to copy files',
            error: error.message
        });
    }
});

// File sharing
router.post('/:fileId/share', [
    param('fileId').isMongoId(),
    body('isPublic').optional().isBoolean(),
    body('expiry').optional().isISO8601(),
    body('users').optional().isArray()
], async (req, res) => {
    try {
        const { isPublic, expiry, users } = req.body;
        const shareData = { isPublic, expiry, users };

        const sharedFile = await fileManagementService.shareFile(req.params.fileId, req.user.id, shareData);

        res.json({
            success: true,
            message: 'File shared successfully',
            data: sharedFile
        });
    } catch (error) {
        console.error('Share file error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to share file',
            error: error.message
        });
    }
});

router.post('/:fileId/unshare', [
    param('fileId').isMongoId(),
    body('isPublic').optional().isBoolean(),
    body('userId').optional().isMongoId()
], async (req, res) => {
    try {
        const { isPublic, userId } = req.body;
        const shareData = { isPublic, userId };

        const unsharedFile = await fileManagementService.unshareFile(req.params.fileId, req.user.id, shareData);

        res.json({
            success: true,
            message: 'File unshared successfully',
            data: unsharedFile
        });
    } catch (error) {
        console.error('Unshare file error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to unshare file',
            error: error.message
        });
    }
});

// File versioning
router.post('/:fileId/version', upload.single('file'), [
    param('fileId').isMongoId(),
    body('changeDescription').optional().isString().trim()
], async (req, res) => {
    try {
        const { changeDescription } = req.body;
        const file = req.file;

        if (!file) {
            return res.status(400).json({
                success: false,
                message: 'No file provided'
            });
        }

        const updatedFile = await fileManagementService.uploadNewVersion(
            req.params.fileId,
            file,
            changeDescription,
            req.user.id
        );

        res.json({
            success: true,
            message: 'New version uploaded successfully',
            data: updatedFile
        });
    } catch (error) {
        console.error('Upload version error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to upload new version',
            error: error.message
        });
    }
});

// Search files
router.get('/search', [
    query('q').notEmpty().isString(),
    query('fileType').optional().isString(),
    query('folderId').optional().isMongoId(),
    query('collectionId').optional().isMongoId(),
    query('dateFrom').optional().isISO8601(),
    query('dateTo').optional().isISO8601(),
    query('sizeMin').optional().isInt({ min: 0 }),
    query('sizeMax').optional().isInt({ min: 0 })
], async (req, res) => {
    try {
        const searchQuery = req.query.q;
        const options = {
            fileType: req.query.fileType,
            folderId: req.query.folderId,
            collectionId: req.query.collectionId,
            dateFrom: req.query.dateFrom,
            dateTo: req.query.dateTo,
            sizeMin: req.query.sizeMin,
            sizeMax: req.query.sizeMax
        };

        const files = await fileManagementService.searchFiles(req.user.id, searchQuery, options);

        res.json({
            success: true,
            message: 'Search completed successfully',
            data: files,
            count: files.length
        });
    } catch (error) {
        console.error('Search files error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to search files',
            error: error.message
        });
    }
});

// Storage statistics
router.get('/stats/storage', async (req, res) => {
    try {
        const stats = await fileManagementService.getUserStorageStats(req.user.id);

        res.json({
            success: true,
            message: 'Storage statistics retrieved successfully',
            data: stats
        });
    } catch (error) {
        console.error('Get storage stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve storage statistics',
            error: error.message
        });
    }
});

// Folder routes
router.get('/folders', async (req, res) => {
    try {
        const folders = await Folder.getFolderTree(req.user.id, req.query.collectionId);

        res.json({
            success: true,
            message: 'Folders retrieved successfully',
            data: folders
        });
    } catch (error) {
        console.error('Get folders error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve folders',
            error: error.message
        });
    }
});

router.post('/folders', [
    body('name').notEmpty().isString().trim(),
    body('description').optional().isString().trim(),
    body('parentId').optional().isMongoId(),
    body('collectionId').optional().isMongoId(),
    body('color').optional().isString(),
    body('icon').optional().isString()
], async (req, res) => {
    try {
        const { name, description, parentId, collectionId, color, icon } = req.body;

        // Build path
        let path = `/${name}`;
        if (parentId) {
            const parentFolder = await Folder.findById(parentId);
            if (parentFolder) {
                path = `${parentFolder.path}/${name}`;
            }
        }

        const folder = await Folder.create({
            name,
            description: description || '',
            parentId: parentId || null,
            path,
            level: parentId ? 1 : 0,
            collectionId: collectionId || null,
            owner: req.user.id,
            color: color || '#3B82F6',
            icon: icon || 'folder'
        });

        res.status(201).json({
            success: true,
            message: 'Folder created successfully',
            data: folder
        });
    } catch (error) {
        console.error('Create folder error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to create folder',
            error: error.message
        });
    }
});

router.get('/folders/:folderId', [
    param('folderId').isMongoId()
], async (req, res) => {
    try {
        const folder = await Folder.findOne({
            _id: req.params.folderId,
            owner: req.user.id,
            isDeleted: false
        });

        if (!folder) {
            return res.status(404).json({
                success: false,
                message: 'Folder not found'
            });
        }

        const children = await folder.getChildren();

        res.json({
            success: true,
            message: 'Folder retrieved successfully',
            data: {
                folder,
                children
            }
        });
    } catch (error) {
        console.error('Get folder error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to retrieve folder',
            error: error.message
        });
    }
});

router.put('/folders/:folderId', [
    param('folderId').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('color').optional().isString(),
    body('icon').optional().isString()
], async (req, res) => {
    try {
        const folder = await Folder.findOne({
            _id: req.params.folderId,
            owner: req.user.id,
            isDeleted: false
        });

        if (!folder) {
            return res.status(404).json({
                success: false,
                message: 'Folder not found'
            });
        }

        Object.assign(folder, req.body);
        await folder.save();

        res.json({
            success: true,
            message: 'Folder updated successfully',
            data: folder
        });
    } catch (error) {
        console.error('Update folder error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to update folder',
            error: error.message
        });
    }
});

router.delete('/folders/:folderId', [
    param('folderId').isMongoId()
], async (req, res) => {
    try {
        const folder = await Folder.findOne({
            _id: req.params.folderId,
            owner: req.user.id,
            isDeleted: false
        });

        if (!folder) {
            return res.status(404).json({
                success: false,
                message: 'Folder not found'
            });
        }

        await folder.softDelete();

        res.json({
            success: true,
            message: 'Folder deleted successfully'
        });
    } catch (error) {
        console.error('Delete folder error:', error);
        res.status(400).json({
            success: false,
            message: 'Failed to delete folder',
            error: error.message
        });
    }
});

module.exports = router;
