import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format } from 'date-fns';

type Candle = { time: number; open: number; high: number; low: number; close: number };

interface CandlestickChartProps {
  data: Candle[];
}

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="p-2 text-xs bg-background/80 border rounded-md shadow-lg backdrop-blur-sm">
        <p>Time: {format(new Date(data.time), 'HH:mm')}</p>
        <p>Open: {data.open}</p>
        <p>High: {data.high}</p>
        <p>Low: {data.low}</p>
        <p>Close: {data.close}</p>
      </div>
    );
  }
  return null;
};

const CandleShape = (props: any) => {
  const { x, y, width, height, low, high, open, close } = props;
  const isBullish = close >= open;
  const fill = isBullish ? 'hsl(var(--primary))' : 'hsl(var(--destructive))';
  const wickX = x + width / 2;

  return (
    <g stroke={fill} fill={fill} strokeWidth={1}>
      <path d={`M ${wickX},${y} L ${wickX},${y + height}`} />
      <path d={`M ${wickX},${y - (high - Math.max(open, close))} L ${wickX},${y}`} />
      <path d={`M ${wickX},${y + height} L ${wickX},${y + height + (Math.min(open, close) - low)}`} />
      <rect x={x} y={y} width={width} height={height} />
    </g>
  );
};

const CandlestickChart: React.FC<CandlestickChartProps> = ({ data }) => {
  if (!data || data.length === 0) {
    return <div className="flex items-center justify-center h-full text-muted-foreground">No chart data available.</div>;
  }

  const chartData = data.map(candle => ({
    ...candle,
    body: [candle.open, candle.close],
  }));

  const domain = [
    Math.min(...data.map(c => c.low)) * 0.995,
    Math.max(...data.map(c => c.high)) * 1.005,
  ];

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={chartData} margin={{ top: 5, right: 5, left: -30, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border) / 0.5)" />
        <XAxis
          dataKey="time"
          tickFormatter={(time) => format(new Date(time), 'HH:mm')}
          tick={{ fontSize: 10 }}
          stroke="hsl(var(--muted-foreground))"
        />
        <YAxis
          domain={domain}
          orientation="left"
          tickFormatter={(val) => Number(val).toFixed(2)}
          tick={{ fontSize: 10 }}
          stroke="hsl(var(--muted-foreground))"
        />
        <Tooltip content={<CustomTooltip />} />
        <Bar dataKey="body" shape={<CandleShape />} />
      </BarChart>
    </ResponsiveContainer>
  );
};

export default CandlestickChart;