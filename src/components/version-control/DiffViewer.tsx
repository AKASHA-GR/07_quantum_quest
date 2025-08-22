import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  GitMerge, 
  Plus,
  Minus,
  FileText,
  ArrowRight,
  AlertCircle,
  CheckCircle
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

interface DiffViewerProps {
  selectedCommits: string[];
  commits: Commit[];
  documentId: string;
}

interface DiffResult {
  version1: {
    commitHash: string;
    shortHash: string;
    title: string;
    author: string;
    createdAt: string;
  };
  version2: {
    commitHash: string;
    shortHash: string;
    title: string;
    author: string;
    createdAt: string;
  };
  diff: Array<{
    type: 'insert' | 'delete' | 'replace';
    lineNumber: number;
    oldText: string;
    newText: string;
  }>;
  summary: {
    additions: number;
    deletions: number;
    modifications: number;
  };
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  selectedCommits,
  commits,
  documentId
}) => {
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [commit1, setCommit1] = useState('');
  const [commit2, setCommit2] = useState('');

  const API_BASE = import.meta.env.VITE_API_BASE_URL;

  const compareVersions = async (commit1Hash: string, commit2Hash: string) => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE}/version-control/versions/compare?commit1=${commit1Hash}&commit2=${commit2Hash}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setDiffResult(data.data);
      } else {
        throw new Error('Failed to compare versions');
      }
    } catch (error) {
      console.error('Compare versions error:', error);
      toast.error('Failed to compare versions');
    } finally {
      setLoading(false);
    }
  };

  const handleCompare = () => {
    if (!commit1 || !commit2) {
      toast.error('Please select both commits to compare');
      return;
    }

    if (commit1 === commit2) {
      toast.error('Please select different commits to compare');
      return;
    }

    compareVersions(commit1, commit2);
  };

  const getCursorColor = (name: string) => {
    const colors = [
      '#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6',
      '#06B6D4', '#84CC16', '#F97316', '#EC4899', '#6366F1'
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const renderDiffLine = (diffItem: any, index: number) => {
    const { type, lineNumber, oldText, newText } = diffItem;
    
    return (
      <div key={index} className="flex items-start space-x-2 font-mono text-sm">
        <div className="w-16 text-right text-gray-500 text-xs pt-1">
          {lineNumber}
        </div>
        <div className="flex-1">
          {type === 'insert' && (
            <div className="bg-green-50 border-l-4 border-green-500 p-2">
              <div className="flex items-center space-x-2">
                <Plus className="h-3 w-3 text-green-600" />
                <span className="text-green-800">+ {newText}</span>
              </div>
            </div>
          )}
          {type === 'delete' && (
            <div className="bg-red-50 border-l-4 border-red-500 p-2">
              <div className="flex items-center space-x-2">
                <Minus className="h-3 w-3 text-red-600" />
                <span className="text-red-800 line-through">- {oldText}</span>
              </div>
            </div>
          )}
          {type === 'replace' && (
            <div className="space-y-1">
              <div className="bg-red-50 border-l-4 border-red-500 p-2">
                <div className="flex items-center space-x-2">
                  <Minus className="h-3 w-3 text-red-600" />
                  <span className="text-red-800 line-through">- {oldText}</span>
                </div>
              </div>
              <div className="bg-green-50 border-l-4 border-green-500 p-2">
                <div className="flex items-center space-x-2">
                  <Plus className="h-3 w-3 text-green-600" />
                  <span className="text-green-800">+ {newText}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center space-x-2">
          <GitMerge className="h-5 w-5 text-blue-600" />
          <h3 className="text-lg font-semibold">Compare Versions</h3>
        </div>
      </div>

      {/* Compare Controls */}
      <div className="p-4 border-b bg-gray-50">
        <div className="flex items-center space-x-4">
          <div className="flex-1">
            <label className="text-sm font-medium mb-1 block">Version 1 (Older)</label>
            <Select value={commit1} onValueChange={setCommit1}>
              <SelectTrigger>
                <SelectValue placeholder="Select first commit" />
              </SelectTrigger>
              <SelectContent>
                {commits.map((commit) => (
                  <SelectItem key={commit.commitHash} value={commit.commitHash}>
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs">{commit.shortHash}</span>
                      <span className="truncate">{commit.title}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <ArrowRight className="h-5 w-5 text-gray-400" />
          
          <div className="flex-1">
            <label className="text-sm font-medium mb-1 block">Version 2 (Newer)</label>
            <Select value={commit2} onValueChange={setCommit2}>
              <SelectTrigger>
                <SelectValue placeholder="Select second commit" />
              </SelectTrigger>
              <SelectContent>
                {commits.map((commit) => (
                  <SelectItem key={commit.commitHash} value={commit.commitHash}>
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs">{commit.shortHash}</span>
                      <span className="truncate">{commit.title}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <Button onClick={handleCompare} disabled={loading || !commit1 || !commit2}>
            Compare
          </Button>
        </div>
      </div>

      {/* Diff Results */}
      <div className="flex-1">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        ) : diffResult ? (
          <div className="h-full flex flex-col">
            {/* Summary */}
            <div className="p-4 border-b bg-gray-50">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="flex items-center space-x-2">
                    <Plus className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-medium">{diffResult.summary.additions} additions</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Minus className="h-4 w-4 text-red-600" />
                    <span className="text-sm font-medium">{diffResult.summary.deletions} deletions</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <FileText className="h-4 w-4 text-blue-600" />
                    <span className="text-sm font-medium">{diffResult.summary.modifications} modifications</span>
                  </div>
                </div>
                
                <div className="flex items-center space-x-4 text-sm text-gray-600">
                  <div>
                    <span className="font-medium">From:</span> {diffResult.version1.shortHash}
                  </div>
                  <ArrowRight className="h-4 w-4" />
                  <div>
                    <span className="font-medium">To:</span> {diffResult.version2.shortHash}
                  </div>
                </div>
              </div>
            </div>

            {/* Version Info */}
            <div className="p-4 border-b">
              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Version 1</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-1 text-sm">
                      <div><span className="font-medium">Commit:</span> {diffResult.version1.shortHash}</div>
                      <div><span className="font-medium">Title:</span> {diffResult.version1.title}</div>
                      <div><span className="font-medium">Author:</span> {diffResult.version1.author}</div>
                      <div><span className="font-medium">Date:</span> {new Date(diffResult.version1.createdAt).toLocaleDateString()}</div>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Version 2</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-1 text-sm">
                      <div><span className="font-medium">Commit:</span> {diffResult.version2.shortHash}</div>
                      <div><span className="font-medium">Title:</span> {diffResult.version2.title}</div>
                      <div><span className="font-medium">Author:</span> {diffResult.version2.author}</div>
                      <div><span className="font-medium">Date:</span> {new Date(diffResult.version2.createdAt).toLocaleDateString()}</div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Diff Content */}
            <ScrollArea className="flex-1">
              <div className="p-4">
                {diffResult.diff.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <CheckCircle className="h-12 w-12 mx-auto mb-4 text-green-300" />
                    <p>No differences found between these versions</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {diffResult.diff.map((diffItem, index) => renderDiffLine(diffItem, index))}
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <GitMerge className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <p>Select two commits to compare their differences</p>
            <p className="text-sm">Choose commits from the dropdowns above</p>
          </div>
        )}
      </div>
    </div>
  );
};
