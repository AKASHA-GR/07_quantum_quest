const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config({ path: './.env' });

const mongoose = require('mongoose');
const Document = require('./models/Document');
const Collection = require('./models/Collection');
const User = require('./models/User');

const multer = require('multer');
const mammoth = require('mammoth');
const pdfParse = require('pdf-parse');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;

// Create HTTP server for Socket.IO
const http = require('http');
const server = http.createServer(app);



// Middleware
app.use(helmet());
// Relaxed CORS to handle dev ports
const allowedOrigins = new Set([
    process.env.FRONTEND_URL,
    'http://localhost:8080',
    'http://localhost:8081',
    'http://127.0.0.1:8080',
    'http://127.0.0.1:8081',
    'http://localhost:5173',
    'http://127.0.0.1:5173'
].filter(Boolean));
app.use(cors({
    origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin)) return callback(null, true);
        if (/^http:\/\/localhost:\d+$/.test(origin) || /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    optionsSuccessStatus: 204
}));
app.use(morgan('combined'));
app.use(express.json());

// Configure multer for file uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/markdown', 'text/x-markdown'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only PDF, DOCX, and Markdown files are allowed.'));
        }
    }
});

// Connect once, before routes:
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gitscribe';

// Improved MongoDB connection with better error handling
mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
})
    .then(() => {
        console.log('✅ MongoDB connected successfully');
        console.log(`📊 Database: ${mongoose.connection.name}`);
        console.log(`🔗 Connection URL: ${mongoUri.replace(/\/\/.*@/, '//***:***@')}`);
    })
    .catch(err => {
        console.error('❌ MongoDB connection error:', err.message);
        console.log('💡 Make sure MongoDB is running or check your connection string');
        console.log('🔧 For local development, install MongoDB or use MongoDB Atlas');
        console.log('📝 You can also use the in-memory fallback for testing');
        console.log('🔗 Get a free MongoDB Atlas account at: https://www.mongodb.com/atlas');

        // For development, we can continue with in-memory data
        if (process.env.NODE_ENV === 'development') {
            console.log('⚠️  Continuing with in-memory data storage for development');
            console.log('📊 API will work with sample data, but changes won\'t persist');
        } else {
            process.exit(1);
        }
    });

// Handle MongoDB connection events
mongoose.connection.on('error', (err) => {
    console.error('❌ MongoDB connection error:', err);
});

mongoose.connection.on('disconnected', () => {
    console.log('⚠️  MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
    console.log('✅ MongoDB reconnected');
});

// In-memory data storage (replace with database in production)
let documents = [
    {
        id: "1",
        title: "Project Requirements",
        content: "This document outlines the project requirements for the new web application...",
        lastModified: "2 hours ago",
        author: "John Doe",
        collaborators: 3,
        branch: "main",
        status: "draft"
    },
    {
        id: "2",
        title: "API Documentation",
        content: "Complete API documentation for the project including all endpoints...",
        lastModified: "1 day ago",
        author: "Jane Smith",
        collaborators: 2,
        branch: "feature/auth",
        status: "review"
    },
    {
        id: "3",
        title: "UI Design Guide",
        content: "Comprehensive UI design guide with component specifications...",
        lastModified: "3 days ago",
        author: "Mike Johnson",
        collaborators: 5,
        branch: "main",
        status: "approved"
    }
];

let reviews = [
    {
        id: "1",
        title: "Add user authentication flow",
        status: "pending",
        author: "Jane Smith",
        createdAt: "2 hours ago",
        changes: 12
    },
    {
        id: "2",
        title: "Update API endpoints documentation",
        status: "approved",
        author: "Mike Johnson",
        createdAt: "1 day ago",
        changes: 5
    },
    {
        id: "3",
        title: "Refactor component structure",
        status: "changes-requested",
        author: "Sarah Wilson",
        createdAt: "2 days ago",
        changes: 8
    }
];

let comments = [
    {
        id: "1",
        documentId: "1",
        author: "Jane Smith",
        content: "Should we add more detail about the authentication flow here?",
        timestamp: "2 hours ago",
        resolved: false,
        replies: []
    },
    {
        id: "2",
        documentId: "1",
        author: "Mike Johnson",
        content: "This section looks good to me. Ready for review.",
        timestamp: "1 day ago",
        resolved: true,
        replies: [
            {
                id: "2-1",
                author: "John Doe",
                content: "Agreed, thanks for the feedback!",
                timestamp: "1 day ago"
            }
        ]
    }
];

// Utility function to generate unique IDs
const generateId = () => Math.random().toString(36).substr(2, 9);

// API Routes

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        message: 'GitScribe Flow API is running'
    });
});

