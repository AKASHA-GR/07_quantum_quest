const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

class SocketServer {
  constructor(server) {
    this.io = new Server(server, {
      cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:8080',
        credentials: true
      }
    });

    this.activeUsers = new Map(); // userId -> socket
    this.documentSessions = new Map(); // documentId -> Set of userIds
    this.userCursors = new Map(); // userId -> { documentId, position, user }
    this.documentLocks = new Map(); // documentId -> { userId, timestamp }

    this.setupMiddleware();
    this.setupEventHandlers();
  }

  setupMiddleware() {
    // Authentication middleware
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token;
        if (!token) {
          return next(new Error('Authentication error'));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId).select('-password');
        
        if (!user || !user.isActive) {
          return next(new Error('User not found or inactive'));
        }

        socket.user = user;
        next();
      } catch (error) {
        next(new Error('Authentication error'));
      }
    });
  }

  setupEventHandlers() {
    this.io.on('connection', (socket) => {
      console.log(`User connected: ${socket.user.fullName} (${socket.user.id})`);
      
      // Store active user
      this.activeUsers.set(socket.user.id, socket);

      // Handle document join
      socket.on('join-document', (documentId) => {
        this.handleJoinDocument(socket, documentId);
      });

      // Handle document leave
      socket.on('leave-document', (documentId) => {
        this.handleLeaveDocument(socket, documentId);
      });

      // Handle cursor movement
      socket.on('cursor-move', (data) => {
        this.handleCursorMove(socket, data);
      });

      // Handle document edit
      socket.on('document-edit', (data) => {
        this.handleDocumentEdit(socket, data);
      });

      // Handle comment add
      socket.on('add-comment', (data) => {
        this.handleAddComment(socket, data);
      });

      // Handle comment reply
      socket.on('reply-comment', (data) => {
        this.handleReplyComment(socket, data);
      });

      // Handle comment resolve
      socket.on('resolve-comment', (data) => {
        this.handleResolveComment(socket, data);
      });

      // Handle document lock request
      socket.on('request-lock', (documentId) => {
        this.handleRequestLock(socket, documentId);
      });

      // Handle document unlock
      socket.on('release-lock', (documentId) => {
        this.handleReleaseLock(socket, documentId);
      });

      // Handle user typing indicator
      socket.on('typing-start', (documentId) => {
        this.handleTypingStart(socket, documentId);
      });

      socket.on('typing-stop', (documentId) => {
        this.handleTypingStop(socket, documentId);
      });

      // Handle disconnect
      socket.on('disconnect', () => {
        this.handleDisconnect(socket);
      });
    });
  }

  handleJoinDocument(socket, documentId) {
    socket.join(`document-${documentId}`);
    
    // Add user to document session
    if (!this.documentSessions.has(documentId)) {
      this.documentSessions.set(documentId, new Set());
    }
    this.documentSessions.get(documentId).add(socket.user.id);

    // Send current document state to new user
    const currentUsers = Array.from(this.documentSessions.get(documentId))
      .map(userId => this.activeUsers.get(userId)?.user)
      .filter(Boolean);

    socket.emit('document-joined', {
      documentId,
      currentUsers,
      cursors: this.getDocumentCursors(documentId),
      lock: this.documentLocks.get(documentId)
    });

    // Notify other users
    socket.to(`document-${documentId}`).emit('user-joined', {
      user: socket.user,
      documentId
    });

    console.log(`User ${socket.user.fullName} joined document ${documentId}`);
  }

  handleLeaveDocument(socket, documentId) {
    socket.leave(`document-${documentId}`);
    
    // Remove user from document session
    const session = this.documentSessions.get(documentId);
    if (session) {
      session.delete(socket.user.id);
      if (session.size === 0) {
        this.documentSessions.delete(documentId);
      }
    }

    // Remove user cursor
    this.userCursors.delete(socket.user.id);

    // Release lock if user had it
    const lock = this.documentLocks.get(documentId);
    if (lock && lock.userId === socket.user.id) {
      this.documentLocks.delete(documentId);
    }

    // Notify other users
    socket.to(`document-${documentId}`).emit('user-left', {
      userId: socket.user.id,
      documentId
    });

    console.log(`User ${socket.user.fullName} left document ${documentId}`);
  }

  handleCursorMove(socket, data) {
    const { documentId, position } = data;
    
    // Update user cursor
    this.userCursors.set(socket.user.id, {
      documentId,
      position,
      user: socket.user
    });

    // Broadcast cursor position to other users in the document
    socket.to(`document-${documentId}`).emit('cursor-moved', {
      userId: socket.user.id,
      user: socket.user,
      position,
      documentId
    });
  }

  handleDocumentEdit(socket, data) {
    const { documentId, changes, version } = data;
    
    // Broadcast edit to other users in the document
    socket.to(`document-${documentId}`).emit('document-edited', {
      userId: socket.user.id,
      user: socket.user,
      changes,
      version,
      documentId,
      timestamp: new Date().toISOString()
    });
  }

  handleAddComment(socket, data) {
    const { documentId, comment } = data;
    
    // Broadcast new comment to other users
    socket.to(`document-${documentId}`).emit('comment-added', {
      userId: socket.user.id,
      user: socket.user,
      comment,
      documentId,
      timestamp: new Date().toISOString()
    });
  }

  handleReplyComment(socket, data) {
    const { documentId, commentId, reply } = data;
    
    // Broadcast comment reply to other users
    socket.to(`document-${documentId}`).emit('comment-replied', {
      userId: socket.user.id,
      user: socket.user,
      commentId,
      reply,
      documentId,
      timestamp: new Date().toISOString()
    });
  }

  handleResolveComment(socket, data) {
    const { documentId, commentId } = data;
    
    // Broadcast comment resolution to other users
    socket.to(`document-${documentId}`).emit('comment-resolved', {
      userId: socket.user.id,
      user: socket.user,
      commentId,
      documentId,
      timestamp: new Date().toISOString()
    });
  }

  handleRequestLock(socket, documentId) {
    const currentLock = this.documentLocks.get(documentId);
    const now = Date.now();

    if (!currentLock || (now - currentLock.timestamp) > 30000) { // 30 second timeout
      // Grant lock
      this.documentLocks.set(documentId, {
        userId: socket.user.id,
        timestamp: now
      });

      socket.emit('lock-granted', { documentId });
      socket.to(`document-${documentId}`).emit('lock-acquired', {
        userId: socket.user.id,
        user: socket.user,
        documentId
      });
    } else {
      // Lock denied
      socket.emit('lock-denied', {
        documentId,
        lockedBy: currentLock.userId
      });
    }
  }

  handleReleaseLock(socket, documentId) {
    const lock = this.documentLocks.get(documentId);
    if (lock && lock.userId === socket.user.id) {
      this.documentLocks.delete(documentId);
      
      socket.to(`document-${documentId}`).emit('lock-released', {
        userId: socket.user.id,
        documentId
      });
    }
  }

  handleTypingStart(socket, documentId) {
    socket.to(`document-${documentId}`).emit('user-typing', {
      userId: socket.user.id,
      user: socket.user,
      documentId
    });
  }

  handleTypingStop(socket, documentId) {
    socket.to(`document-${documentId}`).emit('user-stopped-typing', {
      userId: socket.user.id,
      documentId
    });
  }

  handleDisconnect(socket) {
    console.log(`User disconnected: ${socket.user.fullName} (${socket.user.id})`);
    
    // Remove from active users
    this.activeUsers.delete(socket.user.id);
    
    // Remove cursor
    this.userCursors.delete(socket.user.id);
    
    // Leave all document sessions
    for (const [documentId, session] of this.documentSessions.entries()) {
      if (session.has(socket.user.id)) {
        session.delete(socket.user.id);
        if (session.size === 0) {
          this.documentSessions.delete(documentId);
        }
        
        // Notify other users
        socket.to(`document-${documentId}`).emit('user-left', {
          userId: socket.user.id,
          documentId
        });
      }
    }
    
    // Release any locks
    for (const [documentId, lock] of this.documentLocks.entries()) {
      if (lock.userId === socket.user.id) {
        this.documentLocks.delete(documentId);
        socket.to(`document-${documentId}`).emit('lock-released', {
          userId: socket.user.id,
          documentId
        });
      }
    }
  }

  getDocumentCursors(documentId) {
    const cursors = [];
    for (const [userId, cursor] of this.userCursors.entries()) {
      if (cursor.documentId === documentId) {
        cursors.push({
          userId,
          user: cursor.user,
          position: cursor.position
        });
      }
    }
    return cursors;
  }

  // Utility methods for external use
  getActiveUsers() {
    return Array.from(this.activeUsers.values()).map(socket => socket.user);
  }

  getDocumentUsers(documentId) {
    const session = this.documentSessions.get(documentId);
    if (!session) return [];
    
    return Array.from(session)
      .map(userId => this.activeUsers.get(userId)?.user)
      .filter(Boolean);
  }

  broadcastToDocument(documentId, event, data) {
    this.io.to(`document-${documentId}`).emit(event, data);
  }
}

module.exports = SocketServer;
