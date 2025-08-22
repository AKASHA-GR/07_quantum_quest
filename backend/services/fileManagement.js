const File = require('../models/File');
const Folder = require('../models/Folder');
const fs = require('fs').promises;
const path = require('path');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const crypto = require('crypto');

class FileManagementService {
  constructor() {
    this.uploadDir = path.join(__dirname, '../uploads');
    this.thumbnailsDir = path.join(__dirname, '../thumbnails');
    this.previewsDir = path.join(__dirname, '../previews');
    this.ensureDirectories();
  }

  async ensureDirectories() {
    try {
      await fs.mkdir(this.uploadDir, { recursive: true });
      await fs.mkdir(this.thumbnailsDir, { recursive: true });
      await fs.mkdir(this.previewsDir, { recursive: true });
    } catch (error) {
      console.error('Error creating directories:', error);
    }
  }

  // File upload and processing
  async uploadFile(file, metadata, userId) {
    try {
      const fileName = File.generateFileName(file.originalname);
      const filePath = path.join(this.uploadDir, fileName);
      const fileExtension = path.extname(file.originalname).toLowerCase();

      // Save file to disk
      await fs.writeFile(filePath, file.buffer);

      // Create file record
      const fileDoc = await File.create({
        originalName: file.originalname,
        fileName: fileName,
        filePath: filePath,
        mimeType: file.mimetype,
        fileSize: file.size,
        fileExtension: fileExtension,
        title: metadata.title || file.originalname,
        description: metadata.description || '',
        tags: metadata.tags || [],
        folderId: metadata.folderId || null,
        collectionId: metadata.collectionId || null,
        owner: userId
      });

      // Process file (generate thumbnails, previews, etc.)
      await this.processFile(fileDoc);

      return fileDoc;
    } catch (error) {
      console.error('File upload error:', error);
      throw error;
    }
  }

  async processFile(fileDoc) {
    try {
      fileDoc.processingStatus = 'processing';
      await fileDoc.save();

      // Generate thumbnail for images
      if (fileDoc.isImage) {
        await this.generateImageThumbnail(fileDoc);
      }

      // Generate video thumbnail
      if (fileDoc.isVideo) {
        await this.generateVideoThumbnail(fileDoc);
      }

      // Generate preview for documents
      if (fileDoc.isDocument) {
        await this.generateDocumentPreview(fileDoc);
      }

      fileDoc.processingStatus = 'completed';
      await fileDoc.save();
    } catch (error) {
      console.error('File processing error:', error);
      fileDoc.processingStatus = 'failed';
      fileDoc.processingError = error.message;
      await fileDoc.save();
    }
  }

  async generateImageThumbnail(fileDoc) {
    try {
      const thumbnailPath = path.join(this.thumbnailsDir, `${fileDoc.fileName}_thumb.jpg`);
      
      await sharp(fileDoc.filePath)
        .resize(200, 200, { fit: 'cover' })
        .jpeg({ quality: 80 })
        .toFile(thumbnailPath);

      fileDoc.thumbnailPath = thumbnailPath;
      await fileDoc.save();
    } catch (error) {
      console.error('Thumbnail generation error:', error);
    }
  }

  async generateVideoThumbnail(fileDoc) {
    try {
      const thumbnailPath = path.join(this.thumbnailsDir, `${fileDoc.fileName}_thumb.jpg`);
      
      return new Promise((resolve, reject) => {
        ffmpeg(fileDoc.filePath)
          .screenshots({
            timestamps: ['00:00:01'],
            filename: path.basename(thumbnailPath),
            folder: path.dirname(thumbnailPath),
            size: '200x200'
          })
          .on('end', async () => {
            fileDoc.thumbnailPath = thumbnailPath;
            await fileDoc.save();
            resolve();
          })
          .on('error', (error) => {
            console.error('Video thumbnail error:', error);
            reject(error);
          });
      });
    } catch (error) {
      console.error('Video thumbnail generation error:', error);
    }
  }

