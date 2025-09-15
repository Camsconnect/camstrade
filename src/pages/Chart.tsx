import CandlestickChart from "@/components/CandlestickChart";
import { Skeleton } from "@/components/ui/skeleton";
import { useDerivAPI } from "@/contexts/DerivAPIProvider";

const ChartPage = () => {
  const { candles, isLoading } = useDerivAPI();

  return (
    <div className="h-full w-full p-1">
      {isLoading ? (
        <Skeleton className="h-full w-full" />
      ) : (
        <CandlestickChart data={candles} />
      )}
    </div>
  );
};

export default ChartPage;