import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

interface CursorPosition {
    userId: string;
    user: {
        id: string;
        fullName: string;
        initials: string;
        role: string;
    };
    position: {
        x: number;
        y: number;
        index: number;
    };
}

interface DocumentEdit {
    userId: string;
    user: {
        id: string;
        fullName: string;
        initials: string;
        role: string;
    };
    changes: any[];
    version: number;
    documentId: string;
    timestamp: string;
}

interface Comment {
    id: string;
    content: string;
    author: string;
    timestamp: string;
    resolved: boolean;
    replies: Comment[];
}

interface DocumentLock {
    userId: string;
    timestamp: number;
}

interface SocketContextType {
    socket: Socket | null;
    isConnected: boolean;
    currentDocumentId: string | null;
    activeUsers: any[];
    cursors: CursorPosition[];
    documentLock: DocumentLock | null;
    joinDocument: (documentId: string) => void;
    leaveDocument: (documentId: string) => void;
    sendCursorMove: (position: { x: number; y: number; index: number }) => void;
    sendDocumentEdit: (changes: any[], version: number) => void;
    sendComment: (comment: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'>) => void;
    sendCommentReply: (commentId: string, reply: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'>) => void;
    resolveComment: (commentId: string) => void;
    requestLock: () => void;
    releaseLock: () => void;
    startTyping: () => void;
    stopTyping: () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const useSocket = () => {
    const context = useContext(SocketContext);
    if (context === undefined) {
        throw new Error('useSocket must be used within a SocketProvider');
    }
    return context;
};

interface SocketProviderProps {
    children: ReactNode;
}

export const SocketProvider: React.FC<SocketProviderProps> = ({ children }) => {
    const { user, token } = useAuth();
    const [socket, setSocket] = useState<Socket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [currentDocumentId, setCurrentDocumentId] = useState<string | null>(null);
    const [activeUsers, setActiveUsers] = useState<any[]>([]);
    const [cursors, setCursors] = useState<CursorPosition[]>([]);
    const [documentLock, setDocumentLock] = useState<DocumentLock | null>(null);
    const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());

    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001/api';
    const SOCKET_URL = API_BASE_URL.replace('/api', '');

    useEffect(() => {
        if (!user || !token) {
            if (socket) {
                socket.disconnect();
                setSocket(null);
                setIsConnected(false);
            }
            return;
        }

        // Initialize socket connection
        const newSocket = io(SOCKET_URL, {
            auth: {
                token
            },
            transports: ['websocket', 'polling']
        });

        newSocket.on('connect', () => {
            console.log('Socket connected');
            setIsConnected(true);
        });

        newSocket.on('disconnect', () => {
            console.log('Socket disconnected');
            setIsConnected(false);
            setActiveUsers([]);
            setCursors([]);
            setDocumentLock(null);
            setTypingUsers(new Set());
        });

        newSocket.on('connect_error', (error) => {
            console.error('Socket connection error:', error);
            setIsConnected(false);
        });

        // Document events
        newSocket.on('document-joined', (data) => {
            console.log('Joined document:', data);
            setCurrentDocumentId(data.documentId);
            setActiveUsers(data.currentUsers);
            setCursors(data.cursors);
            setDocumentLock(data.lock);
        });

        newSocket.on('user-joined', (data) => {
            console.log('User joined:', data);
            setActiveUsers(prev => [...prev, data.user]);
        });

        newSocket.on('user-left', (data) => {
            console.log('User left:', data);
            setActiveUsers(prev => prev.filter(user => user.id !== data.userId));
            setCursors(prev => prev.filter(cursor => cursor.userId !== data.userId));
            setTypingUsers(prev => {
                const newSet = new Set(prev);
                newSet.delete(data.userId);
                return newSet;
            });
        });

        // Cursor events
        newSocket.on('cursor-moved', (data) => {
            setCursors(prev => {
                const existingIndex = prev.findIndex(cursor => cursor.userId === data.userId);
                const newCursor = {
                    userId: data.userId,
                    user: data.user,
                    position: data.position
                };

                if (existingIndex >= 0) {
                    const newCursors = [...prev];
                    newCursors[existingIndex] = newCursor;
                    return newCursors;
                } else {
                    return [...prev, newCursor];
                }
            });
        });

        // Document edit events
        newSocket.on('document-edited', (data: DocumentEdit) => {
            console.log('Document edited:', data);
            // Handle document edit - this will be implemented in the document editor
        });

        // Comment events
        newSocket.on('comment-added', (data) => {
            console.log('Comment added:', data);
            // Handle comment addition - this will be implemented in the comment system
        });

        newSocket.on('comment-replied', (data) => {
            console.log('Comment replied:', data);
            // Handle comment reply
        });

        newSocket.on('comment-resolved', (data) => {
            console.log('Comment resolved:', data);
            // Handle comment resolution
        });

        // Lock events
        newSocket.on('lock-granted', (data) => {
            console.log('Lock granted:', data);
            setDocumentLock({
                userId: user.id,
                timestamp: Date.now()
            });
        });

        newSocket.on('lock-denied', (data) => {
            console.log('Lock denied:', data);
            // Handle lock denial
        });

        newSocket.on('lock-acquired', (data) => {
            console.log('Lock acquired by:', data);
            setDocumentLock({
                userId: data.userId,
                timestamp: Date.now()
            });
        });

        newSocket.on('lock-released', (data) => {
            console.log('Lock released:', data);
            setDocumentLock(null);
        });

        // Typing events
        newSocket.on('user-typing', (data) => {
            setTypingUsers(prev => new Set(prev).add(data.userId));
        });

        newSocket.on('user-stopped-typing', (data) => {
            setTypingUsers(prev => {
                const newSet = new Set(prev);
                newSet.delete(data.userId);
                return newSet;
            });
        });

        setSocket(newSocket);

        return () => {
            newSocket.disconnect();
        };
    }, [user, token, SOCKET_URL]);

    const joinDocument = (documentId: string) => {
        if (socket && isConnected) {
            socket.emit('join-document', documentId);
        }
    };

    const leaveDocument = (documentId: string) => {
        if (socket && isConnected) {
            socket.emit('leave-document', documentId);
            setCurrentDocumentId(null);
            setActiveUsers([]);
            setCursors([]);
            setDocumentLock(null);
            setTypingUsers(new Set());
        }
    };

    const sendCursorMove = (position: { x: number; y: number; index: number }) => {
        if (socket && isConnected && currentDocumentId) {
            socket.emit('cursor-move', {
                documentId: currentDocumentId,
                position
            });
        }
    };

    const sendDocumentEdit = (changes: any[], version: number) => {
        if (socket && isConnected && currentDocumentId) {
            socket.emit('document-edit', {
                documentId: currentDocumentId,
                changes,
                version
            });
        }
    };

    const sendComment = (comment: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'>) => {
        if (socket && isConnected && currentDocumentId) {
            socket.emit('add-comment', {
                documentId: currentDocumentId,
                comment
            });
        }
    };

    const sendCommentReply = (commentId: string, reply: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'>) => {
        if (socket && isConnected && currentDocumentId) {
            socket.emit('reply-comment', {
                documentId: currentDocumentId,
                commentId,
                reply
            });
        }
    };

    const resolveComment = (commentId: string) => {
        if (socket && isConnected && currentDocumentId) {
            socket.emit('resolve-comment', {
                documentId: currentDocumentId,
                commentId
            });
        }
    };

    const requestLock = () => {
        if (socket && isConnected && currentDocumentId) {
            socket.emit('request-lock', currentDocumentId);
        }
    };

    const releaseLock = () => {
        if (socket && isConnected && currentDocumentId) {
            socket.emit('release-lock', currentDocumentId);
        }
    };

    const startTyping = () => {
        if (socket && isConnected && currentDocumentId) {
            socket.emit('typing-start', currentDocumentId);
        }
    };

    const stopTyping = () => {
        if (socket && isConnected && currentDocumentId) {
            socket.emit('typing-stop', currentDocumentId);
        }
    };

    const value: SocketContextType = {
        socket,
        isConnected,
        currentDocumentId,
        activeUsers,
        cursors,
        documentLock,
        joinDocument,
        leaveDocument,
        sendCursorMove,
        sendDocumentEdit,
        sendComment,
        sendCommentReply,
        resolveComment,
        requestLock,
        releaseLock,
        startTyping,
        stopTyping
    };

    return (
        <SocketContext.Provider value={value}>
            {children}
        </SocketContext.Provider>
    );
};