// Documents API
app.get('/api/documents', async (req, res) => {
    try {
        // Check if MongoDB is connected
        if (mongoose.connection.readyState === 1) {
            const docs = await Document.find().sort({ updatedAt: -1 }).lean();
            const data = docs.map(d => ({
                id: String(d._id),
                title: d.title,
                content: d.content,
                lastModified: new Date(d.updatedAt).toISOString(),
                author: d.author,
                collaborators: d.collaborators,
                branch: d.branch,
                status: d.status
            }));
            res.json({ data, message: 'Documents retrieved successfully', success: true });
        } else {
            // Use in-memory data if MongoDB is not connected
            res.json({ data: documents, message: 'Documents retrieved from memory', success: true });
        }
    } catch (e) {
        res.status(500).json({ data: null, message: 'Failed to retrieve documents', success: false });
    }
});

app.get('/api/documents/:id', async (req, res) => {
    try {
        // Check if MongoDB is connected
        if (mongoose.connection.readyState === 1) {
            const d = await Document.findById(req.params.id).lean();
            if (!d) return res.status(404).json({ data: null, message: 'Document not found', success: false });
            const data = {
                id: String(d._id),
                title: d.title,
                content: d.content,
                lastModified: new Date(d.updatedAt).toISOString(),
                author: d.author,
                collaborators: d.collaborators,
                branch: d.branch,
                status: d.status
            };
            res.json({ data, message: 'Document retrieved successfully', success: true });
        } else {
            // Use in-memory data if MongoDB is not connected
            const foundDocument = documents.find(doc => doc.id === req.params.id);
            if (!foundDocument) {
                return res.status(404).json({ data: null, message: 'Document not found', success: false });
            }
            res.json({ data: foundDocument, message: 'Document retrieved from memory', success: true });
        }
    } catch (e) {
        console.error('Get document by ID error:', e);
        res.status(500).json({ data: null, message: 'Failed to retrieve document', success: false });
    }
});

app.post('/api/documents', async (req, res) => {
    try {
        const { title, content, author, collaborators, branch, status } = req.body;
        if (!title || !content || !author)
            return res.status(400).json({ data: null, message: 'Missing required fields: title, content, author', success: false });

        // Check if MongoDB is connected
        if (mongoose.connection.readyState === 1) {
            const d = await Document.create({ title, content, author, collaborators, branch, status });
            const data = {
                id: String(d._id),
                title: d.title,
                content: d.content,
                lastModified: new Date(d.updatedAt).toISOString(),
                author: d.author,
                collaborators: d.collaborators,
                branch: d.branch,
                status: d.status
            };
            res.status(201).json({ data, message: 'Document created successfully', success: true });
        } else {
            // For in-memory mode, return a mock response
            const mockDocument = {
                id: generateId(),
                title: title.trim(),
                content: content.trim(),
                author,
                collaborators: collaborators || 1,
                branch: branch || 'main',
                status: status || 'draft',
                lastModified: new Date().toISOString()
            };

            res.status(201).json({
                data: mockDocument,
                message: 'Document created (in-memory mode - not persisted)',
                success: true
            });
        }
    } catch (e) {
        console.error('Create document error:', e);
        res.status(500).json({ data: null, message: 'Failed to create document', success: false });
    }
});

app.put('/api/documents/:id', async (req, res) => {
    try {
        // Check if MongoDB is connected
        if (mongoose.connection.readyState === 1) {
            const d = await Document.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
            if (!d) return res.status(404).json({ data: null, message: 'Document not found', success: false });
            const data = {
                id: String(d._id),
                title: d.title,
                content: d.content,
                lastModified: new Date(d.updatedAt).toISOString(),
                author: d.author,
                collaborators: d.collaborators,
                branch: d.branch,
                status: d.status
            };
            res.json({ data, message: 'Document updated successfully', success: true });
        } else {
            // For in-memory mode, return a mock response
            const mockDocument = {
                id: req.params.id,
                title: req.body.title || 'Updated Document',
                content: req.body.content || 'Updated content',
                author: req.body.author || 'Unknown Author',
                collaborators: req.body.collaborators || 1,
                branch: req.body.branch || 'main',
                status: req.body.status || 'draft',
                lastModified: new Date().toISOString()
            };

            res.json({
                data: mockDocument,
                message: 'Document updated (in-memory mode - not persisted)',
                success: true
            });
        }
    } catch (e) {
        console.error('Update document error:', e);
        res.status(500).json({ data: null, message: 'Failed to update document', success: false });
    }
});

