import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { LogEntry } from "@/hooks/useSystemChecks";

interface LogsPanelProps {
  logs: LogEntry[];
  onClear: () => void;
}

export const LogsPanel: React.FC<LogsPanelProps> = ({ logs, onClear }) => {
  return (
    <Accordion type="single" collapsible className="w-full">
      <AccordionItem value="logs">
        <AccordionTrigger>
            <div className="flex justify-between items-center w-full pr-4">
                <span>Logs</span>
                {logs.length > 0 && <span className="text-xs text-muted-foreground">{logs.length} entries</span>}
            </div>
        </AccordionTrigger>
        <AccordionContent>
          <div className="space-y-2">
            <Button variant="outline" size="sm" onClick={onClear} disabled={logs.length === 0}>Clear Logs</Button>
            <ScrollArea className="h-64 w-full rounded-md border p-4 font-mono text-xs">
              {logs.length === 0 ? (
                <p className="text-muted-foreground">No logs yet. Run a check to see output.</p>
              ) : (
                logs.map((log, i) => (
                  <p key={i}><span className="text-muted-foreground">{log.timestamp}</span>: {log.message}</p>
                ))
              )}
            </ScrollArea>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
};