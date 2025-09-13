import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ConnectionStatus from './ConnectionStatus';

const TopBar = () => {
  const [status] = React.useState<'live' | 'reconnecting' | 'offline'>('live');

  return (
    <header className="fixed top-0 left-0 right-0 z-10 flex h-16 items-center justify-between border-b bg-background/95 px-4 backdrop-blur-sm">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-bold">Cams-Net</h1>
        <ConnectionStatus status={status} />
      </div>
      <div className="flex items-center gap-2">
        <Select defaultValue="V100">
          <SelectTrigger className="w-[120px] h-9 text-xs sm:text-sm">
            <SelectValue placeholder="Symbol" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="V100">Volatility 100</SelectItem>
            <SelectItem value="V75">Volatility 75</SelectItem>
            <SelectItem value="BOOM1000">Boom 1000</SelectItem>
            <SelectItem value="CRASH1000">Crash 1000</SelectItem>
          </SelectContent>
        </Select>
        <Select defaultValue="1m">
          <SelectTrigger className="w-[80px] h-9 text-xs sm:text-sm">
            <SelectValue placeholder="Time" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1m">1m</SelectItem>
            <SelectItem value="5m">5m</SelectItem>
            <SelectItem value="15m">15m</SelectItem>
            <SelectItem value="1h">1H</SelectItem>
            <SelectItem value="4h">4H</SelectItem>
            <SelectItem value="1d">1D</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </header>
  );
};

export default TopBar;