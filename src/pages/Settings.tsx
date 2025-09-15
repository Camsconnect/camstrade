import { Button } from "@/components/ui/button";
import { useDerivAPI } from "@/contexts/DerivAPIProvider";

const SettingsPage = () => {
  const { testConnection } = useDerivAPI();

  return (
    <div className="p-4 space-y-4">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <div className="flex flex-col items-start gap-4">
        <p className="text-muted-foreground">
          Use this button to verify the connection to the Deriv API.
        </p>
        <Button onClick={testConnection}>Test Connection</Button>
      </div>
    </div>
  );
};

export default SettingsPage;