import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import { showLoading, showSuccess, showError, dismissToast } from '@/utils/toast';
import { useDerivWS } from './DerivWSProvider';

const tfToGran: { [key: string]: number } = {
  "1m": 60, "3m": 180, "5m": 300, "15m": 900, "30m": 1800,
  "1h": 3600, "2h": 7200, "4h": 14400, "8h": 28800, "1D": 86400
};
export const timeframes = Object.keys(tfToGran);

export type ConnectionStatusType = 'live' | 'reconnecting' | 'offline';

type Symbol = { symbol: string; display_name: string; pip: number };
type Candle = { time: number; open: number; high: number; low: number; close: number };

interface DerivAPIContextType {
  connectionStatus: ConnectionStatusType;
  wsLastError: string | null; // Note: This will be less detailed now
  symbols: Symbol[];
  candles: Candle[];
  selectedSymbol: string;
  setSelectedSymbol: (symbol: string) => void;
  selectedTF: string;
  setSelectedTF: (tf: string) => void;
  testConnection: () => void;
  isLoading: boolean;
  sendMessage: (data: any) => Promise<any>;
  subscriptions: Map<string, (res: any) => void>;
}

const DerivAPIContext = createContext<DerivAPIContextType | undefined>(undefined);

export const DerivAPIProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { send, ready, lastMessage } = useDerivWS();

  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatusType>('offline');
  const [wsLastError, setWsLastError] = useState<string | null>(null);
  const [symbols, setSymbols] = useState<Symbol[]>([]);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [selectedSymbol, setSelectedSymbolState] = useState('R_25');
  const [selectedTF, setSelectedTFState] = useState('1m');
  const [liveSubId, setLiveSubId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [symbolsCache, setSymbolsCache] = useState<{ data: Symbol[], timestamp: number } | null>(null);

  const reqIdCounter = useRef(1);
  const pendingRequests = useRef(new Map());
  const subscriptions = useRef(new Map<string, (res: any) => void>());

  useEffect(() => {
    setConnectionStatus(ready ? 'live' : 'reconnecting');
  }, [ready]);

  useEffect(() => {
    if (!lastMessage) return;

    const { req_id, error, subscription } = lastMessage;

    if (error) {
      setWsLastError(`${error.code}: ${error.message}`);
    }

    if (subscription) {
      subscriptions.current.get(subscription.id)?.(lastMessage);
      return;
    }

    const request = pendingRequests.current.get(req_id);
    if (request) {
      if (error) request.reject(error);
      else request.resolve(lastMessage);
      pendingRequests.current.delete(req_id);
    }
  }, [lastMessage]);

  const sendMessage = useCallback(async (data: any) => {
    if (!ready) {
      throw new Error("WebSocket is not connected.");
    }
    const req_id = reqIdCounter.current++;
    const promise = new Promise((resolve, reject) => {
      pendingRequests.current.set(req_id, { resolve, reject });
    });
    const message = { ...data, req_id };
    send(message);
    return promise;
  }, [ready, send]);

  const listSymbols = useCallback(async () => {
    const now = Date.now();
    if (symbolsCache && (now - symbolsCache.timestamp < 10 * 60 * 1000)) {
      setSymbols(symbolsCache.data);
      return symbolsCache.data;
    }
    try {
      const response: any = await sendMessage({ active_symbols: "brief" });
      const symbolsData: Symbol[] = response.active_symbols
        .filter((s: any) => s.market === 'synthetic_index')
        .map((s: any): Symbol => ({
            symbol: s.symbol,
            display_name: s.display_name,
            pip: s.pip ?? 2,
        }))
        .sort((a: any, b: any) => a.display_name.localeCompare(b.display_name));
      
      setSymbols(symbolsData);
      setSymbolsCache({ data: symbolsData, timestamp: now });
      return symbolsData;
    } catch (e: any) {
      showError(e.code && e.message ? `${e.code}: ${e.message}` : "Could not fetch symbols.");
      throw e;
    }
  }, [sendMessage, symbolsCache]);

  const unsubscribe = useCallback(async (subId: string) => {
    if (ready) {
      await sendMessage({ forget: subId });
      subscriptions.current.delete(subId);
    }
  }, [ready, sendMessage]);

  const loadData = useCallback(async (symbol: string, tf: string) => {
    setIsLoading(true);
    const toastId = showLoading(`Loading ${symbol} data...`);
    
    try {
      if (liveSubId) {
        await unsubscribe(liveSubId);
        setLiveSubId(null);
      }

      const gran = tfToGran[tf];

      const response: any = await sendMessage({
        ticks_history: symbol,
        style: "candles",
        granularity: gran,
        subscribe: 1,
      });

      if (response.candles && Array.isArray(response.candles)) {
        const history = response.candles.map(({ epoch, open, high, low, close }: any) => ({
          time: epoch * 1000, open: +open, high: +high, low: +low, close: +close
        }));
        setCandles(history);
      } else {
        setCandles([]);
      }

      const newSubId = response.subscription.id;
      setLiveSubId(newSubId);

      subscriptions.current.set(newSubId, (res: any) => {
        let candleData: Candle | null = null;
        if (res.ohlc) {
          const candle = res.ohlc;
          candleData = {
            time: candle.open_time * 1000, open: +candle.open, high: +candle.high, low: +candle.low, close: +candle.close
          };
        }

        if (candleData) {
          setCandles(prev => {
            if (prev.length === 0) return [candleData];
            const last = prev[prev.length - 1];
            if (last && last.time === candleData.time) {
              const newCandles = [...prev];
              newCandles[prev.length - 1] = candleData;
              return newCandles;
            }
            return [...prev, candleData];
          });
        }
      });

      showSuccess(`Streaming ${symbol} • ${tf}`);
    } catch (e: any) {
      showError(e.message || "Failed to load data.");
    } finally {
      dismissToast(toastId);
      setIsLoading(false);
    }
  }, [liveSubId, sendMessage, unsubscribe]);

  useEffect(() => {
    if (ready) {
      listSymbols()
        .then(() => loadData(selectedSymbol, selectedTF))
        .catch(err => console.error("Initial data load failed:", err.message));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]); // Now this effect depends on the connection being ready

  const setSelectedSymbol = (symbol: string) => {
    setSelectedSymbolState(symbol);
    if (ready) loadData(symbol, selectedTF);
  };

  const setSelectedTF = (tf: string) => {
    setSelectedTFState(tf);
    if (ready) loadData(selectedSymbol, tf);
  };

  const testConnection = async () => {
    const toastId = showLoading("Testing connection...");
    try {
      if (!ready) throw new Error("Not connected.");
      const syms: any = await listSymbols();
      showSuccess(`Connected: ${syms.length} symbols found.`);
    } catch (e: any) {
      showError(e.message || "Connection test failed.");
    } finally {
      dismissToast(toastId);
    }
  };

  return (
    <DerivAPIContext.Provider value={{
      connectionStatus, wsLastError, symbols, candles, selectedSymbol, setSelectedSymbol,
      selectedTF, setSelectedTF, testConnection, isLoading, sendMessage,
      subscriptions: subscriptions.current,
    }}>
      {children}
    </DerivAPIContext.Provider>
  );
};

export const useDerivAPI = () => {
  const context = useContext(DerivAPIContext);
  if (context === undefined) {
    throw new Error('useDerivAPI must be used within a DerivAPIProvider');
  }
  return context;
};