// Import document route (updated)
app.post('/api/documents/import', upload.single('file'), async (req, res) => {
    try {
        const { title, author, branch, status, collectionId } = req.body;
        const file = req.file;

        if (!file || !title || !author) {
            return res.status(400).json({
                data: null,
                message: 'Missing required fields: file, title, author',
                success: false
            });
        }

        let content = '';
        let fileType = 'manual';

        // Process file based on type
        if (file.mimetype === 'application/pdf') {
            const pdfData = await pdfParse(file.buffer);
            content = pdfData.text;
            fileType = 'pdf';
        } else if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            const result = await mammoth.extractRawText({ buffer: file.buffer });
            content = result.value;
            fileType = 'docx';
        } else if (file.mimetype.includes('markdown') || file.mimetype.includes('text')) {
            content = file.buffer.toString('utf-8');
            fileType = 'markdown';
        } else {
            return res.status(400).json({
                data: null,
                message: 'Unsupported file type',
                success: false
            });
        }

        // Create document in MongoDB with collection reference
        const document = await Document.create({
            title: title.trim(),
            content: content.trim(),
            author,
            collaborators: 1,
            branch: branch || 'main',
            status: status || 'draft',
            collectionId: collectionId || null,
            fileType,
            originalFileName: file.originalname,
            tags: [fileType, 'imported']
        });

        const data = {
            id: String(document._id),
            title: document.title,
            content: document.content,
            lastModified: new Date(document.updatedAt).toISOString(),
            author: document.author,
            collaborators: document.collaborators,
            branch: document.branch,
            status: document.status,
            collectionId: document.collectionId ? String(document.collectionId) : null,
            tags: document.tags,
            fileType: document.fileType,
            originalFileName: document.originalFileName
        };

        res.status(201).json({
            data,
            message: 'Document imported successfully',
            success: true
        });
    } catch (error) {
        console.error('Import error:', error);
        res.status(500).json({
            data: null,
            message: 'Failed to import document',
            success: false
        });
    }
});

// Reviews API
app.get('/api/reviews', (req, res) => {
    try {
        res.json({
            data: reviews,
            message: 'Reviews retrieved successfully',
            success: true
        });
    } catch (error) {
        res.status(500).json({
            data: null,
            message: 'Failed to retrieve reviews',
            success: false
        });
    }
});

app.post('/api/reviews', (req, res) => {
    try {
        const { title, author, changes } = req.body;

        if (!title || !author) {
            return res.status(400).json({
                data: null,
                message: 'Missing required fields: title, author',
                success: false
            });
        }

        const newReview = {
            id: generateId(),
            title,
            status: 'pending',
            author,
            createdAt: 'Just now',
            changes: changes || 0
        };

        reviews.push(newReview);

        res.status(201).json({
            data: newReview,
            message: 'Review created successfully',
            success: true
        });
    } catch (error) {
        res.status(500).json({
            data: null,
            message: 'Failed to create review',
            success: false
        });
    }
});

// Comments API
app.get('/api/documents/:documentId/comments', (req, res) => {
    try {
        const documentComments = comments.filter(comment => comment.documentId === req.params.documentId);

        res.json({
            data: documentComments,
            message: 'Comments retrieved successfully',
            success: true
        });
    } catch (error) {
        res.status(500).json({
            data: null,
            message: 'Failed to retrieve comments',
            success: false
        });
    }
});

app.post('/api/documents/:documentId/comments', (req, res) => {
    try {
        const { author, content } = req.body;

        if (!author || !content) {
            return res.status(400).json({
                data: null,
                message: 'Missing required fields: author, content',
                success: false
            });
        }

        const newComment = {
            id: generateId(),
            documentId: req.params.documentId,
            author,
            content,
            timestamp: 'Just now',
            resolved: false,
            replies: []
        };

        comments.push(newComment);

        res.status(201).json({
            data: newComment,
            message: 'Comment added successfully',
            success: true
        });
    } catch (error) {
        res.status(500).json({
            data: null,
            message: 'Failed to add comment',
            success: false
        });
    }
});

