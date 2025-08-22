import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  GitBranch, 
  GitMerge, 
  Plus,
  Calendar,
  User,
  FileText,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  Shield,
  Crown
} from 'lucide-react';
import { toast } from 'sonner';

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

interface BranchManagerProps {
  branches: Branch[];
  currentBranch: string;
  onSwitchBranch: (branchName: string) => void;
  onCreateBranch: (name: string, displayName: string, description: string, fromBranch: string) => Promise<boolean>;
  onRequestMerge: (sourceBranch: string, targetBranch: string) => Promise<any>;
  onExecuteMerge: (sourceBranch: string, targetBranch: string, resolution: string) => Promise<any>;
  loading: boolean;
}

export const BranchManager: React.FC<BranchManagerProps> = ({
  branches,
  currentBranch,
  onSwitchBranch,
  onCreateBranch,
  onRequestMerge,
  onExecuteMerge,
  loading
}) => {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showMergeDialog, setShowMergeDialog] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [branchName, setBranchName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [description, setDescription] = useState('');
  const [fromBranch, setFromBranch] = useState('main');
  const [sourceBranch, setSourceBranch] = useState('');
  const [targetBranch, setTargetBranch] = useState('');
  const [mergeResolution, setMergeResolution] = useState('auto');

  const handleCreateBranch = async () => {
    if (!branchName.trim() || !displayName.trim()) {
      toast.error('Branch name and display name are required');
      return;
    }

    const success = await onCreateBranch(
      branchName.trim(),
      displayName.trim(),
      description.trim(),
      fromBranch
    );

    if (success) {
      setBranchName('');
      setDisplayName('');
      setDescription('');
      setFromBranch('main');
      setShowCreateDialog(false);
    }
  };

  const handleRequestMerge = async () => {
    if (!sourceBranch || !targetBranch) {
      toast.error('Please select source and target branches');
      return;
    }

    if (sourceBranch === targetBranch) {
      toast.error('Source and target branches must be different');
      return;
    }

    const result = await onRequestMerge(sourceBranch, targetBranch);
    if (result) {
      setSourceBranch('');
      setTargetBranch('');
      setShowMergeDialog(false);
    }
  };

  const handleExecuteMerge = async () => {
    if (!sourceBranch || !targetBranch) {
      toast.error('Please select source and target branches');
      return;
    }

    const result = await onExecuteMerge(sourceBranch, targetBranch, mergeResolution);
    if (result) {
      setSourceBranch('');
      setTargetBranch('');
      setMergeResolution('auto');
      setShowMergeDialog(false);
    }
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
          <GitBranch className="h-5 w-5 text-blue-600" />
          <h3 className="text-lg font-semibold">Branches</h3>
          <Badge variant="outline">{branches.length} branches</Badge>
        </div>
        
        <div className="flex items-center space-x-2">
          <Dialog open={showMergeDialog} onOpenChange={setShowMergeDialog}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <GitMerge className="h-4 w-4 mr-2" />
                Merge
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Merge Branches</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Source Branch</label>
                  <Select value={sourceBranch} onValueChange={setSourceBranch}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select source branch" />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((branch) => (
                        <SelectItem key={branch.name} value={branch.name}>
                          {branch.displayName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">Target Branch</label>
                  <Select value={targetBranch} onValueChange={setTargetBranch}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select target branch" />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((branch) => (
                        <SelectItem key={branch.name} value={branch.name}>
                          {branch.displayName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">Merge Resolution</label>
                  <Select value={mergeResolution} onValueChange={setMergeResolution}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-merge</SelectItem>
                      <SelectItem value="source">Use source branch</SelectItem>
                      <SelectItem value="target">Use target branch</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setShowMergeDialog(false)}>
                    Cancel
                  </Button>
                  <Button variant="outline" onClick={handleRequestMerge}>
                    Request Merge
                  </Button>
                  <Button onClick={handleExecuteMerge}>
                    Execute Merge
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-2" />
                New Branch
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Branch</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Branch Name *</label>
                  <Input
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="e.g., feature/new-feature"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Display Name *</label>
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., New Feature Branch"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Description</label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief description of this branch"
                    className="mt-1"
                    rows={3}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Create From</label>
                  <Select value={fromBranch} onValueChange={setFromBranch}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((branch) => (
                        <SelectItem key={branch.name} value={branch.name}>
                          {branch.displayName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreateBranch}>
                    Create Branch
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Branch List */}
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {branches.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <GitBranch className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>No branches yet</p>
              <p className="text-sm">Create your first branch to start working on features</p>
            </div>
          ) : (
            branches.map((branch) => (
              <Card 
                key={branch.id} 
                className={`cursor-pointer transition-all hover:shadow-md ${
                  currentBranch === branch.name ? 'ring-2 ring-blue-500 bg-blue-50' : ''
                }`}
                onClick={() => onSwitchBranch(branch.name)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3 flex-1">
                      <div className="flex flex-col items-center space-y-1">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src="" />
                          <AvatarFallback 
                            style={{ backgroundColor: getCursorColor(branch.name) }}
                            className="text-white text-xs"
                          >
                            {branch.name.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        {branch.isDefault && (
                          <Crown className="h-3 w-3 text-yellow-500" />
                        )}
                        {branch.isProtected && (
                          <Shield className="h-3 w-3 text-red-500" />
                        )}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-1">
                          <h4 className="font-medium text-sm">{branch.displayName}</h4>
                          <Badge variant="secondary" className="text-xs">
                            {branch.name}
                          </Badge>
                          {branch.isDefault && (
                            <Badge variant="default" className="text-xs">
                              Default
                            </Badge>
                          )}
                          {branch.isProtected && (
                            <Badge variant="destructive" className="text-xs">
                              Protected
                            </Badge>
                          )}
                          {currentBranch === branch.name && (
                            <Badge variant="outline" className="text-xs">
                              Current
                            </Badge>
                          )}
                        </div>
                        
                        {branch.description && (
                          <p className="text-sm text-gray-600 mb-2">
                            {branch.description}
                          </p>
                        )}
                        
                        <div className="flex items-center space-x-4 text-xs text-gray-500">
                          <div className="flex items-center space-x-1">
                            <FileText className="h-3 w-3" />
                            <span>{branch.stats.commitCount} commits</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Calendar className="h-3 w-3" />
                            <span>{branch.lastCommitAgo}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <User className="h-3 w-3" />
                            <span>{branch.stats.contributors.length} contributors</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-1 ml-4">
                      {currentBranch !== branch.name && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSwitchBranch(branch.name);
                          }}
                          title="Switch to this branch"
                        >
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
};
