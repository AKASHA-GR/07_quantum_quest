import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { 
  MessageSquare, 
  Reply, 
  CheckCircle, 
  X, 
  Send, 
  Edit3,
  MoreHorizontal,
  Flag,
  User,
  Clock
} from 'lucide-react';
import { useSocket } from '@/contexts/SocketContext';
import { useAuth } from '@/contexts/AuthContext';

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

interface CommentSystemProps {
  documentId: string;
  comments: Comment[];
  onAddComment: (comment: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'>) => void;
  onReplyComment: (commentId: string, reply: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'>) => void;
  onResolveComment: (commentId: string) => void;
  onDeleteComment: (commentId: string) => void;
  selectedText?: string;
}

export const CommentSystem: React.FC<CommentSystemProps> = ({
  documentId,
  comments,
  onAddComment,
  onReplyComment,
  onResolveComment,
  onDeleteComment,
  selectedText
}) => {
  const { user } = useAuth();
  const [newComment, setNewComment] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [editingComment, setEditingComment] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [showResolved, setShowResolved] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unresolved' | 'mine'>('all');

  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new comments are added
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [comments]);

  const handleSubmitComment = () => {
    if (!newComment.trim()) return;

    const comment: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'> = {
      content: newComment,
      author: user?.fullName || 'Unknown User',
      authorId: user?.id || '',
      position: undefined,
      selection: selectedText
    };

    onAddComment(comment);
    setNewComment('');
  };

  const handleSubmitReply = (commentId: string) => {
    if (!replyContent.trim()) return;

    const reply: Omit<Comment, 'id' | 'timestamp' | 'resolved' | 'replies'> = {
      content: replyContent,
      author: user?.fullName || 'Unknown User',
      authorId: user?.id || '',
      position: undefined,
      selection: undefined
    };

    onReplyComment(commentId, reply);
    setReplyContent('');
    setReplyingTo(null);
  };

  const handleEditComment = (commentId: string, currentContent: string) => {
    setEditingComment(commentId);
    setEditContent(currentContent);
  };

  const handleSaveEdit = (commentId: string) => {
    // In a real app, you'd call an API to update the comment
    setEditingComment(null);
    setEditContent('');
  };

  const filteredComments = comments.filter(comment => {
    if (!showResolved && comment.resolved) return false;
    if (filter === 'unresolved' && comment.resolved) return false;
    if (filter === 'mine' && comment.authorId !== user?.id) return false;
    return true;
  });

  const canEditComment = (comment: Comment) => {
    return comment.authorId === user?.id;
  };

  const canDeleteComment = (comment: Comment) => {
    return comment.authorId === user?.id || user?.role === 'admin';
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b bg-gray-50">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-lg">Comments</h3>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {comments.filter(c => !c.resolved).length} unresolved
            </Badge>
            <Badge variant="outline" className="text-xs">
              {comments.length} total
            </Badge>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          <Button
            variant={filter === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('all')}
          >
            All
          </Button>
          <Button
            variant={filter === 'unresolved' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('unresolved')}
          >
            Unresolved
          </Button>
          <Button
            variant={filter === 'mine' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('mine')}
          >
            Mine
          </Button>
          <Button
            variant={showResolved ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowResolved(!showResolved)}
          >
            {showResolved ? 'Hide' : 'Show'} Resolved
          </Button>
        </div>
      </div>

      {/* Comments List */}
      <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
        <div className="space-y-4">
          {filteredComments.map((comment) => (
            <Card key={comment.id} className={comment.resolved ? 'opacity-75' : ''}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <Avatar className="w-6 h-6">
                      <AvatarFallback className="text-xs">
                        {comment.author.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <span className="text-sm font-medium">{comment.author}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500">
                          {formatTimestamp(comment.timestamp)}
                        </span>
                        {comment.resolved && (
                          <Badge variant="secondary" className="text-xs">
                            Resolved
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-1">
                    {canEditComment(comment) && !comment.resolved && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditComment(comment.id, comment.content)}
                            >
                              <Edit3 className="h-3 w-3" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Edit comment</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                    
                    {canDeleteComment(comment) && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onDeleteComment(comment.id)}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Delete comment</TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="pt-0">
                {editingComment === comment.id ? (
                  <div className="space-y-2">
                    <Textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="Edit your comment..."
                      className="min-h-[80px]"
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleSaveEdit(comment.id)}>
                        Save
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        onClick={() => setEditingComment(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm mb-2">{comment.content}</p>
                    
                    {comment.selection && (
                      <div className="p-2 bg-blue-50 border border-blue-200 rounded text-xs mb-2">
                        <strong>Selected text:</strong> "{comment.selection}"
                      </div>
                    )}
                    
                    {/* Replies */}
                    {comment.replies.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {comment.replies.map((reply) => (
                          <div key={reply.id} className="pl-4 border-l-2 border-gray-200">
                            <div className="flex items-center gap-2 mb-1">
                              <Avatar className="w-5 h-5">
                                <AvatarFallback className="text-xs">
                                  {reply.author.split(' ').map(n => n[0]).join('')}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-xs font-medium">{reply.author}</span>
                              <span className="text-xs text-gray-500">
                                {formatTimestamp(reply.timestamp)}
                              </span>
                            </div>
                            <p className="text-xs">{reply.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    
                    {/* Actions */}
                    <div className="flex items-center gap-2 mt-3">
                      {!comment.resolved && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setReplyingTo(comment.id)}
                            className="text-xs"
                          >
                            <Reply className="h-3 w-3 mr-1" />
                            Reply
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onResolveComment(comment.id)}
                            className="text-xs"
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Resolve
                          </Button>
                        </>
                      )}
                    </div>
                    
                    {/* Reply Form */}
                    {replyingTo === comment.id && (
                      <div className="mt-3 space-y-2">
                        <Textarea
                          value={replyContent}
                          onChange={(e) => setReplyContent(e.target.value)}
                          placeholder="Write a reply..."
                          className="min-h-[60px]"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleSubmitReply(comment.id)}>
                            <Send className="h-3 w-3 mr-1" />
                            Reply
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => setReplyingTo(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
          
          {filteredComments.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No comments yet</p>
              <p className="text-sm">Start the conversation!</p>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Add Comment */}
      <div className="p-4 border-t bg-gray-50">
        <div className="space-y-2">
          <Textarea
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add a comment..."
            className="min-h-[80px]"
            onKeyPress={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                handleSubmitComment();
              }
            }}
          />
          {selectedText && (
            <div className="p-2 bg-blue-50 border border-blue-200 rounded text-xs">
              <strong>Selected text:</strong> "{selectedText}"
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-xs text-gray-500">
              Press Ctrl+Enter to submit
            </span>
            <Button size="sm" onClick={handleSubmitComment} disabled={!newComment.trim()}>
              <Send className="h-3 w-3 mr-1" />
              Comment
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
