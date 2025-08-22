import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Upload,
    Folder,
    File,
    Search,
    Grid,
    List,
    MoreVertical,
    Download,
    Share,
    Trash2,
    Edit,
    Eye,
    Copy,
    Move,
    Tag,
    Filter,
    SortAsc,
    SortDesc,
    Plus,
    FolderPlus,
    UploadCloud,
    HardDrive,
    Image,
    Video,
    Music,
    Archive,
    FileText
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';

interface FileItem {
    _id: string;
    title: string;
    originalName: string;
    mimeType: string;
    fileSize: number;
    formattedSize: string;
    fileType: string;
    isImage: boolean;
    isVideo: boolean;
    isAudio: boolean;
    isDocument: boolean;
    thumbnailPath?: string;
    previewPath?: string;
    tags: string[];
    createdAt: string;
    updatedAt: string;
    downloadCount: number;
    viewCount: number;
    owner: {
        _id: string;
        username: string;
        email: string;
    };
    folderId?: string;
    collectionId?: string;
    isPublic: boolean;
    publicLink?: string;
    version: number;
    processingStatus: 'pending' | 'processing' | 'completed' | 'failed';
}

interface FolderItem {
    _id: string;
    name: string;
    description: string;
    path: string;
    level: number;
    fileCount: number;
    folderCount: number;
    totalSize: number;
    formattedTotalSize: string;
    color: string;
    icon: string;
    isRoot: boolean;
    children: FolderItem[];
}

interface StorageStats {
    used: number;
    quota: number;
    available: number;
    fileCount: number;
    formattedUsed: string;
    formattedQuota: string;
    formattedAvailable: string;
}