  async generateDocumentPreview(fileDoc) {
    try {
      // For now, we'll create a simple text preview
      // In a production environment, you might want to use libraries like pdf2pic for PDFs
      const previewPath = path.join(this.previewsDir, `${fileDoc.fileName}_preview.txt`);
      
      let previewContent = '';
      if (fileDoc.mimeType.includes('pdf')) {
        // PDF preview logic would go here
        previewContent = 'PDF Document Preview';
      } else if (fileDoc.mimeType.includes('text/')) {
        const content = await fs.readFile(fileDoc.filePath, 'utf-8');
        previewContent = content.substring(0, 1000) + '...';
      }

      await fs.writeFile(previewPath, previewContent);
      fileDoc.previewPath = previewPath;
      await fileDoc.save();
    } catch (error) {
      console.error('Document preview generation error:', error);
    }
  }

  // File operations
  async getFiles(userId, options = {}) {
    const {
      folderId = null,
      collectionId = null,
      search = null,
      fileType = null,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 20
    } = options;

    const query = { owner: userId, isDeleted: false };

    if (folderId) query.folderId = folderId;
    if (collectionId) query.collectionId = collectionId;
    if (fileType) query.mimeType = { $regex: fileType, $options: 'i' };
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    const skip = (page - 1) * limit;
    const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

    const files = await File.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('owner', 'username email')
      .lean();

    const total = await File.countDocuments(query);

    return {
      files,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  async getFileById(fileId, userId) {
    const file = await File.findOne({ _id: fileId, isDeleted: false })
      .populate('owner', 'username email')
      .populate('sharedWith.user', 'username email')
      .lean();

    if (!file) {
      throw new Error('File not found');
    }

    // Check if user has access
    if (file.owner._id.toString() !== userId.toString() && 
        !file.sharedWith.some(share => share.user._id.toString() === userId.toString())) {
      throw new Error('Access denied');
    }

    return file;
  }

  async updateFile(fileId, updates, userId) {
    const file = await File.findOne({ _id: fileId, owner: userId, isDeleted: false });
    
    if (!file) {
      throw new Error('File not found or access denied');
    }

    Object.assign(file, updates);
    await file.save();

    return file;
  }

  async deleteFile(fileId, userId) {
    const file = await File.findOne({ _id: fileId, owner: userId, isDeleted: false });
    
    if (!file) {
      throw new Error('File not found or access denied');
    }

    await file.softDelete();
    
    // Optionally delete physical file
    try {
      await fs.unlink(file.filePath);
      if (file.thumbnailPath) await fs.unlink(file.thumbnailPath);
      if (file.previewPath) await fs.unlink(file.previewPath);
    } catch (error) {
      console.error('Error deleting physical files:', error);
    }

    return { success: true };
  }

  async restoreFile(fileId, userId) {
    const file = await File.findOne({ _id: fileId, owner: userId, isDeleted: true });
    
    if (!file) {
      throw new Error('File not found or access denied');
    }

    await file.restore();
    return file;
  }

  // Bulk operations
  async bulkDeleteFiles(fileIds, userId) {
    const files = await File.find({ 
      _id: { $in: fileIds }, 
      owner: userId, 
      isDeleted: false 
    });

    const deletePromises = files.map(file => file.softDelete());
    await Promise.all(deletePromises);

    return { success: true, deletedCount: files.length };
  }

  async bulkMoveFiles(fileIds, targetFolderId, userId) {
    const files = await File.find({ 
      _id: { $in: fileIds }, 
      owner: userId, 
      isDeleted: false 
    });

    const updatePromises = files.map(file => {
      file.folderId = targetFolderId;
      return file.save();
    });

    await Promise.all(updatePromises);

    return { success: true, movedCount: files.length };
  }

  async bulkCopyFiles(fileIds, targetFolderId, userId) {
    const files = await File.find({ 
      _id: { $in: fileIds }, 
      owner: userId, 
      isDeleted: false 
    });

    const copyPromises = files.map(async (file) => {
      const newFileName = File.generateFileName(file.originalName);
      const newFilePath = path.join(this.uploadDir, newFileName);

      // Copy physical file
      await fs.copyFile(file.filePath, newFilePath);

      // Create new file record
      const newFile = await File.create({
        originalName: file.originalName,
        fileName: newFileName,
        filePath: newFilePath,
        mimeType: file.mimeType,
        fileSize: file.fileSize,
        fileExtension: file.fileExtension,
        title: `${file.title} (Copy)`,
        description: file.description,
        tags: file.tags,
        folderId: targetFolderId,
        collectionId: file.collectionId,
        owner: userId
      });

      return newFile;
    });

    const copiedFiles = await Promise.all(copyPromises);
    return { success: true, copiedCount: copiedFiles.length, files: copiedFiles };
  }

  // File sharing
  async shareFile(fileId, userId, shareData) {
    const file = await File.findOne({ _id: fileId, owner: userId, isDeleted: false });
    
    if (!file) {
      throw new Error('File not found or access denied');
    }

    if (shareData.isPublic) {
      file.isPublic = true;
      file.publicLink = file.generatePublicLink();
      if (shareData.expiry) {
        file.publicExpiry = new Date(shareData.expiry);
      }
    }

    if (shareData.users) {
      for (const userShare of shareData.users) {
        await file.shareWithUser(userShare.userId, userShare.permission);
      }
    }

    await file.save();
    return file;
  }

  async unshareFile(fileId, userId, shareData) {
    const file = await File.findOne({ _id: fileId, owner: userId, isDeleted: false });
    
    if (!file) {
      throw new Error('File not found or access denied');
    }

    if (shareData.isPublic) {
      file.isPublic = false;
      file.publicLink = null;
      file.publicExpiry = null;
    }

    if (shareData.userId) {
      await file.removeShare(shareData.userId);
    }

    await file.save();
    return file;
  }

  // File versioning
  async uploadNewVersion(fileId, file, changeDescription, userId) {
    const originalFile = await File.findOne({ _id: fileId, owner: userId, isDeleted: false });
    
    if (!originalFile) {
      throw new Error('File not found or access denied');
    }

    const fileName = File.generateFileName(file.originalname);
    const filePath = path.join(this.uploadDir, fileName);

    // Save new version
    await fs.writeFile(filePath, file.buffer);

    // Add version to file
    await originalFile.addVersion(
      {
        fileName: fileName,
        filePath: filePath,
        fileSize: file.size
      },
      userId,
      changeDescription
    );

    // Process new version
    await this.processFile(originalFile);

    return originalFile;
  }

  // Storage quota management
  async getUserStorageStats(userId) {
    const stats = await File.getFileStats(userId);
    const quota = await this.getUserQuota(userId);
    
    return {
      used: stats.totalSize || 0,
      quota: quota,
      available: quota - (stats.totalSize || 0),
      fileCount: stats.totalFiles || 0,
      formattedUsed: this.formatBytes(stats.totalSize || 0),
      formattedQuota: this.formatBytes(quota),
      formattedAvailable: this.formatBytes(quota - (stats.totalSize || 0))
    };
  }

  async getUserQuota(userId) {
    // In a real application, this would come from user subscription/plan
    // For now, return a default quota of 1GB
    return 1024 * 1024 * 1024; // 1GB in bytes
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // Search functionality
  async searchFiles(userId, searchQuery, options = {}) {
    const {
      fileType = null,
      folderId = null,
      collectionId = null,
      dateFrom = null,
      dateTo = null,
      sizeMin = null,
      sizeMax = null
    } = options;

    const query = {
      owner: userId,
      isDeleted: false,
      $or: [
        { title: { $regex: searchQuery, $options: 'i' } },
        { description: { $regex: searchQuery, $options: 'i' } },
        { tags: { $in: [new RegExp(searchQuery, 'i')] } },
        { originalName: { $regex: searchQuery, $options: 'i' } }
      ]
    };

    if (fileType) query.mimeType = { $regex: fileType, $options: 'i' };
    if (folderId) query.folderId = folderId;
    if (collectionId) query.collectionId = collectionId;
    if (dateFrom || dateTo) {
      query.createdAt = {};
      if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
      if (dateTo) query.createdAt.$lte = new Date(dateTo);
    }
    if (sizeMin || sizeMax) {
      query.fileSize = {};
      if (sizeMin) query.fileSize.$gte = sizeMin;
      if (sizeMax) query.fileSize.$lte = sizeMax;
    }

    const files = await File.find(query)
      .sort({ createdAt: -1 })
      .populate('owner', 'username email')
      .lean();

    return files;
  }
}

module.exports = new FileManagementService();
