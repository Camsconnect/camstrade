import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useSystemChecks } from "@/hooks/useSystemChecks";
import { CheckCard } from "@/components/SystemCheck/CheckCard";
import { LogsPanel } from "@/components/SystemCheck/LogsPanel";
import { HelpModal } from "@/components/SystemCheck/HelpModal";
import { AlertCircle } from "lucide-react";

const SystemCheckPage = () => {
  const { 
    checks, 
    logs, 
    runCheck, 
    runAllChecks, 
    clearLogs, 
    isStreaming, 
    stopStream,
    lastOutgoing,
    lastWsError
  } = useSystemChecks();
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);

  return (
    <>
      <div className="container mx-auto p-4 space-y-6">
        <div className="space-y-2">
            <h1 className="text-2xl font-semibold">System Check</h1>
            <p className="text-muted-foreground">
                Use these checks to diagnose issues with the application and its connection to the Deriv API.
            </p>
        </div>
        <div className="flex items-center gap-2">
            <Button onClick={runAllChecks}>Run All Checks</Button>
            <Button variant="outline" onClick={() => setIsHelpModalOpen(true)}>
                <AlertCircle className="mr-2 h-4 w-4" />
                Origin Help
            </Button>
        </div>
        <div className="space-y-4">
            {checks.map((check) => (
                <CheckCard 
                  key={check.id} 
                  check={check} 
                  onRun={() => runCheck(check)}
                  isStreaming={isStreaming}
                  onStopStream={stopStream}
                  lastOutgoing={check.id === 'live-stream' ? lastOutgoing : undefined}
                  lastWsError={check.id === 'live-stream' ? lastWsError : undefined}
                />
            ))}
        </div>
        <LogsPanel logs={logs} onClear={clearLogs} />
      </div>
      <HelpModal isOpen={isHelpModalOpen} onClose={() => setIsHelpModalOpen(false)} />
    </>
  );
};

export default SystemCheckPage;