import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import { showLoading, showSuccess, showError, dismissToast } from '@/utils/toast';

const WS_URL = "wss://ws.derivws.com/websockets/v3?app_id=100958";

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
  wsLastError: string | null;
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
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatusType>('offline');
  const [wsLastError, setWsLastError] = useState<string | null>(null);
  const [symbols, setSymbols] = useState<Symbol[]>([]);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [selectedSymbol, setSelectedSymbolState] = useState('R_25');
  const [selectedTF, setSelectedTFState] = useState('1m');
  const [liveSubId, setLiveSubId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [symbolsCache, setSymbolsCache] = useState<{ data: Symbol[], timestamp: number } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const connectionPromiseRef = useRef<Promise<void> | null>(null);
  const reqIdCounter = useRef(1);
  const pendingRequests = useRef(new Map());
  const subscriptions = useRef(new Map<string, (res: any) => void>());

  const connectWS = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (connectionPromiseRef.current) {
      return connectionPromiseRef.current;
    }

    connectionPromiseRef.current = new Promise((resolve, reject) => {
      setConnectionStatus('reconnecting');
      setWsLastError(null);
      const newWs = new WebSocket(WS_URL);

      const timeout = setTimeout(() => {
        newWs.close();
        const errorMsg = "Connection timed out.";
        setWsLastError(errorMsg);
        reject(new Error(errorMsg));
      }, 5000);

      newWs.onopen = () => {
        clearTimeout(timeout);
        wsRef.current = newWs;
        setConnectionStatus('live');
        setWsLastError(null);
        connectionPromiseRef.current = null;
        resolve();
      };

      newWs.onmessage = (event) => {
        const response = JSON.parse(event.data);
        const { req_id, error, subscription } = response;

        if (subscription) {
          const callback = subscriptions.current.get(subscription.id);
          if (callback) callback(response);
          return;
        }

        const request = pendingRequests.current.get(req_id);
        if (request) {
          if (error) {
            request.reject(error);
          } else {
            request.resolve(response);
          }
          pendingRequests.current.delete(req_id);
        }
      };

      newWs.onclose = (event) => {
        clearTimeout(timeout);
        wsRef.current = null;
        setConnectionStatus('offline');
        if (event.code !== 1000 && event.reason) {
            const errorMsg = `Connection closed: ${event.code} - ${event.reason || 'No reason given'}`;
            setWsLastError(errorMsg);
        }
        connectionPromiseRef.current = null;
      };

      newWs.onerror = () => {
        clearTimeout(timeout);
        const errorMsg = "WebSocket connection error. Check browser console for details.";
        setWsLastError(errorMsg);
        reject(new Error(errorMsg));
      };
    });

    return connectionPromiseRef.current;
  }, []);

  const sendMessage = useCallback(async (data: any) => {
    await connectWS();
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      throw new Error("WebSocket is not connected.");
    }
    const req_id = reqIdCounter.current++;
    const promise = new Promise((resolve, reject) => {
      pendingRequests.current.set(req_id, { resolve, reject });
    });
    wsRef.current.send(JSON.stringify({ ...data, req_id }));
    return promise;
  }, [connectWS]);

  const listSymbols = useCallback(async () => {
    const now = Date.now();
    if (symbolsCache && (now - symbolsCache.timestamp < 10 * 60 * 1000)) {
      setSymbols(symbolsCache.data);
      return symbolsCache.data;
    }
    try {
      const response: any = await sendMessage({ active_symbols: "brief" });

      if (!response.active_symbols || !Array.isArray(response.active_symbols)) {
        throw {
          code: "BadMapping",
          message: "Expected active_symbols array in response",
          raw: response,
        };
      }

      const symbolsData: Symbol[] = response.active_symbols
        .map((s: any) => ({
            symbol: s.symbol,
            display_name: s.display_name,
            pip: s.pip ?? 2,
            market: s.market,
            submarket: s.submarket,
        }))
        .filter((s: any) => s.market === 'synthetic_index')
        .sort((a: any, b: any) => a.display_name.localeCompare(b.display_name))
        .map((s: any): Symbol => ({
            symbol: s.symbol,
            display_name: s.display_name,
            pip: s.pip,
        }));
      
      setSymbols(symbolsData);
      setSymbolsCache({ data: symbolsData, timestamp: now });
      return symbolsData;
    } catch (e: any) {
      const errorMessage = e.code && e.message ? `${e.code}: ${e.message}` : (e.message || "Could not fetch symbols.");
      showError(errorMessage);
      throw e;
    }
  }, [sendMessage, symbolsCache]);

  const getCandles = useCallback(async (symbol: string, granularity: number) => {
    const to = Math.floor(Date.now() / 1000);
    const from = to - 500 * granularity;
    const response: any = await sendMessage({
      ticks_history: symbol, start: from, end: to, style: "candles", granularity,
    });
    return response.candles.map(({ epoch, open, high, low, close }: any) => ({
      time: epoch * 1000, open: +open, high: +high, low: +low, close: +close
    }));
  }, [sendMessage]);

  const subscribeCandles = useCallback(async (symbol: string, granularity: number) => {
    const response: any = await sendMessage({
      ticks_history: symbol, style: "candles", granularity, subscribe: 1
    });
    const subId = response.subscription.id;
    subscriptions.current.set(subId, (res: any) => {
      let candleData: Candle | null = null;

      if (res.ohlc) {
        const candle = res.ohlc;
        candleData = {
          time: candle.open_time * 1000,
          open: +candle.open,
          high: +candle.high,
          low: +candle.low,
          close: +candle.close
        };
      } else if (res.candles && Array.isArray(res.candles) && res.candles.length > 0) {
        const c = res.candles[res.candles.length - 1];
        candleData = {
          time: c.epoch * 1000,
          open: +c.open,
          high: +c.high,
          low: +c.low,
          close: +c.close
        };
      }

      if (candleData) {
        setCandles(prev => {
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
    return subId;
  }, [sendMessage]);

  const unsubscribe = useCallback(async (subId: string) => {
    await sendMessage({ forget: subId });
    subscriptions.current.delete(subId);
  }, [sendMessage]);

  const loadData = useCallback(async (symbol: string, tf: string) => {
    setIsLoading(true);
    const toastId = showLoading(`Loading ${symbol} data...`);
    try {
      if (liveSubId) {
        await unsubscribe(liveSubId);
        setLiveSubId(null);
      }
      const gran = tfToGran[tf];
      const history = await getCandles(symbol, gran);
      setCandles(history);
      const newSubId = await subscribeCandles(symbol, gran);
      setLiveSubId(newSubId);
      showSuccess(`Streaming ${symbol} • ${tf}`);
    } catch (e: any) {
      showError(e.message || "Failed to load data.");
    } finally {
      dismissToast(toastId);
      setIsLoading(false);
    }
  }, [liveSubId, getCandles, subscribeCandles, unsubscribe]);

  useEffect(() => {
    connectWS()
      .then(() => listSymbols())
      .then(() => loadData(selectedSymbol, selectedTF))
      .catch(err => console.error("Initial connection failed:", err.message));
    return () => {
      wsRef.current?.close();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setSelectedSymbol = (symbol: string) => {
    setSelectedSymbolState(symbol);
    loadData(symbol, selectedTF);
  };

  const setSelectedTF = (tf: string) => {
    setSelectedTFState(tf);
    loadData(selectedSymbol, tf);
  };

  const testConnection = async () => {
    const toastId = showLoading("Testing connection...");
    try {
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