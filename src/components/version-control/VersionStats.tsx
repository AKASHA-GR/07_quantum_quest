import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  TrendingUp,
  Users,
  FileText,
  Calendar,
  GitCommit,
  GitBranch,
  Activity,
  BarChart3
} from 'lucide-react';

interface VersionStatsProps {
  stats: any;
  loading: boolean;
  currentBranch: string;
}

export const VersionStats: React.FC<VersionStatsProps> = ({
  stats,
  loading,
  currentBranch
}) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="text-center py-8 text-gray-500">
        <BarChart3 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
        <p>No statistics available</p>
        <p className="text-sm">Start making commits to see analytics</p>
      </div>
    );
  }

  const {
    totalCommits,
    totalBranches,
    contributors,
    commitFrequency,
    averageCommitSize,
    totalChanges,
    uniqueContributors,
    mostActiveDay
  } = stats;

  const topContributors = Object.entries(contributors)
    .sort(([,a], [,b]) => (b as number) - (a as number))
    .slice(0, 5);

  const recentCommitDates = Object.entries(commitFrequency)
    .sort(([a], [b]) => new Date(b).getTime() - new Date(a).getTime())
    .slice(0, 7);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center space-x-2">
          <TrendingUp className="h-5 w-5 text-blue-600" />
          <h3 className="text-lg font-semibold">Version Statistics</h3>
          <Badge variant="outline">{currentBranch}</Badge>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="p-4 space-y-6">
        {/* Overview Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <GitCommit className="h-5 w-5 text-blue-600" />
                <div>
                  <p className="text-2xl font-bold">{totalCommits}</p>
                  <p className="text-xs text-gray-500">Total Commits</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <GitBranch className="h-5 w-5 text-green-600" />
                <div>
                  <p className="text-2xl font-bold">{totalBranches}</p>
                  <p className="text-xs text-gray-500">Branches</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <Users className="h-5 w-5 text-purple-600" />
                <div>
                  <p className="text-2xl font-bold">{uniqueContributors}</p>
                  <p className="text-xs text-gray-500">Contributors</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center space-x-2">
                <FileText className="h-5 w-5 text-orange-600" />
                <div>
                  <p className="text-2xl font-bold">{totalChanges}</p>
                  <p className="text-xs text-gray-500">Total Changes</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Top Contributors */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center space-x-2">
                <Users className="h-5 w-5" />
                <span>Top Contributors</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {topContributors.length === 0 ? (
                <p className="text-gray-500 text-sm">No contributors yet</p>
              ) : (
                <div className="space-y-3">
                  {topContributors.map(([name, commits], index) => (
                    <div key={name} className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-xs font-medium text-blue-600">
                          {index + 1}
                        </div>
                        <span className="font-medium">{name}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Progress 
                          value={(commits as number) / (topContributors[0][1] as number) * 100} 
                          className="w-20 h-2"
                        />
                        <span className="text-sm text-gray-500">{commits} commits</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center space-x-2">
                <Activity className="h-5 w-5" />
                <span>Recent Activity</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentCommitDates.length === 0 ? (
                <p className="text-gray-500 text-sm">No recent activity</p>
              ) : (
                <div className="space-y-3">
                  {recentCommitDates.map(([date, count]) => (
                    <div key={date} className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Calendar className="h-4 w-4 text-gray-400" />
                        <span className="text-sm">{new Date(date).toLocaleDateString()}</span>
                      </div>
                      <Badge variant="secondary">{count} commits</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Additional Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Commit Size Analysis */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Commit Size Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Average Commit Size</span>
                  <span className="font-medium">{averageCommitSize} bytes</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Total File Size</span>
                  <span className="font-medium">{totalCommits * averageCommitSize} bytes</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Change Rate</span>
                  <span className="font-medium">
                    {totalCommits > 0 ? (totalChanges / totalCommits).toFixed(1) : 0} changes/commit
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Most Active Day */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Most Active Day</CardTitle>
            </CardHeader>
            <CardContent>
              {mostActiveDay ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Date</span>
                    <span className="font-medium">{mostActiveDay.date}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Commits</span>
                    <span className="font-medium">{mostActiveDay.commits}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">Percentage</span>
                    <span className="font-medium">
                      {((mostActiveDay.commits / totalCommits) * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-gray-500 text-sm">No activity data available</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Commit Frequency Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Commit Frequency (Last 7 Days)</CardTitle>
          </CardHeader>
          <CardContent>
            {recentCommitDates.length === 0 ? (
              <p className="text-gray-500 text-sm">No commit data available</p>
            ) : (
              <div className="space-y-2">
                {recentCommitDates.map(([date, count]) => {
                  const maxCount = Math.max(...recentCommitDates.map(([, c]) => c as number));
                  const percentage = maxCount > 0 ? ((count as number) / maxCount) * 100 : 0;
                  
                  return (
                    <div key={date} className="flex items-center space-x-3">
                      <div className="w-20 text-xs text-gray-500">
                        {new Date(date).toLocaleDateString('en-US', { weekday: 'short' })}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-gray-600">{count} commits</span>
                          <span className="text-xs text-gray-500">{percentage.toFixed(0)}%</span>
                        </div>
                        <Progress value={percentage} className="h-2" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