const FileManager: React.FC = () => {
    const { user } = useAuth();
    const { toast } = useToast();

    // State
    const [files, setFiles] = useState<FileItem[]>([]);
    const [folders, setFolders] = useState<FolderItem[]>([]);
    const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    // View and filter state
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
    const [currentFolder, setCurrentFolder] = useState<string | null>(null);
    const [sortBy, setSortBy] = useState('createdAt');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [fileTypeFilter, setFileTypeFilter] = useState<string>('');

    // Dialog states
    const [showUploadDialog, setShowUploadDialog] = useState(false);
    const [showCreateFolderDialog, setShowCreateFolderDialog] = useState(false);
    const [showShareDialog, setShowShareDialog] = useState(false);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [selectedFileForAction, setSelectedFileForAction] = useState<FileItem | null>(null);

    // Form states
    const [newFolderName, setNewFolderName] = useState('');
    const [newFolderDescription, setNewFolderDescription] = useState('');
    const [shareEmail, setShareEmail] = useState('');
    const [sharePermission, setSharePermission] = useState<'view' | 'edit' | 'admin'>('view');

    // API base URL
    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

    // Fetch files
    const fetchFiles = useCallback(async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams({
                sortBy,
                sortOrder,
                ...(currentFolder && { folderId: currentFolder }),
                ...(searchQuery && { search: searchQuery }),
                ...(fileTypeFilter && { fileType: fileTypeFilter })
            });

            const response = await fetch(`${API_BASE_URL}/api/files?${params}`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                setFiles(data.data);
            } else {
                throw new Error('Failed to fetch files');
            }
        } catch (error) {
            console.error('Error fetching files:', error);
            toast({
                title: "Error",
                description: "Failed to load files",
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    }, [currentFolder, searchQuery, sortBy, sortOrder, fileTypeFilter, API_BASE_URL, toast]);

    // Fetch folders
    const fetchFolders = useCallback(async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/files/folders`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                setFolders(data.data);
            }
        } catch (error) {
            console.error('Error fetching folders:', error);
        }
    }, [API_BASE_URL]);

    // Fetch storage stats
    const fetchStorageStats = useCallback(async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/files/stats/storage`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (response.ok) {
                const data = await response.json();
                setStorageStats(data.data);
            }
        } catch (error) {
            console.error('Error fetching storage stats:', error);
        }
    }, [API_BASE_URL]);

    // Load data on mount
    useEffect(() => {
        fetchFiles();
        fetchFolders();
        fetchStorageStats();
    }, [fetchFiles, fetchFolders, fetchStorageStats]);

    // File upload handler
    const handleFileUpload = async (files: FileList) => {
        try {
            setUploading(true);
            setUploadProgress(0);

            const formData = new FormData();
            Array.from(files).forEach(file => {
                formData.append('files', file);
            });

            if (currentFolder) {
                formData.append('folderId', currentFolder);
            }

            const response = await fetch(`${API_BASE_URL}/api/files/upload/bulk`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: formData
            });

            if (response.ok) {
                const data = await response.json();
                toast({
                    title: "Success",
                    description: `${data.data.length} files uploaded successfully`
                });
                fetchFiles();
                fetchStorageStats();
            } else {
                throw new Error('Upload failed');
            }
        } catch (error) {
            console.error('Upload error:', error);
            toast({
                title: "Error",
                description: "Failed to upload files",
                variant: "destructive"
            });
        } finally {
            setUploading(false);
            setUploadProgress(0);
            setShowUploadDialog(false);
        }
    };

    // Create folder
    const handleCreateFolder = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/files/folders`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    name: newFolderName,
                    description: newFolderDescription,
                    parentId: currentFolder
                })
            });

            if (response.ok) {
                toast({
                    title: "Success",
                    description: "Folder created successfully"
                });
                fetchFolders();
                setNewFolderName('');
                setNewFolderDescription('');
                setShowCreateFolderDialog(false);
            } else {
                throw new Error('Failed to create folder');
            }
        } catch (error) {
            console.error('Create folder error:', error);
            toast({
                title: "Error",
                description: "Failed to create folder",
                variant: "destructive"
            });
        }
    };

    // Delete files
    const handleDeleteFiles = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/files/bulk/delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    fileIds: selectedFiles
                })
            });

            if (response.ok) {
                toast({
                    title: "Success",
                    description: "Files deleted successfully"
                });
                setSelectedFiles([]);
                fetchFiles();
                fetchStorageStats();
            } else {
                throw new Error('Failed to delete files');
            }
        } catch (error) {
            console.error('Delete error:', error);
            toast({
                title: "Error",
                description: "Failed to delete files",
                variant: "destructive"
            });
        } finally {
            setShowDeleteDialog(false);
        }
    };

    // Share file
    const handleShareFile = async () => {
        if (!selectedFileForAction) return;

        try {
            const response = await fetch(`${API_BASE_URL}/api/files/${selectedFileForAction._id}/share`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    isPublic: true,
                    users: shareEmail ? [{ userId: shareEmail, permission: sharePermission }] : []
                })
            });

            if (response.ok) {
                toast({
                    title: "Success",
                    description: "File shared successfully"
                });
                setShareEmail('');
                setSharePermission('view');
                setShowShareDialog(false);
                setSelectedFileForAction(null);
            } else {
                throw new Error('Failed to share file');
            }
        } catch (error) {
            console.error('Share error:', error);
            toast({
                title: "Error",
                description: "Failed to share file",
                variant: "destructive"
            });
        }
    };

    // Download file
    const handleDownload = async (fileId: string, fileName: string) => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/files/${fileId}/download`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);
            }
        } catch (error) {
            console.error('Download error:', error);
            toast({
                title: "Error",
                description: "Failed to download file",
                variant: "destructive"
            });
        }
    };

    // Get file icon
    const getFileIcon = (file: FileItem) => {
        if (file.isImage) return <Image className="h-8 w-8 text-green-500" />;
        if (file.isVideo) return <Video className="h-8 w-8 text-red-500" />;
        if (file.isAudio) return <Music className="h-8 w-8 text-purple-500" />;
        if (file.isDocument) return <FileText className="h-8 w-8 text-blue-500" />;
        if (file.mimeType.includes('spreadsheet')) return <File className="h-8 w-8 text-green-600" />;
        if (file.mimeType.includes('presentation')) return <File className="h-8 w-8 text-orange-500" />;
        if (file.mimeType.includes('archive')) return <Archive className="h-8 w-8 text-gray-500" />;
        return <File className="h-8 w-8 text-gray-400" />;
    };

    // Drag and drop handlers
    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        const droppedFiles = e.dataTransfer.files;
        if (droppedFiles.length > 0) {
            handleFileUpload(droppedFiles);
        }
    };

    return (
        <div className="container mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">File Manager</h1>
                    <p className="text-gray-600">Organize and manage your files</p>
                </div>

                <div className="flex items-center space-x-2">
                    <Button
                        variant="outline"
                        onClick={() => setShowCreateFolderDialog(true)}
                    >
                        <FolderPlus className="h-4 w-4 mr-2" />
                        New Folder
                    </Button>
                    <Button onClick={() => setShowUploadDialog(true)}>
                        <Upload className="h-4 w-4 mr-2" />
                        Upload Files
                    </Button>
                </div>
            </div>

            {/* Storage Stats */}
            {storageStats && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center">
                            <HardDrive className="h-5 w-5 mr-2" />
                            Storage Usage
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                                <span>Used: {storageStats.formattedUsed}</span>
                                <span>Available: {storageStats.formattedAvailable}</span>
                            </div>
                            <Progress
                                value={(storageStats.used / storageStats.quota) * 100}
                                className="h-2"
                            />
                            <div className="text-xs text-gray-500">
                                {storageStats.fileCount} files • {storageStats.formattedQuota} total
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Toolbar */}
            <div className="flex items-center justify-between bg-white p-4 rounded-lg border">
                <div className="flex items-center space-x-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                        <Input
                            placeholder="Search files..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 w-64"
                        />
                    </div>

                    <select
                        value={fileTypeFilter}
                        onChange={(e) => setFileTypeFilter(e.target.value)}
                        className="border rounded px-3 py-2"
                    >
                        <option value="">All Types</option>
                        <option value="image">Images</option>
                        <option value="video">Videos</option>
                        <option value="audio">Audio</option>
                        <option value="document">Documents</option>
                        <option value="archive">Archives</option>
                    </select>
                </div>

                <div className="flex items-center space-x-2">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                    >
                        {sortOrder === 'asc' ? <SortAsc className="h-4 w-4" /> : <SortDesc className="h-4 w-4" />}
                    </Button>

                    <Button
                        variant={viewMode === 'grid' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setViewMode('grid')}
                    >
                        <Grid className="h-4 w-4" />
                    </Button>
                    <Button
                        variant={viewMode === 'list' ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setViewMode('list')}
                    >
                        <List className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {/* Breadcrumb */}
            <div className="flex items-center space-x-2 text-sm">
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentFolder(null)}
                >
                    Home
                </Button>
                {currentFolder && (
                    <>
                        <span>/</span>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setCurrentFolder(null)}
                        >
                            Current Folder
                        </Button>
                    </>
                )}
            </div>

            {/* File Grid/List */}
            <div
                className={`${viewMode === 'grid'
                        ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4'
                        : 'space-y-2'
                    }`}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
            >
                {loading ? (
                    <div className="col-span-full text-center py-8">Loading...</div>
                ) : files.length === 0 ? (
                    <div className="col-span-full text-center py-8">
                        <UploadCloud className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-500">No files found</p>
                        <p className="text-sm text-gray-400">Drag and drop files here or click upload</p>
                    </div>
                ) : (
                    files.map((file) => (
                        <Card
                            key={file._id}
                            className={`cursor-pointer transition-all hover:shadow-md ${selectedFiles.includes(file._id) ? 'ring-2 ring-blue-500' : ''
                                }`}
                            onClick={() => {
                                if (selectedFiles.includes(file._id)) {
                                    setSelectedFiles(selectedFiles.filter(id => id !== file._id));
                                } else {
                                    setSelectedFiles([...selectedFiles, file._id]);
                                }
                            }}
                        >
                            <CardContent className="p-4">
                                <div className="flex items-start justify-between">
                                    <div className="flex items-center space-x-3 flex-1">
                                        {getFileIcon(file)}
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-sm truncate">{file.title}</p>
                                            <p className="text-xs text-gray-500">{file.formattedSize}</p>
                                            <p className="text-xs text-gray-400">
                                                {new Date(file.createdAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                    </div>

                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="sm">
                                                <MoreVertical className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent>
                                            <DropdownMenuItem onClick={() => handleDownload(file._id, file.originalName)}>
                                                <Download className="h-4 w-4 mr-2" />
                                                Download
                                            </DropdownMenuItem>
                                            <DropdownMenuItem onClick={() => {
                                                setSelectedFileForAction(file);
                                                setShowShareDialog(true);
                                            }}>
                                                <Share className="h-4 w-4 mr-2" />
                                                Share
                                            </DropdownMenuItem>
                                            <DropdownMenuItem>
                                                <Edit className="h-4 w-4 mr-2" />
                                                Rename
                                            </DropdownMenuItem>
                                            <DropdownMenuItem>
                                                <Tag className="h-4 w-4 mr-2" />
                                                Add Tags
                                            </DropdownMenuItem>
                                            <Separator />
                                            <DropdownMenuItem
                                                className="text-red-600"
                                                onClick={() => {
                                                    setSelectedFiles([file._id]);
                                                    setShowDeleteDialog(true);
                                                }}
                                            >
                                                <Trash2 className="h-4 w-4 mr-2" />
                                                Delete
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>

                                {file.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1 mt-2">
                                        {file.tags.slice(0, 3).map((tag, index) => (
                                            <Badge key={index} variant="secondary" className="text-xs">
                                                {tag}
                                            </Badge>
                                        ))}
                                        {file.tags.length > 3 && (
                                            <Badge variant="secondary" className="text-xs">
                                                +{file.tags.length - 3}
                                            </Badge>
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    ))
                )}
            </div>

            {/* Upload Dialog */}
            <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Upload Files</DialogTitle>
                        <DialogDescription>
                            Select files to upload or drag and drop them here.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                        <UploadCloud className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                        <p className="text-gray-600 mb-2">Drag and drop files here</p>
                        <p className="text-sm text-gray-400 mb-4">or</p>
                        <input
                            type="file"
                            multiple
                            onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
                            className="hidden"
                            id="file-upload"
                        />
                        <label htmlFor="file-upload">
                            <Button asChild>
                                <span>Choose Files</span>
                            </Button>
                        </label>
                    </div>

                    {uploading && (
                        <div className="space-y-2">
                            <Progress value={uploadProgress} />
                            <p className="text-sm text-gray-600">Uploading files...</p>
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Create Folder Dialog */}
            <Dialog open={showCreateFolderDialog} onOpenChange={setShowCreateFolderDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Create New Folder</DialogTitle>
                        <DialogDescription>
                            Create a new folder to organize your files.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div>
                            <label className="text-sm font-medium">Folder Name</label>
                            <Input
                                value={newFolderName}
                                onChange={(e) => setNewFolderName(e.target.value)}
                                placeholder="Enter folder name"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium">Description (Optional)</label>
                            <Input
                                value={newFolderDescription}
                                onChange={(e) => setNewFolderDescription(e.target.value)}
                                placeholder="Enter folder description"
                            />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowCreateFolderDialog(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleCreateFolder} disabled={!newFolderName.trim()}>
                            Create Folder
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Share Dialog */}
            <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Share File</DialogTitle>
                        <DialogDescription>
                            Share this file with others or create a public link.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4">
                        <div>
                            <label className="text-sm font-medium">Email Address</label>
                            <Input
                                type="email"
                                value={shareEmail}
                                onChange={(e) => setShareEmail(e.target.value)}
                                placeholder="Enter email address"
                            />
                        </div>
                        <div>
                            <label className="text-sm font-medium">Permission</label>
                            <select
                                value={sharePermission}
                                onChange={(e) => setSharePermission(e.target.value as any)}
                                className="w-full border rounded px-3 py-2"
                            >
                                <option value="view">View</option>
                                <option value="edit">Edit</option>
                                <option value="admin">Admin</option>
                            </select>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowShareDialog(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleShareFile}>
                            Share
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete Files</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete {selectedFiles.length} file(s)? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleDeleteFiles}>
                            Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default FileManager;
