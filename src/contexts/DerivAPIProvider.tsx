import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { showLoading, showSuccess, showError, dismissToast } from '@/utils/toast';

const APP_ID = "100958";
const WS_URL = `wss://ws.derivws.com/websockets/v3?app_id=${APP_ID}`;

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
  symbols: Symbol[];
  candles: Candle[];
  selectedSymbol: string;
  setSelectedSymbol: (symbol: string) => void;
  selectedTF: string;
  setSelectedTF: (tf: string) => void;
  testConnection: () => void;
  isLoading: boolean;
  // Exposing for system checks
  sendMessage: (data: any) => Promise<any>;
  subscriptions: Map<string, (res: any) => void>;
}

const DerivAPIContext = createContext<DerivAPIContextType | undefined>(undefined);

export const DerivAPIProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatusType>('reconnecting');
  const [pendingRequests, setPendingRequests] = useState(new Map());
  const [subscriptions, setSubscriptions] = useState(new Map());
  let reqIdCounter = 1;

  const [symbols, setSymbols] = useState<Symbol[]>([]);
  const [symbolsCache, setSymbolsCache] = useState<{ data: Symbol[], timestamp: number } | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [selectedSymbol, setSelectedSymbolState] = useState('R_25');
  const [selectedTF, setSelectedTFState] = useState('1m');
  const [liveSubId, setLiveSubId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const sendMessage = useCallback((data: any) => {
    return new Promise((resolve, reject) => {
      if (ws?.readyState !== WebSocket.OPEN) {
        return reject(new Error("WebSocket is not connected."));
      }
      const req_id = reqIdCounter++;
      setPendingRequests(prev => new Map(prev).set(req_id, { resolve, reject }));
      ws.send(JSON.stringify({ ...data, req_id }));
    });
  }, [ws, reqIdCounter]);

  useEffect(() => {
    const connect = () => {
      const newWs = new WebSocket(WS_URL);
      setConnectionStatus('reconnecting');

      newWs.onopen = () => {
        setConnectionStatus('live');
        listSymbols().then(() => loadData(selectedSymbol, selectedTF));
      };

      newWs.onmessage = (event) => {
        const response = JSON.parse(event.data);
        const { req_id, msg_type, error, subscription } = response;

        if (subscription) {
          const callback = subscriptions.get(subscription.id);
          if (callback) callback(response);
          return;
        }

        const request = pendingRequests.get(req_id);
        if (request) {
          if (error) {
            request.reject(error);
          } else {
            request.resolve(response[msg_type]);
          }
          setPendingRequests(prev => {
            const newMap = new Map(prev);
            newMap.delete(req_id);
            return newMap;
          });
        }
      };

      newWs.onclose = () => {
        setConnectionStatus('offline');
        setTimeout(connect, 5000); // Reconnect after 5 seconds
      };

      newWs.onerror = () => {
        newWs.close();
      };

      setWs(newWs);
    };

    connect();

    return () => {
      ws?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const listSymbols = useCallback(async () => {
    const now = Date.now();
    if (symbolsCache && (now - symbolsCache.timestamp < 10 * 60 * 1000)) {
      setSymbols(symbolsCache.data);
      return symbolsCache.data;
    }

    try {
      const response: any = await sendMessage({ active_symbols: "brief" });
      const symbols = response.active_symbols
        .map((s: any) => ({
            symbol: s.symbol,
            display_name: s.display_name,
            pip: s.pip,
            market: s.market,
            submarket: s.submarket,
        }))
        .filter((s: any) => s.market === 'synthetic_index')
        .sort((a: any, b: any) => a.display_name.localeCompare(b.display_name))
        .map(({ symbol, display_name, pip }: Symbol) => ({ symbol, display_name, pip }));

      setSymbols(symbols);
      setSymbolsCache({ data: symbols, timestamp: now });
      return symbols;
    } catch (e) {
      console.error("Failed to list symbols:", e);
      showError("Could not fetch symbols.");
    }
  }, [sendMessage, symbolsCache]);

  const getCandles = useCallback(async (symbol: string, granularity: number) => {
    const to = Math.floor(Date.now() / 1000);
    const from = to - 500 * granularity;
    const response: any = await sendMessage({
      ticks_history: symbol,
      start: from,
      end: to,
      style: "candles",
      granularity,
    });
    return response.candles.map(({ epoch, open, high, low, close }: any) => ({
      time: epoch * 1000, open: +open, high: +high, low: +low, close: +close
    }));
  }, [sendMessage]);

  const subscribeCandles = useCallback(async (symbol: string, granularity: number) => {
    const response: any = await sendMessage({
      ticks_history: symbol,
      style: "candles",
      granularity,
      subscribe: 1,
    });
    const subId = response.subscription.id;
    setSubscriptions(prev => new Map(prev).set(subId, (res: any) => {
      const candle = res.ohlc;
      const formatted = {
        time: candle.open_time * 1000, open: +candle.open, high: +candle.high, low: +candle.low, close: +candle.close
      };
      setCandles(prevCandles => {
        const lastCandle = prevCandles[prevCandles.length - 1];
        if (lastCandle && lastCandle.time === formatted.time) {
          const newCandles = [...prevCandles];
          newCandles[prevCandles.length - 1] = formatted;
          return newCandles;
        }
        return [...prevCandles, formatted];
      });
    }));
    return subId;
  }, [sendMessage]);

  const unsubscribe = useCallback(async (subId: string) => {
    await sendMessage({ forget: subId });
    setSubscriptions(prev => {
      const newMap = new Map(prev);
      newMap.delete(subId);
      return newMap;
    });
  }, [sendMessage]);

  const loadData = useCallback(async (symbol: string, tf: string) => {
    if (connectionStatus !== 'live') return;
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
  }, [connectionStatus, liveSubId, unsubscribe, getCandles, subscribeCandles]);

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
      connectionStatus,
      symbols,
      candles,
      selectedSymbol,
      setSelectedSymbol,
      selectedTF,
      setSelectedTF,
      testConnection,
      isLoading,
      sendMessage,
      subscriptions,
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