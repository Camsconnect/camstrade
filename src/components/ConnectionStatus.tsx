import React from 'react';
import { cn } from '@/lib/utils';

type ConnectionStatusProps = {
  status: 'live' | 'reconnecting' | 'offline';
};

const ConnectionStatus: React.FC<ConnectionStatusProps> = ({ status }) => {
  const statusConfig = {
    live: { color: 'bg-green-500', text: 'Live' },
    reconnecting: { color: 'bg-amber-500', text: 'Connecting' },
    offline: { color: 'bg-red-500', text: 'Offline' },
  };

  const { color, text } = statusConfig[status];

  return (
    <div className="flex items-center space-x-2">
      <span className={cn('h-2 w-2 rounded-full', color, status !== 'offline' && 'animate-pulse')}></span>
      <span className="text-xs text-muted-foreground">{text}</span>
    </div>
  );
};

export default ConnectionStatus;