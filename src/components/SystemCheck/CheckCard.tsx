import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import type { Check, CheckStatus } from "@/hooks/useSystemChecks";
import { cn } from "@/lib/utils";

interface CheckCardProps {
  check: Check;
  onRun: () => void;
  isStreaming?: boolean;
  onStopStream?: () => void;
  lastOutgoing?: string;
  lastWsError?: string;
}

const statusStyles: { [key in CheckStatus]: string } = {
  idle: "bg-gray-500",
  running: "bg-blue-500",
  pass: "bg-green-500",
  warn: "bg-amber-500",
  fail: "bg-red-500",
};

export const CheckCard: React.FC<CheckCardProps> = ({ check, onRun, isStreaming, onStopStream, lastOutgoing, lastWsError }) => {
  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-start">
            <div>
                <CardTitle className="text-lg">{check.title}</CardTitle>
                <CardDescription className="mt-1">{check.description}</CardDescription>
            </div>
            <Badge className={cn("capitalize", statusStyles[check.status])}>{check.status}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex justify-between items-center">
            <div className="text-sm text-muted-foreground space-y-1 flex-1 pr-4">
                <p>{check.result || 'Not run yet.'}</p>
                {lastOutgoing && (
                  <p className="text-xs font-mono break-all mt-2">
                    <span className="font-semibold text-foreground">Sent:</span> {lastOutgoing}
                  </p>
                )}
                {lastWsError && (
                  <p className="text-xs font-mono text-red-500 break-all">
                    <span className="font-semibold">Error:</span> {lastWsError}
                  </p>
                )}
                {check.lastRun && <p className="text-xs mt-2">Last run: {check.lastRun}</p>}
            </div>
            <div className="flex gap-2">
              {check.id === 'live-stream' && isStreaming && onStopStream && (
                <Button variant="destructive" onClick={onStopStream}>Stop Stream</Button>
              )}
              <Button onClick={onRun} disabled={check.status === 'running'}>
                {check.status === 'running' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Run
              </Button>
            </div>
        </div>
      </CardContent>
    </Card>
  );
};