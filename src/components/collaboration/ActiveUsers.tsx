import React from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useSocket } from '@/contexts/SocketContext';
import { useAuth } from '@/contexts/AuthContext';
import { Users, Wifi, WifiOff } from 'lucide-react';

export const ActiveUsers: React.FC = () => {
    const { activeUsers, isConnected } = useSocket();
    const { user } = useAuth();

    const getCursorColor = (userId: string) => {
        const colors = [
            '#3B82F6', // blue
            '#10B981', // green
            '#F59E0B', // yellow
            '#EF4444', // red
            '#8B5CF6', // purple
            '#06B6D4', // cyan
            '#F97316', // orange
            '#EC4899', // pink
        ];

        const index = activeUsers.findIndex(u => u.id === userId);
        return colors[index % colors.length];
    };

    if (!isConnected) {
        return (
            <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-lg border">
                <WifiOff className="h-4 w-4 text-gray-400" />
                <span className="text-sm text-gray-500">Disconnected</span>
            </div>
        );
    }

    return (
        <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
                <Users className="h-4 w-4 text-gray-500" />
                <span className="text-sm text-gray-600 font-medium">
                    {activeUsers.length} active
                </span>
            </div>

            <div className="flex items-center gap-1">
                <Wifi className="h-4 w-4 text-green-500" />
                <span className="text-xs text-green-600">Live</span>
            </div>

            <div className="flex -space-x-2">
                <TooltipProvider>
                    {activeUsers.map((activeUser, index) => {
                        const color = getCursorColor(activeUser.id);
                        const isCurrentUser = activeUser.id === user?.id;

                        return (
                            <Tooltip key={activeUser.id}>
                                <TooltipTrigger asChild>
                                    <div className="relative">
                                        <Avatar className="w-8 h-8 border-2 border-white shadow-sm">
                                            <AvatarFallback
                                                className="text-xs font-medium"
                                                style={{
                                                    backgroundColor: color + '20',
                                                    color,
                                                    border: isCurrentUser ? `2px solid ${color}` : 'none'
                                                }}
                                            >
                                                {activeUser.initials}
                                            </AvatarFallback>
                                        </Avatar>
                                        {isCurrentUser && (
                                            <div
                                                className="absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-white"
                                                style={{ backgroundColor: color }}
                                            />
                                        )}
                                    </div>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <div className="flex flex-col gap-1">
                                        <span className="font-medium">{activeUser.fullName}</span>
                                        <Badge
                                            variant="secondary"
                                            className="text-xs w-fit"
                                            style={{ backgroundColor: color + '20', color }}
                                        >
                                            {activeUser.role}
                                        </Badge>
                                        {isCurrentUser && (
                                            <span className="text-xs text-gray-500">You</span>
                                        )}
                                    </div>
                                </TooltipContent>
                            </Tooltip>
                        );
                    })}
                </TooltipProvider>
            </div>
        </div>
    );
};