// Collections API
app.get('/api/collections', async (req, res) => {
    try {
        // Check if MongoDB is connected
        if (mongoose.connection.readyState === 1) {
            const collections = await Collection.find().sort({ name: 1 }).lean();
            const data = collections.map(c => ({
                id: String(c._id),
                name: c.name,
                description: c.description,
                parentId: c.parentId ? String(c.parentId) : null,
                author: c.author,
                color: c.color,
                icon: c.icon,
                isRoot: c.isRoot,
                createdAt: c.createdAt,
                updatedAt: c.updatedAt
            }));
            res.json({ data, message: 'Collections retrieved successfully', success: true });
        } else {
            // Use in-memory data if MongoDB is not connected
            const sampleCollections = [
                {
                    id: "1",
                    name: "Project Documentation",
                    description: "All project-related documents and guides",
                    parentId: null,
                    author: "John Doe",
                    color: "#3B82F6",
                    icon: "folder",
                    isRoot: true,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                },
                {
                    id: "2",
                    name: "API Reference",
                    description: "API documentation and endpoints",
                    parentId: "1",
                    author: "Jane Smith",
                    color: "#10B981",
                    icon: "code",
                    isRoot: false,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                },
                {
                    id: "3",
                    name: "Design System",
                    description: "UI components and design guidelines",
                    parentId: "1",
                    author: "Mike Johnson",
                    color: "#F59E0B",
                    icon: "palette",
                    isRoot: false,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                }
            ];
            res.json({ data: sampleCollections, message: 'Collections retrieved from memory', success: true });
        }
    } catch (error) {
        console.error('Collections error:', error);
        res.status(500).json({ data: null, message: 'Failed to retrieve collections', success: false });
    }
});

app.post('/api/collections', async (req, res) => {
    try {
        const { name, description, parentId, author, color, icon } = req.body;

        if (!name || !author) {
            return res.status(400).json({
                data: null,
                message: 'Missing required fields: name, author',
                success: false
            });
        }

        // Check if MongoDB is connected
        if (mongoose.connection.readyState === 1) {
            const collection = await Collection.create({
                name: name.trim(),
                description: description?.trim() || '',
                parentId: parentId || null,
                author,
                color: color || '#3B82F6',
                icon: icon || 'folder'
            });

            const data = {
                id: String(collection._id),
                name: collection.name,
                description: collection.description,
                parentId: collection.parentId ? String(collection.parentId) : null,
                author: collection.author,
                color: collection.color,
                icon: collection.icon,
                isRoot: collection.isRoot,
                createdAt: collection.createdAt,
                updatedAt: collection.updatedAt
            };

            res.status(201).json({ data, message: 'Collection created successfully', success: true });
        } else {
            // For in-memory mode, return a mock response
            const mockCollection = {
                id: generateId(),
                name: name.trim(),
                description: description?.trim() || '',
                parentId: parentId || null,
                author,
                color: color || '#3B82F6',
                icon: icon || 'folder',
                isRoot: false,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            res.status(201).json({
                data: mockCollection,
                message: 'Collection created (in-memory mode - not persisted)',
                success: true
            });
        }
    } catch (error) {
        console.error('Create collection error:', error);
        res.status(500).json({ data: null, message: 'Failed to create collection', success: false });
    }
});

// Get documents by collection
app.get('/api/collections/:collectionId/documents', async (req, res) => {
    try {
        // Check if MongoDB is connected
        if (mongoose.connection.readyState === 1) {
            const documents = await Document.find({ collectionId: req.params.collectionId })
                .sort({ updatedAt: -1 })
                .lean();

            const data = documents.map(d => ({
                id: String(d._id),
                title: d.title,
                content: d.content,
                lastModified: new Date(d.updatedAt).toISOString(),
                author: d.author,
                collaborators: d.collaborators,
                branch: d.branch,
                status: d.status,
                collectionId: d.collectionId ? String(d.collectionId) : null,
                tags: d.tags || [],
                fileType: d.fileType,
                originalFileName: d.originalFileName
            }));

            res.json({ data, message: 'Documents retrieved successfully', success: true });
        } else {
            // Use in-memory data if MongoDB is not connected
            const filteredDocuments = documents.filter(doc => doc.collectionId === req.params.collectionId);
            res.json({ data: filteredDocuments, message: 'Documents retrieved from memory', success: true });
        }
    } catch (error) {
        console.error('Get documents by collection error:', error);
        res.status(500).json({ data: null, message: 'Failed to retrieve documents', success: false });
    }
});

// Authentication routes
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

// Version Control routes
const versionControlRoutes = require('./routes/versionControl');
app.use('/api/version-control', versionControlRoutes);

// File Management routes
const fileManagementRoutes = require('./routes/fileManagement');
app.use('/api/files', fileManagementRoutes);

// Search route
const searchRoutes = require('./routes/search');
app.use('/api/search', searchRoutes);

// Initialize Socket.IO server
const SocketServer = require('./socket/socketServer');
const socketServer = new SocketServer(server);

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
        data: null,
        message: 'Something went wrong!',
        success: false
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        data: null,
        message: 'API endpoint not found',
        success: false
    });
});

// Start server
server.listen(PORT, () => {
    console.log(`🚀 GitScribe Flow Backend API running on port ${PORT}`);
    console.log(`📖 API Documentation: http://localhost:${PORT}/api/health`);
    console.log(`🔗 Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:8080'}`);
    console.log(`🔌 WebSocket server ready for real-time collaboration`);
});

module.exports = app;
