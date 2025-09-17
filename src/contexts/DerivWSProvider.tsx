import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
  ReactNode,
} from 'react';

const APP_ID = import.meta.env.VITE_DERIV_APP_ID;
const PRIMARY_URL = `wss://ws.deriv.com/websockets/v3?app_id=${APP_ID}`;
const FAILOVER_URL = `wss://ws.derivws.com/websockets/v3?app_id=${APP_ID}`;
const PING_INTERVAL = 25000; // 25 seconds
const ABNORMAL_CLOSE_CODES = [1006, 1011];
const BACKOFF_START = 500; // ms
const BACKOFF_CAP = 16000; // ms

interface DerivWSContextType {
  send: (payload: any) => void;
  ready: boolean;
  lastMessage: any | null;
  endpoint: string;
}

const DerivWSContext = createContext<DerivWSContextType | undefined>(undefined);

export const DerivWSProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const ws = useRef<WebSocket | null>(null);
  const initRef = useRef(false);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttempts = useRef(0);
  const reqIdCounter = useRef(1);

  const [ready, setReady] = useState(false);
  const [lastMessage, setLastMessage] = useState<any | null>(null);
  const [endpoint, setEndpoint] = useState('');

  const send = useCallback((payload: any) => {
    if (ws.current?.readyState !== WebSocket.OPEN) {
      console.error("WebSocket not ready. Cannot send message.");
      return;
    }

    const message = JSON.parse(JSON.stringify(payload));
    if (!message.req_id) {
      message.req_id = reqIdCounter.current++;
    }
    if (message.subscribe) {
      delete message.start;
      delete message.end;
    }

    ws.current.send(JSON.stringify(message));
  }, []);

  const connect = useCallback((isFailover = false) => {
    const url = isFailover ? FAILOVER_URL : PRIMARY_URL;
    console.log(`Connecting to ${url}...`);
    setEndpoint(url);

    if (ws.current) {
      ws.current.onopen = null;
      ws.current.onmessage = null;
      ws.current.onclose = null;
      ws.current.onerror = null;
      ws.current.close();
    }

    ws.current = new WebSocket(url);

    ws.current.onopen = () => {
      console.log(`Connected to ${url}`);
      setReady(true);
      reconnectAttempts.current = 0;
      
      send({ server_status: 1 });

      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = setInterval(() => {
        send({ ping: 1 });
      }, PING_INTERVAL);
    };

    ws.current.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.msg_type !== 'pong') {
        setLastMessage(message);
      }
    };

    ws.current.onclose = (event) => {
      console.warn(`WebSocket closed: Code=${event.code}, Reason=${event.reason}`);
      setReady(false);
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);

      if (ABNORMAL_CLOSE_CODES.includes(event.code)) {
        const delay = Math.min(BACKOFF_START * Math.pow(2, reconnectAttempts.current), BACKOFF_CAP);
        console.log(`Abnormal closure. Reconnecting in ${delay}ms...`);
        reconnectAttempts.current++;
        reconnectTimeoutRef.current = setTimeout(() => connect(!isFailover), delay);
      }
    };

    ws.current.onerror = (error) => {
      console.error("WebSocket Error:", error);
    };
  }, [send]);

  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    connect();

    return () => {
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current);
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      ws.current?.close(1000, "Component unmounting");
    };
  }, [connect]);

  const value = { send, ready, lastMessage, endpoint };

  return (
    <DerivWSContext.Provider value={value}>
      {children}
    </DerivWSContext.Provider>
  );
};

export const useDerivWS = () => {
  const context = useContext(DerivWSContext);
  if (context === undefined) {
    throw new Error('useDerivWS must be used within a DerivWSProvider');
  }
  return context;
};