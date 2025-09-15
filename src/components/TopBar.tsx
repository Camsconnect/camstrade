import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ConnectionStatus from './ConnectionStatus';
import { useDerivAPI, timeframes } from '@/contexts/DerivAPIProvider';

const TopBar = () => {
  const {
    connectionStatus,
    symbols,
    selectedSymbol,
    setSelectedSymbol,
    selectedTF,
    setSelectedTF,
  } = useDerivAPI();

  return (
    <header className="fixed top-0 left-0 right-0 z-10 flex h-16 items-center justify-between border-b bg-background/95 px-4 backdrop-blur-sm">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-bold">Cams-Net</h1>
        <ConnectionStatus status={connectionStatus} />
      </div>
      <div className="flex items-center gap-2">
        <Select value={selectedSymbol} onValueChange={setSelectedSymbol} disabled={symbols.length === 0}>
          <SelectTrigger className="w-[120px] h-9 text-xs sm:text-sm">
            <SelectValue placeholder="Symbol" />
          </SelectTrigger>
          <SelectContent>
            {symbols.map((s) => (
              <SelectItem key={s.symbol} value={s.symbol}>{s.display_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={selectedTF} onValueChange={setSelectedTF}>
          <SelectTrigger className="w-[80px] h-9 text-xs sm:text-sm">
            <SelectValue placeholder="Time" />
          </SelectTrigger>
          <SelectContent>
            {timeframes.map((tf) => (
              <SelectItem key={tf} value={tf}>{tf}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </header>
  );
};

export default TopBar;