import { useState, useCallback } from 'react';
import { useDerivAPI } from '@/contexts/DerivAPIProvider';
import { showError, showSuccess } from '@/utils/toast';

const APP_ID = "100958";
const DEFAULT_SYMBOL = "R_25";
const DEFAULT_TF = "1m";
const tfToGran: { [key: string]: number } = { "1m": 60, "5m": 300, "15m": 900, "1h": 3600, "1D": 86400 };
const ALLOWED_GRANULARITIES = [60, 120, 180, 300, 600, 900, 1800, 3600, 7200, 14400, 28800, 86400];

export type CheckStatus = 'idle' | 'running' | 'pass' | 'warn' | 'fail';
export type LogEntry = { timestamp: string; message: string };
export type Check = {
  id: string;
  title: string;
  description: string;
  status: CheckStatus;
  run: () => Promise<void>;
  result: string;
  lastRun: string | null;
};

const unixNow = () => Math.floor(Date.now() / 1000);

export const useSystemChecks = () => {
  const api = useDerivAPI();
  const [checks, setChecks] = useState<Check[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamSubId, setStreamSubId] = useState<string | null>(null);
  const [lastOutgoing, setLastOutgoing] = useState("");
  const [lastWsError, setLastWsError] = useState("");

  const log = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [{ timestamp, message }, ...prev]);
  };

  const updateCheck = (id: string, updates: Partial<Check>) => {
    setChecks(prev => prev.map(c => c.id === id ? { ...c, ...updates, lastRun: new Date().toLocaleTimeString() } : c));
  };

  const runCheck = async (check: Check) => {
    updateCheck(check.id, { status: 'running', result: 'Executing...' });
    log(`Running check: ${check.title}`);
    await check.run();
  };

  const runAllChecks = async () => {
    for (const check of checks) {
      await runCheck(check);
    }
  };
  
  const stopStream = useCallback(async () => {
    if (streamSubId) {
      try {
        await api.sendMessage({ forget: streamSubId });
        log(`Unsubscribed from stream: ${streamSubId}`);
        showSuccess("Stream stopped.");
        setIsStreaming(false);
        setStreamSubId(null);
        updateCheck('live-stream', { status: 'pass', result: 'Stream stopped successfully.' });
      } catch (e: any) {
        log(`Error stopping stream: ${e.message}`);
        showError("Failed to stop stream.");
      }
    }
  }, [streamSubId, api]);


  const initialChecks: Omit<Check, 'run'>[] = [
    { id: 'app-id', title: 'App ID & URL', description: 'Checks if the application ID is correctly configured.', status: 'idle', result: '', lastRun: null },
    { id: 'origin', title: 'Origin Allow-listed', description: 'Verifies if the app origin is likely allow-listed by checking the connection status.', status: 'idle', result: '', lastRun: null },
    { id: 'websocket', title: 'WebSocket Connects', description: 'Attempts a basic API call to confirm WebSocket connectivity.', status: 'idle', result: '', lastRun: null },
    { id: 'symbols', title: 'Symbols: Synthetics Available', description: 'Ensures synthetic index symbols are fetched and available.', status: 'idle', result: '', lastRun: null },
    { id: 'timeframe', title: 'Timeframe Mapping Valid', description: 'Validates the default timeframe-to-granularity mapping.', status: 'idle', result: '', lastRun: null },
    { id: 'history', title: 'History Fetch Works', description: 'Tests fetching historical candle data for the default symbol.', status: 'idle', result: '', lastRun: null },
    { id: 'live-stream', title: 'Live Stream Works', description: 'Subscribes to a live data stream and waits for updates.', status: 'idle', result: '', lastRun: null },
    { id: 'error-surfacing', title: 'Error Surfacing', description: 'Simulates a failed API call to ensure errors are handled gracefully.', status: 'idle', result: '', lastRun: null },
  ];

  const checkImplementations = {
    'app-id': async () => {
      const url = `wss://ws.derivws.com/websockets/v3?app_id=${APP_ID}`;
      if (APP_ID && url.includes(`app_id=${APP_ID}`)) {
        updateCheck('app-id', { status: 'pass', result: `APP_ID ${APP_ID} is bound.` });
      } else {
        updateCheck('app-id', { status: 'fail', result: 'APP_ID is missing or not bound in URL.' });
      }
    },
    'origin': async () => {
      if (api.connectionStatus === 'live') {
        updateCheck('origin', { status: 'pass', result: `Origin ${window.location.origin} appears to be allowed.` });
      } else {
        updateCheck('origin', { status: 'warn', result: 'Connection not live. Origin may not be allow-listed.' });
      }
    },
    'websocket': async () => {
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject({ code: 'Timeout', message: 'Operation timed out after 10 seconds.' }), 10000)
      );

      try {
        const response: any = await Promise.race([
          api.sendMessage({ active_symbols: "brief" }),
          timeoutPromise
        ]);
        
        if (response.active_symbols && Array.isArray(response.active_symbols)) {
          updateCheck('websocket', { status: 'pass', result: `Connected (${response.active_symbols.length} symbols)` });
        } else {
          throw new Error('Invalid response format for active_symbols.');
        }
      } catch (e: any) {
        const errorMessage = e.code && e.message
          ? `${e.code}: ${e.message}`
          : e.message || 'An unknown error occurred.';
        log(`WebSocket check failed: ${errorMessage}`);
        updateCheck('websocket', { status: 'fail', result: `Failed to connect: ${errorMessage}` });
      }
    },
    'symbols': async () => {
        try {
            const response = await api.sendMessage({ active_symbols: "brief" });
            const synthetics = response.active_symbols.filter((s: any) => s.market === 'synthetic_index');
            const hasDefault = synthetics.some((s: any) => s.symbol === DEFAULT_SYMBOL);
            if (synthetics.length > 0 && hasDefault) {
                updateCheck('symbols', { status: 'pass', result: `${synthetics.length} synthetic symbols found, including ${DEFAULT_SYMBOL}.` });
            } else {
                updateCheck('symbols', { status: 'fail', result: `Synthetics found: ${synthetics.length}. Default symbol ${DEFAULT_SYMBOL} missing.` });
            }
        } catch (e: any) {
            log(`Symbol check failed: ${e.message}`);
            updateCheck('symbols', { status: 'fail', result: 'API call for symbols failed.' });
        }
    },
    'timeframe': async () => {
        const gran = tfToGran[DEFAULT_TF];
        if (gran && ALLOWED_GRANULARITIES.includes(gran)) {
            updateCheck('timeframe', { status: 'pass', result: `${DEFAULT_TF} maps to valid granularity ${gran}.` });
        } else {
            updateCheck('timeframe', { status: 'fail', result: `${DEFAULT_TF} mapping is invalid or not allowed.` });
        }
    },
    'history': async () => {
        const gran = tfToGran[DEFAULT_TF];
        const to = unixNow();
        const from = to - 500 * gran;
        try {
            const response = await api.sendMessage({ ticks_history: DEFAULT_SYMBOL, start: from, end: to, style: "candles", granularity: gran });
            const candles = response.candles;
            const lastCandleTime = candles[candles.length - 1]?.epoch;
            if (candles.length >= 100 && lastCandleTime && lastCandleTime > to - 10 * gran) {
                updateCheck('history', { status: 'pass', result: `Fetched ${candles.length} bars successfully.` });
            } else {
                updateCheck('history', { status: 'fail', result: `Fetched only ${candles.length} bars. Last bar time check failed.` });
            }
        } catch (e: any) {
            log(`History fetch failed: ${e.message}`);
            updateCheck('history', { status: 'fail', result: 'API call for history failed.' });
        }
    },
    'live-stream': async () => {
        setLastOutgoing("");
        setLastWsError("");

        if (streamSubId) {
            try {
                await api.sendMessage({ forget: streamSubId });
                log(`Unsubscribed from previous stream: ${streamSubId}`);
            } catch (e: any) {
                log(`Could not unsubscribe from previous stream: ${e.message}`);
            } finally {
                setStreamSubId(null);
                setIsStreaming(false);
            }
        }
        
        const gran = tfToGran[DEFAULT_TF];
        try {
            const requestBody = { ticks_history: DEFAULT_SYMBOL, style: "candles", granularity: gran, subscribe: 1 };
            setLastOutgoing(JSON.stringify(requestBody));
            
            const response = await api.sendMessage(requestBody);
            const subId = response.subscription.id;
            setStreamSubId(subId);
            setIsStreaming(true);
            log(`Subscribed to stream: ${subId}`);
            
            const timeout = setTimeout(() => {
                log('Live stream test timed out after 90s.');
                updateCheck('live-stream', { status: 'fail', result: 'No stream update received within 90 seconds.' });
                stopStream();
            }, 90000);

            api.subscriptions.set(subId, (res: any) => {
                clearTimeout(timeout);
                log(`Stream tick received: ${res.ohlc?.symbol || res.candles?.[0]?.symbol} @ ${new Date().toLocaleTimeString()}`);
                updateCheck('live-stream', { status: 'pass', result: 'Live stream update received successfully.' });
            });

        } catch (e: any) {
            const errorMsg = (e.code || "Error") + ": " + (e.message || JSON.stringify(e));
            setLastWsError(errorMsg);

            let resultMessage = e.code && e.message ? `${e.code}: ${e.message}` : (e.message || 'API call for stream subscription failed.');
            if (resultMessage.toLowerCase().includes('end') || resultMessage.toLowerCase().includes('start')) {
                resultMessage += ' (Hint: Subscribe must not include start/end).';
            }
            log(`Live stream failed: ${resultMessage}`);
            updateCheck('live-stream', { status: 'fail', result: resultMessage });
            setIsStreaming(false);
        }
    },
    'error-surfacing': async () => {
        log('Simulating an API error...');
        try {
            await api.sendMessage({ ticks_history: 'INVALID_SYMBOL', style: 'candles', granularity: 60, subscribe: 1 });
            updateCheck('error-surfacing', { status: 'fail', result: 'Simulated error was not caught.' });
        } catch (e: any) {
            const errorMessage = e.code && e.message ? `${e.code}: ${e.message}` : (e.message || 'An unknown error occurred.');
            log(`Caught expected error: ${errorMessage}`);
            showError(`Test Error: ${errorMessage}`);
            updateCheck('error-surfacing', { status: 'pass', result: `Caught expected error: ${errorMessage}` });
        }
    },
  };

  useState(() => {
    const checksWithActions = initialChecks.map(c => ({
      ...c,
      run: checkImplementations[c.id as keyof typeof checkImplementations],
    }));
    setChecks(checksWithActions);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { checks, logs, log, runCheck, runAllChecks, clearLogs: () => setLogs([]), isStreaming, stopStream, lastOutgoing, lastWsError };
};