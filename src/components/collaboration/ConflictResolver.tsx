import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  GitMerge, 
  Check, 
  X, 
  AlertTriangle, 
  User, 
  Clock,
  ArrowRight,
  GitBranch
} from 'lucide-react';

interface Conflict {
  id: string;
  type: 'text-conflict' | 'deletion-conflict' | 'insertion-conflict';
  position: { start: number; end: number };
  localVersion: {
    content: string;
    author: string;
    timestamp: string;
  };
  remoteVersion: {
    content: string;
    author: string;
    timestamp: string;
  };
  resolved?: 'local' | 'remote' | 'merged';
  mergedContent?: string;
}

interface ConflictResolverProps {
  conflicts: Conflict[];
  onResolve: (conflictId: string, resolution: 'local' | 'remote' | 'merged', mergedContent?: string) => void;
  onApplyAll: (resolution: 'local' | 'remote') => void;
}

export const ConflictResolver: React.FC<ConflictResolverProps> = ({
  conflicts,
  onResolve,
  onApplyAll
}) => {
  const [mergedContents, setMergedContents] = useState<Record<string, string>>({});

  const handleMergeChange = (conflictId: string, content: string) => {
    setMergedContents(prev => ({
      ...prev,
      [conflictId]: content
    }));
  };

  const handleResolve = (conflictId: string, resolution: 'local' | 'remote' | 'merged') => {
    const mergedContent = resolution === 'merged' ? mergedContents[conflictId] : undefined;
    onResolve(conflictId, resolution, mergedContent);
  };

  const getConflictIcon = (type: Conflict['type']) => {
    switch (type) {
      case 'text-conflict':
        return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      case 'deletion-conflict':
        return <X className="h-4 w-4 text-red-500" />;
      case 'insertion-conflict':
        return <GitBranch className="h-4 w-4 text-blue-500" />;
      default:
        return <AlertTriangle className="h-4 w-4 text-gray-500" />;
    }
  };

  const getConflictTypeLabel = (type: Conflict['type']) => {
    switch (type) {
      case 'text-conflict':
        return 'Text Conflict';
      case 'deletion-conflict':
        return 'Deletion Conflict';
      case 'insertion-conflict':
        return 'Insertion Conflict';
      default:
        return 'Unknown Conflict';
    }
  };

  if (conflicts.length === 0) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <GitMerge className="h-6 w-6 text-orange-500" />
              <div>
                <h2 className="text-xl font-semibold">Resolve Conflicts</h2>
                <p className="text-sm text-gray-600">
                  {conflicts.length} conflict{conflicts.length !== 1 ? 's' : ''} found
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => onApplyAll('local')}
                className="text-sm"
              >
                Use All Local
              </Button>
              <Button
                variant="outline"
                onClick={() => onApplyAll('remote')}
                className="text-sm"
              >
                Use All Remote
              </Button>
            </div>
          </div>
        </div>

        {/* Conflicts List */}
        <ScrollArea className="flex-1 p-6">
          <div className="space-y-6">
            {conflicts.map((conflict, index) => (
              <Card key={conflict.id} className="border-orange-200">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {getConflictIcon(conflict.type)}
                      <CardTitle className="text-lg">
                        Conflict #{index + 1} - {getConflictTypeLabel(conflict.type)}
                      </CardTitle>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      Position: {conflict.position.start}-{conflict.position.end}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Local Version */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Avatar className="w-6 h-6">
                        <AvatarFallback className="text-xs">
                          {conflict.localVersion.author.split(' ').map(n => n[0]).join('')}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium text-sm">Your Version</span>
                      <Badge variant="secondary" className="text-xs">Local</Badge>
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Clock className="h-3 w-3" />
                        {conflict.localVersion.timestamp}
                      </div>
                    </div>
                    <div className="p-3 bg-green-50 border border-green-200 rounded-md">
                      <pre className="text-sm whitespace-pre-wrap font-mono">
                        {conflict.localVersion.content}
                      </pre>
                    </div>
                  </div>

                  {/* Remote Version */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Avatar className="w-6 h-6">
                        <AvatarFallback className="text-xs">
                          {conflict.remoteVersion.author.split(' ').map(n => n[0]).join('')}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium text-sm">Remote Version</span>
                      <Badge variant="secondary" className="text-xs">Remote</Badge>
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Clock className="h-3 w-3" />
                        {conflict.remoteVersion.timestamp}
                      </div>
                    </div>
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                      <pre className="text-sm whitespace-pre-wrap font-mono">
                        {conflict.remoteVersion.content}
                      </pre>
                    </div>
                  </div>

                  {/* Merge Option */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <GitMerge className="h-4 w-4 text-purple-500" />
                      <span className="font-medium text-sm">Merge Version</span>
                      <Badge variant="secondary" className="text-xs">Custom</Badge>
                    </div>
                    <textarea
                      value={mergedContents[conflict.id] || ''}
                      onChange={(e) => handleMergeChange(conflict.id, e.target.value)}
                      placeholder="Enter merged content..."
                      className="w-full p-3 border border-purple-200 rounded-md bg-purple-50 text-sm font-mono resize-none"
                      rows={4}
                    />
                  </div>

                  {/* Resolution Actions */}
                  <div className="flex items-center justify-between pt-4 border-t">
                    <div className="text-sm text-gray-600">
                      Choose how to resolve this conflict:
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleResolve(conflict.id, 'local')}
                        className="text-green-600 border-green-200 hover:bg-green-50"
                      >
                        <Check className="h-4 w-4 mr-1" />
                        Use Local
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleResolve(conflict.id, 'remote')}
                        className="text-blue-600 border-blue-200 hover:bg-blue-50"
                      >
                        <ArrowRight className="h-4 w-4 mr-1" />
                        Use Remote
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleResolve(conflict.id, 'merged')}
                        disabled={!mergedContents[conflict.id]?.trim()}
                        className="text-purple-600 border-purple-200 hover:bg-purple-50"
                      >
                        <GitMerge className="h-4 w-4 mr-1" />
                        Use Merged
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="p-6 border-t bg-gray-50">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">
              {conflicts.filter(c => c.resolved).length} of {conflicts.length} conflicts resolved
            </div>
            <div className="flex gap-2">
              <Button variant="outline">
                Cancel
              </Button>
              <Button 
                disabled={conflicts.some(c => !c.resolved)}
                className="bg-orange-600 hover:bg-orange-700"
              >
                Apply Resolution
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
