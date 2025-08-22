import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  GitBranch, 
  GitCommit, 
  GitMerge, 
  History, 
  Tag, 
  RotateCcw,
  Plus,
  ArrowUpDown,
  Calendar,
  User,
  FileText,
  TrendingUp
} from 'lucide-react';
import { toast } from 'sonner';
import { CommitHistory } from './CommitHistory';
import { BranchManager } from './BranchManager';
import { DiffViewer } from './DiffViewer';
import { VersionStats } from './VersionStats';

interface VersionControlPanelProps {
  documentId: string;
  currentContent: string;
  onContentChange: (content: string) => void;
  onCommit: (title: string, message: string) => void;
}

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

interface Branch {
  id: string;
  name: string;
  displayName: string;
  description: string;
  isDefault: boolean;
  isProtected: boolean;
  headCommit: string;
  status: string;
  stats: {
    commitCount: number;
    lastCommitAt: string;
    contributors: any[];
  };
  lastCommitAgo: string;
}

export const VersionControlPanel: React.FC<VersionControlPanelProps> = ({
  documentId,
  currentContent,
  onContentChange,
  onCommit
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('history');
  const [commits, setCommits] = useState<Commit[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [currentBranch, setCurrentBranch] = useState('main');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [selectedCommits, setSelectedCommits] = useState<string[]>([]);

  const API_BASE = import.meta.env.VITE_API_BASE_URL;

  // Load commit history
  const loadCommitHistory = async (branchName = 'main') => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE}/version-control/documents/${documentId}/commits?branchName=${branchName}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setCommits(data.data);
      } else {
        throw new Error('Failed to load commit history');
      }
    } catch (error) {
      console.error('Load commit history error:', error);
      toast.error('Failed to load commit history');
    } finally {
      setLoading(false);
    }
  };

  // Load branches
  const loadBranches = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/version-control/documents/${documentId}/branches`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setBranches(data.data);
      } else {
        throw new Error('Failed to load branches');
      }
    } catch (error) {
      console.error('Load branches error:', error);
      toast.error('Failed to load branches');
    }
  };

  // Load version statistics
  const loadStats = async () => {
    try {
      const response = await fetch(
        `${API_BASE}/version-control/documents/${documentId}/version-stats?branchName=${currentBranch}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setStats(data.data);
      }
    } catch (error) {
      console.error('Load stats error:', error);
    }
  };

  // Switch branch
  const switchBranch = async (branchName: string) => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE}/version-control/documents/${documentId}/branches/${branchName}/switch`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.ok) {
        const data = await response.json();
        setCurrentBranch(branchName);
        onContentChange(data.data.version.content);
        await loadCommitHistory(branchName);
        toast.success(`Switched to branch '${branchName}'`);
      } else {
        throw new Error('Failed to switch branch');
      }
    } catch (error) {
      console.error('Switch branch error:', error);
      toast.error('Failed to switch branch');
    } finally {
      setLoading(false);
    }
  };

  // Create new branch
  const createBranch = async (name: string, displayName: string, description: string, fromBranch: string) => {
    try {
      const response = await fetch(
        `${API_BASE}/version-control/documents/${documentId}/branches`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name,
            displayName,
            description,
            fromBranch
          })
        }
      );

      if (response.ok) {
        await loadBranches();
        toast.success(`Branch '${name}' created successfully`);
        return true;
      } else {
        throw new Error('Failed to create branch');
      }
    } catch (error) {
      console.error('Create branch error:', error);
      toast.error('Failed to create branch');
      return false;
    }
  };

  // Request merge
  const requestMerge = async (sourceBranch: string, targetBranch: string) => {
    try {
      const response = await fetch(
        `${API_BASE}/version-control/documents/${documentId}/merges`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            sourceBranch,
            targetBranch
          })
        }
      );

      if (response.ok) {
        const data = await response.json();
        if (data.data.conflicts && data.data.conflicts.length > 0) {
          toast.warning(`Merge request created with ${data.data.conflicts.length} conflicts`);
        } else {
          toast.success('Merge request created successfully');
        }
        return data.data;
      } else {
        throw new Error('Failed to create merge request');
      }
    } catch (error) {
      console.error('Request merge error:', error);
      toast.error('Failed to create merge request');
      return null;
    }
  };

  // Execute merge
  const executeMerge = async (sourceBranch: string, targetBranch: string, resolution: string = 'auto') => {
    try {
      const response = await fetch(
        `${API_BASE}/version-control/documents/${documentId}/merges/execute`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            sourceBranch,
            targetBranch,
            resolution
          })
        }
      );

      if (response.ok) {
        const data = await response.json();
        await loadCommitHistory(targetBranch);
        await loadBranches();
        toast.success('Merge completed successfully');
        return data.data;
      } else {
        throw new Error('Failed to execute merge');
      }
    } catch (error) {
      console.error('Execute merge error:', error);
      toast.error('Failed to execute merge');
      return null;
    }
  };

  // Rollback to version
  const rollbackToVersion = async (commitHash: string) => {
    try {
      const response = await fetch(
        `${API_BASE}/version-control/documents/${documentId}/rollback`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            commitHash,
            branchName: currentBranch
          })
        }
      );

      if (response.ok) {
        const data = await response.json();
        onContentChange(data.data.content);
        await loadCommitHistory(currentBranch);
        toast.success('Rollback completed successfully');
      } else {
        throw new Error('Failed to rollback');
      }
    } catch (error) {
      console.error('Rollback error:', error);
      toast.error('Failed to rollback');
    }
  };

  // Add tag to commit
  const addTagToCommit = async (commitHash: string, tagName: string, color: string) => {
    try {
      const response = await fetch(
        `${API_BASE}/version-control/versions/${commitHash}/tags`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: tagName,
            color
          })
        }
      );

      if (response.ok) {
        await loadCommitHistory(currentBranch);
        toast.success(`Tag '${tagName}' added successfully`);
      } else {
        throw new Error('Failed to add tag');
      }
    } catch (error) {
      console.error('Add tag error:', error);
      toast.error('Failed to add tag');
    }
  };

  // Load data on mount
  useEffect(() => {
    loadCommitHistory(currentBranch);
    loadBranches();
    loadStats();
  }, [documentId, currentBranch]);

  return (
    <div className="w-full h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center space-x-3">
          <GitBranch className="h-5 w-5 text-blue-600" />
          <div>
            <h2 className="text-lg font-semibold">Version Control</h2>
            <p className="text-sm text-gray-500">
              Current branch: <Badge variant="outline">{currentBranch}</Badge>
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadCommitHistory(currentBranch)}
            disabled={loading}
          >
            <ArrowUpDown className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="history" className="flex items-center space-x-2">
            <History className="h-4 w-4" />
            <span>History</span>
          </TabsTrigger>
          <TabsTrigger value="branches" className="flex items-center space-x-2">
            <GitBranch className="h-4 w-4" />
            <span>Branches</span>
          </TabsTrigger>
          <TabsTrigger value="compare" className="flex items-center space-x-2">
            <GitMerge className="h-4 w-4" />
            <span>Compare</span>
          </TabsTrigger>
          <TabsTrigger value="stats" className="flex items-center space-x-2">
            <TrendingUp className="h-4 w-4" />
            <span>Stats</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="history" className="flex-1">
          <CommitHistory
            commits={commits}
            loading={loading}
            currentBranch={currentBranch}
            onCommit={onCommit}
            onRollback={rollbackToVersion}
            onAddTag={addTagToCommit}
            selectedCommits={selectedCommits}
            onSelectCommit={(commitHash) => {
              setSelectedCommits(prev => 
                prev.includes(commitHash) 
                  ? prev.filter(hash => hash !== commitHash)
                  : [...prev, commitHash]
              );
            }}
          />
        </TabsContent>

        <TabsContent value="branches" className="flex-1">
          <BranchManager
            branches={branches}
            currentBranch={currentBranch}
            onSwitchBranch={switchBranch}
            onCreateBranch={createBranch}
            onRequestMerge={requestMerge}
            onExecuteMerge={executeMerge}
            loading={loading}
          />
        </TabsContent>

        <TabsContent value="compare" className="flex-1">
          <DiffViewer
            selectedCommits={selectedCommits}
            commits={commits}
            documentId={documentId}
          />
        </TabsContent>

        <TabsContent value="stats" className="flex-1">
          <VersionStats
            stats={stats}
            loading={loading}
            currentBranch={currentBranch}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};
