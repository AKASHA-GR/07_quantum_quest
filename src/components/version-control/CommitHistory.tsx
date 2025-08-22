import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
    GitCommit,
    Tag,
    RotateCcw,
    Plus,
    Calendar,
    User,
    FileText,
    MessageSquare,
    CheckCircle,
    AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';

interface Commit {
    id: string;
    commitHash: string;
    shortHash: string;
    title: string;
    message: string;
    author: {
        fullName: string;
        initials: string;
    };
    authorName: string;
    createdAt: string;
    timeAgo: string;
    branchName: string;
    changes: any[];
    tags: any[];
}

interface CommitHistoryProps {
    commits: Commit[];
    loading: boolean;
    currentBranch: string;
    onCommit: (title: string, message: string) => void;
    onRollback: (commitHash: string) => void;
    onAddTag: (commitHash: string, tagName: string, color: string) => void;
    selectedCommits: string[];
    onSelectCommit: (commitHash: string) => void;
}

export const CommitHistory: React.FC<CommitHistoryProps> = ({
    commits,
    loading,
    currentBranch,
    onCommit,
    onRollback,
    onAddTag,
    selectedCommits,
    onSelectCommit
}) => {
    const [showCommitDialog, setShowCommitDialog] = useState(false);
    const [showTagDialog, setShowTagDialog] = useState(false);
    const [selectedCommit, setSelectedCommit] = useState<Commit | null>(null);
    const [commitTitle, setCommitTitle] = useState('');
    const [commitMessage, setCommitMessage] = useState('');
    const [tagName, setTagName] = useState('');
    const [tagColor, setTagColor] = useState('#3B82F6');

    const handleCommit = () => {
        if (!commitTitle.trim()) {
            toast.error('Commit title is required');
            return;
        }

        onCommit(commitTitle.trim(), commitMessage.trim());
        setCommitTitle('');
        setCommitMessage('');
        setShowCommitDialog(false);
    };

    const handleAddTag = () => {
        if (!tagName.trim()) {
            toast.error('Tag name is required');
            return;
        }

        if (!selectedCommit) return;

        onAddTag(selectedCommit.commitHash, tagName.trim(), tagColor);
        setTagName('');
        setTagColor('#3B82F6');
        setShowTagDialog(false);
    };

    const getChangeSummary = (changes: any[]) => {
        const additions = changes.filter(c => c.type === 'insert').length;
        const deletions = changes.filter(c => c.type === 'delete').length;
        const modifications = changes.filter(c => c.type === 'replace').length;

        return { additions, deletions, modifications };
    };

    const getCursorColor = (name: string) => {
        const colors = [
            '#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6',
            '#06B6D4', '#84CC16', '#F97316', '#EC4899', '#6366F1'
        ];
        const index = name.charCodeAt(0) % colors.length;
        return colors[index];
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b">
                <div className="flex items-center space-x-2">
                    <GitCommit className="h-5 w-5 text-blue-600" />
                    <h3 className="text-lg font-semibold">Commit History</h3>
                    <Badge variant="outline">{commits.length} commits</Badge>
                </div>

                <Dialog open={showCommitDialog} onOpenChange={setShowCommitDialog}>
                    <DialogTrigger asChild>
                        <Button size="sm">
                            <Plus className="h-4 w-4 mr-2" />
                            New Commit
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Create New Commit</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div>
                                <label className="text-sm font-medium">Commit Title *</label>
                                <Input
                                    value={commitTitle}
                                    onChange={(e) => setCommitTitle(e.target.value)}
                                    placeholder="Brief description of changes"
                                    className="mt-1"
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Commit Message</label>
                                <Textarea
                                    value={commitMessage}
                                    onChange={(e) => setCommitMessage(e.target.value)}
                                    placeholder="Detailed description of changes (optional)"
                                    className="mt-1"
                                    rows={3}
                                />
                            </div>
                            <div className="flex justify-end space-x-2">
                                <Button variant="outline" onClick={() => setShowCommitDialog(false)}>
                                    Cancel
                                </Button>
                                <Button onClick={handleCommit}>
                                    Create Commit
                                </Button>
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>

            {/* Commit List */}
            <ScrollArea className="flex-1">
                <div className="p-4 space-y-4">
                    {commits.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">
                            <GitCommit className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                            <p>No commits yet</p>
                            <p className="text-sm">Create your first commit to start tracking changes</p>
                        </div>
                    ) : (
                        commits.map((commit, index) => {
                            const changeSummary = getChangeSummary(commit.changes);
                            const isSelected = selectedCommits.includes(commit.commitHash);

                            return (
                                <Card
                                    key={commit.id}
                                    className={`cursor-pointer transition-all hover:shadow-md ${isSelected ? 'ring-2 ring-blue-500 bg-blue-50' : ''
                                        }`}
                                    onClick={() => onSelectCommit(commit.commitHash)}
                                >
                                    <CardContent className="p-4">
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start space-x-3 flex-1">
                                                <Avatar className="h-8 w-8">
                                                    <AvatarImage src="" />
                                                    <AvatarFallback
                                                        style={{ backgroundColor: getCursorColor(commit.authorName) }}
                                                        className="text-white text-xs"
                                                    >
                                                        {commit.author?.initials || commit.authorName.charAt(0).toUpperCase()}
                                                    </AvatarFallback>
                                                </Avatar>

                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center space-x-2 mb-1">
                                                        <h4 className="font-medium text-sm truncate">{commit.title}</h4>
                                                        <Badge variant="secondary" className="text-xs">
                                                            {commit.shortHash}
                                                        </Badge>
                                                        {commit.tags && commit.tags.length > 0 && (
                                                            <div className="flex space-x-1">
                                                                {commit.tags.slice(0, 2).map((tag, tagIndex) => (
                                                                    <Badge
                                                                        key={tagIndex}
                                                                        variant="outline"
                                                                        className="text-xs"
                                                                        style={{
                                                                            borderColor: tag.color,
                                                                            color: tag.color
                                                                        }}
                                                                    >
                                                                        {tag.name}
                                                                    </Badge>
                                                                ))}
                                                                {commit.tags.length > 2 && (
                                                                    <Badge variant="outline" className="text-xs">
                                                                        +{commit.tags.length - 2}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>

                                                    {commit.message && (
                                                        <p className="text-sm text-gray-600 mb-2 line-clamp-2">
                                                            {commit.message}
                                                        </p>
                                                    )}

                                                    <div className="flex items-center space-x-4 text-xs text-gray-500">
                                                        <div className="flex items-center space-x-1">
                                                            <User className="h-3 w-3" />
                                                            <span>{commit.authorName}</span>
                                                        </div>
                                                        <div className="flex items-center space-x-1">
                                                            <Calendar className="h-3 w-3" />
                                                            <span>{commit.timeAgo}</span>
                                                        </div>
                                                        <div className="flex items-center space-x-1">
                                                            <FileText className="h-3 w-3" />
                                                            <span>
                                                                {changeSummary.additions > 0 && `+${changeSummary.additions}`}
                                                                {changeSummary.deletions > 0 && ` -${changeSummary.deletions}`}
                                                                {changeSummary.modifications > 0 && ` ~${changeSummary.modifications}`}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center space-x-1 ml-4">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedCommit(commit);
                                                        setShowTagDialog(true);
                                                    }}
                                                    title="Add tag"
                                                >
                                                    <Tag className="h-4 w-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onRollback(commit.commitHash);
                                                    }}
                                                    title="Rollback to this version"
                                                >
                                                    <RotateCcw className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })
                    )}
                </div>
            </ScrollArea>

            {/* Tag Dialog */}
            <Dialog open={showTagDialog} onOpenChange={setShowTagDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add Tag to Commit</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div>
                            <label className="text-sm font-medium">Tag Name *</label>
                            <Input
                                value={tagName}
                                onChange={(e) => setTagName(e.target.value)}
                                placeholder="e.g., v1.0.0, milestone, release"
                                className="mt-1"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium">Tag Color</label>
                            <div className="flex items-center space-x-2 mt-1">
                                <input
                                    type="color"
                                    value={tagColor}
                                    onChange={(e) => setTagColor(e.target.value)}
                                    className="w-10 h-8 rounded border"
                                />
                                <Input
                                    value={tagColor}
                                    onChange={(e) => setTagColor(e.target.value)}
                                    placeholder="#3B82F6"
                                    className="flex-1"
                                />
                            </div>
                        </div>
                        <div className="flex justify-end space-x-2">
                            <Button variant="outline" onClick={() => setShowTagDialog(false)}>
                                Cancel
                            </Button>
                            <Button onClick={handleAddTag}>
                                Add Tag
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
};
