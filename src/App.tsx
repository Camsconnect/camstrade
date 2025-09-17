import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import ChartPage from "./pages/Chart";
import TradePage from "./pages/Trade";
import PositionsPage from "./pages/Positions";
import HistoryPage from "./pages/History";
import ReplayPage from "./pages/Replay";
import SettingsPage from "./pages/Settings";
import SystemCheckPage from "./pages/SystemCheck";
import NotFound from "./pages/NotFound";
import { DerivAPIProvider } from "./contexts/DerivAPIProvider";
import { DerivWSProvider } from "./contexts/DerivWSProvider";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <DerivWSProvider>
        <DerivAPIProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<ChartPage />} />
                <Route path="/trade" element={<TradePage />} />
                <Route path="/positions" element={<PositionsPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/replay" element={<ReplayPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/system-check" element={<SystemCheckPage />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </DerivAPIProvider>
      </DerivWSProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;