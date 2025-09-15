import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  const { toast } = useToast();
  const origin = window.location.origin;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(origin);
    toast({
      title: "Copied!",
      description: "Origin URL copied to clipboard.",
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Allow-list Your Origin URL</DialogTitle>
          <DialogDescription>
            To connect to the Deriv API from your browser, you need to add your current URL to the list of allowed URLs in your Deriv application settings.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
            <p className="text-sm font-medium">Your current origin:</p>
            <div className="flex items-center gap-2">
                <Input value={origin} readOnly />
                <Button variant="outline" size="icon" onClick={copyToClipboard}>
                    <Copy className="h-4 w-4" />
                </Button>
            </div>
            <p className="text-xs text-muted-foreground pt-2">
                Go to <a href="https://app.deriv.com/account/api-token" target="_blank" rel="noopener noreferrer" className="underline">Deriv API Token settings</a>, select your application, and paste this URL into the "Allowed URLs" field.
            </p>
        </div>
        <DialogFooter>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};