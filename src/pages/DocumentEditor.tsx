import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSocket } from '@/contexts/SocketContext';
import { useAuth } from '@/contexts/AuthContext';
import { CursorPresence } from '@/components/collaboration/CursorPresence';
import { CommentSystem } from '@/components/collaboration/CommentSystem';
import { ConflictResolver } from '@/components/collaboration/ConflictResolver';
import { VersionControlPanel } from '@/components/version-control/VersionControlPanel';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Save,
  Lock,
  Unlock,
  MessageSquare,
  Users,
  AlertCircle,
  CheckCircle,
  X,
  Send,
  Edit3,
  Eye,
  GitBranch
} from 'lucide-react';
import { toast } from 'sonner';

interface Document {
  id: string;
  title: string;
  content: string;
  author: string;
  lastModified: string;
  status: string;
  collaborators: number;
}

interface Comment {
  id: string;
  content: string;
  author: string;
  authorId: string;
  timestamp: string;
  resolved: boolean;
  replies: Comment[];
  position?: { start: number; end: number };
  selection?: string;
}

export const DocumentEditor: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    isConnected,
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
    stopTyping,
    documentLock,
    activeUsers
  } = useSocket();

  const [document, setDocument] = useState<Document | null>(null);
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [selectedText, setSelectedText] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [showVersionControl, setShowVersionControl] = useState(false);
  const [version, setVersion] = useState(0);
  const [lastSavedVersion, setLastSavedVersion] = useState(0);
  const [pendingChanges, setPendingChanges] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [showConflictResolver, setShowConflictResolver] = useState(false);

  const editorRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();

  // Load document data
  useEffect(() => {
    if (id && id !== 'new') {
      // In a real app, fetch from API
      setDocument({
        id,
        title: 'Sample Document',
        content: 'This is a sample document for real-time collaboration...',
        author: 'John Doe',
        lastModified: new Date().toISOString(),
        status: 'draft',
        collaborators: 3
      });
      setTitle('Sample Document');
      setContent('This is a sample document for real-time collaboration...');
    } else {
      setDocument(null);
      setTitle('');
      setContent('');
    }
  }, [id]);

  // Join document session
  useEffect(() => {
    if (isConnected && id && id !== 'new') {
      joinDocument(id);
      return () => {
        leaveDocument(id);
      };
    }
  }, [isConnected, id, joinDocument, leaveDocument]);

  // Handle cursor movement
  const handleCursorMove = useCallback((event: React.MouseEvent<HTMLTextAreaElement>) => {
    if (!editorRef.current || !isConnected) return;

    const rect = editorRef.current.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const index = editorRef.current.selectionStart;

    sendCursorMove({ x, y, index });
  }, [isConnected, sendCursorMove]);

  // Handle text selection
  const handleTextSelection = useCallback(() => {
    if (!editorRef.current) return;

    const start = editorRef.current.selectionStart;
    const end = editorRef.current.selectionEnd;

    if (start !== end) {
      const selected = content.substring(start, end);
      setSelectedText(selected);
    } else {
      setSelectedText('');
    }
  }, [content]);

  // Handle content changes with real-time sync
  const handleContentChange = useCallback((newContent: string) => {
    setContent(newContent);
    setVersion(prev => prev + 1);

    // Send typing indicator
    startTyping();
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 1000);

    // Prepare changes for real-time sync
    const changes = [{
      type: 'text-change',
      content: newContent,
      timestamp: Date.now()
    }];
    setPendingChanges(prev => [...prev, ...changes]);

    // Send changes to other users
    if (isConnected && id && id !== 'new') {
      sendDocumentEdit(changes, version + 1);
    }
  }, [isConnected, id, version, startTyping, stopTyping, sendDocumentEdit]);

  // Handle save
  const handleSave = async () => {
    if (!title.trim()) {
      toast.error('Please enter a document title');
      return;
    }

    setIsSaving(true);
    try {
      // In a real app, save to API
      await new Promise(resolve => setTimeout(resolve, 1000));

      setLastSavedVersion(version);
      setPendingChanges([]);
      toast.success('Document saved successfully');
    } catch (error) {
      toast.error('Failed to save document');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle lock request
  const handleLockRequest = () => {
    if (!documentLock) {
      requestLock();
      toast.info('Requesting document lock...');
    } else {
      releaseLock();
      toast.info('Document lock released');
    }
  };

  // Handle comment submission
  const handleCommentSubmit = (comment: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'>) => {
    sendComment(comment);

    // Add to local state
    const newCommentObj: Comment = {
      id: Date.now().toString(),
      ...comment,
      authorId: user?.id || '',
      timestamp: new Date().toISOString(),
      resolved: false,
      replies: []
    };

    setComments(prev => [...prev, newCommentObj]);
    toast.success('Comment added');
  };

  // Handle comment reply
  const handleCommentReply = (commentId: string, reply: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'>) => {
    sendCommentReply(commentId, reply);

    // Add to local state
    setComments(prev => prev.map(comment => {
      if (comment.id === commentId) {
        return {
          ...comment,
          replies: [...comment.replies, {
            id: Date.now().toString(),
            ...reply,
            timestamp: new Date().toISOString(),
            resolved: false,
            replies: []
          }]
        };
      }
      return comment;
    }));
  };

  // Handle comment resolution
  const handleCommentResolve = (commentId: string) => {
    resolveComment(commentId);

    setComments(prev => prev.map(comment =>
      comment.id === commentId
        ? { ...comment, resolved: true }
        : comment
    ));
  };

  // Check if user has lock
  const hasLock = documentLock?.userId === user?.id;

  // Handle commit creation
  const handleCommit = (title: string, message: string) => {
    // In a real implementation, this would create a commit
    toast.success(`Commit created: ${title}`);
    // You would typically call the version control API here
  };

  return (
    <div className="flex h-full bg-gray-50">
      {/* Main Editor */}
      <div className="flex-1 flex flex-col">
        {/* Editor Header */}
        <div className="bg-white border-b px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document title..."
                className="text-xl font-semibold border-none p-0 h-auto focus-visible:ring-0"
              />
              <Badge variant={document?.status === 'draft' ? 'secondary' : 'default'}>
                {document?.status || 'draft'}
              </Badge>
            </div>

            <div className="flex items-center gap-2">
              {/* Connection Status */}
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="text-sm text-gray-600">
                  {isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>

              {/* Active Users */}
              <div className="flex items-center gap-1">
                <Users className="h-4 w-4 text-gray-500" />
                <span className="text-sm text-gray-600">{activeUsers.length} active</span>
              </div>

              {/* Lock Status */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleLockRequest}
                      disabled={!isConnected}
                      className={hasLock ? 'text-green-600' : 'text-gray-500'}
                    >
                      {hasLock ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {hasLock ? 'You have the lock' : 'Request lock'}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {/* Comments Toggle */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowComments(!showComments)}
                className={showComments ? 'text-blue-600' : 'text-gray-500'}
              >
                <MessageSquare className="h-4 w-4" />
              </Button>

              {/* Version Control Toggle */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowVersionControl(!showVersionControl)}
                className={showVersionControl ? 'text-blue-600' : 'text-gray-500'}
              >
                <GitBranch className="h-4 w-4" />
              </Button>

              {/* Save Button */}
              <Button
                onClick={handleSave}
                disabled={isSaving || version === lastSavedVersion}
                className="ml-2"
              >
                <Save className="h-4 w-4 mr-2" />
                {isSaving ? 'Saving...' : 'Save'}
              </Button>
            </div>
          </div>
        </div>

        {/* Editor Content */}
        <div className="flex-1 relative" ref={containerRef}>
          <Textarea
            ref={editorRef}
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            onMouseMove={handleCursorMove}
            onSelect={handleTextSelection}
            placeholder="Start writing your document..."
            className="h-full resize-none border-none p-6 text-lg leading-relaxed focus-visible:ring-0"
            disabled={!hasLock && documentLock !== null}
          />

          {/* Cursor Presence Overlay */}
          <CursorPresence containerRef={containerRef} />

          {/* Lock Warning */}
          {!hasLock && documentLock && (
            <div className="absolute top-4 right-4 bg-yellow-50 border border-yellow-200 rounded-lg p-3 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-yellow-600" />
              <span className="text-sm text-yellow-800">
                Document is locked by another user
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Comments Sidebar */}
      {showComments && (
        <div className="w-80 bg-white border-l">
          <CommentSystem
            documentId={id || ''}
            comments={comments}
            onAddComment={handleCommentSubmit}
            onReplyComment={handleCommentReply}
            onResolveComment={handleCommentResolve}
            onDeleteComment={(commentId) => {
              setComments(prev => prev.filter(c => c.id !== commentId));
              toast.success('Comment deleted');
            }}
            selectedText={selectedText}
          />
        </div>
      )}

      {/* Version Control Sidebar */}
      {showVersionControl && (
        <div className="w-96 bg-white border-l">
          <VersionControlPanel
            documentId={id || ''}
            currentContent={content}
            onContentChange={setContent}
            onCommit={handleCommit}
          />
        </div>
      )}

      {/* Conflict Resolver */}
      {showConflictResolver && (
        <ConflictResolver
          conflicts={conflicts}
          onResolve={(conflictId, resolution, mergedContent) => {
            // Handle conflict resolution
            setConflicts(prev => prev.filter(c => c.id !== conflictId));
            toast.success('Conflict resolved');
          }}
          onApplyAll={(resolution) => {
            // Handle bulk resolution
            setConflicts([]);
            toast.success(`Applied ${resolution} to all conflicts`);
          }}
        />
      )}
    </div>
  );
};