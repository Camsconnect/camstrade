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
}

const statusStyles: { [key in CheckStatus]: string } = {
  idle: "bg-gray-500",
  running: "bg-blue-500",
  pass: "bg-green-500",
  warn: "bg-amber-500",
  fail: "bg-red-500",
};

export const CheckCard: React.FC<CheckCardProps> = ({ check, onRun, isStreaming, onStopStream }) => {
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
            <div className="text-sm text-muted-foreground space-y-1">
                <p>{check.result || 'Not run yet.'}</p>
                {check.lastRun && <p className="text-xs">Last run: {check.lastRun}</p>}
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