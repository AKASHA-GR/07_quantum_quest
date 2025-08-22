import React from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useSocket } from '@/contexts/SocketContext';
import { useAuth } from '@/contexts/AuthContext';

interface CursorPresenceProps {
  containerRef: React.RefObject<HTMLElement>;
}

export const CursorPresence: React.FC<CursorPresenceProps> = ({ containerRef }) => {
  const { cursors, activeUsers } = useSocket();
  const { user } = useAuth();

  if (!containerRef.current) return null;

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

  return (
    <>
      {cursors
        .filter(cursor => cursor.userId !== user?.id) // Don't show own cursor
        .map((cursor) => {
          const color = getCursorColor(cursor.userId);
          
          return (
            <div
              key={cursor.userId}
              className="absolute pointer-events-none z-50 transition-all duration-150 ease-out"
              style={{
                left: `${cursor.position.x}px`,
                top: `${cursor.position.y}px`,
                transform: 'translate(-50%, -50%)'
              }}
            >
              {/* Cursor pointer */}
              <div
                className="w-4 h-6 relative"
                style={{ color }}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="w-4 h-6 drop-shadow-sm"
                >
                  <path d="M5.24165 2.32166C5.51865 2.04466 5.95865 2.04466 6.23565 2.32166L13.2357 9.32166C13.5127 9.59866 13.5127 10.0387 13.2357 10.3157L10.2357 13.3157C9.95865 13.5927 9.51865 13.5927 9.24165 13.3157L2.24165 6.31566C1.96465 6.03866 1.96465 5.59866 2.24165 5.32166L5.24165 2.32166Z" />
                </svg>
              </div>

              {/* User info card */}
              <div className="absolute top-6 left-2 bg-white rounded-lg shadow-lg border border-gray-200 px-3 py-2 min-w-max">
                <div className="flex items-center gap-2">
                  <Avatar className="w-6 h-6">
                    <AvatarFallback 
                      className="text-xs font-medium"
                      style={{ backgroundColor: color + '20', color }}
                    >
                      {cursor.user.initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-gray-900">
                      {cursor.user.fullName}
                    </span>
                    <Badge 
                      variant="secondary" 
                      className="text-xs"
                      style={{ backgroundColor: color + '20', color }}
                    >
                      {cursor.user.role}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
    </>
  );
};
