import { type FC, type ReactNode, useEffect, useState } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';

interface SparkData { v: number }

interface Props {
  title: string;
  value: string;
  trend: number;
  trendLabel?: string;
  icon: ReactNode;
  iconBg: string;
  sparkData?: SparkData[];
  statusColor?: string;
  subtitle?: string;
}

const KPICard: FC<Props> = ({ title, value, trend, trendLabel, icon, iconBg, sparkData, statusColor, subtitle }) => {
  const [displayed, setDisplayed] = useState('0');
  const isPos = trend >= 0;

  useEffect(() => {
    const timer = setTimeout(() => setDisplayed(value), 80);
    return () => clearTimeout(timer);
  }, [value]);

  const defaultSpark: SparkData[] = [
    { v: 40 }, { v: 55 }, { v: 45 }, { v: 60 }, { v: 52 }, { v: 68 }, { v: 72 },
  ];
  const data = sparkData || defaultSpark;

  return (
    <div
      className="rounded-xl p-4 hover-lift cursor-pointer"
      style={{
        background: 'var(--card)',
        border: `1px solid var(--border)`,
        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
      }}
    >
      <div className="flex items-start justify-between mb-3">
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center"
          style={{ background: iconBg }}
        >
          {icon}
        </div>
        <div style={{ width: 64, height: 32 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data}>
              <Line
                type="monotone"
                dataKey="v"
                stroke={statusColor || 'var(--emerald)'}
                strokeWidth={1.5}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="text-xs font-medium mb-1" style={{ color: 'var(--muted-foreground)' }}>
        {title}
      </div>
      <div className="text-xl font-bold mono count-animate" style={{ color: 'var(--foreground)' }}>
        {displayed}
      </div>
      {subtitle && (
        <div className="text-xs mt-0.5" style={{ color: 'var(--muted-foreground)' }}>{subtitle}</div>
      )}
      <div className="flex items-center gap-1 mt-2">
        {isPos
          ? <TrendingUp size={11} style={{ color: 'var(--emerald)' }} />
          : <TrendingDown size={11} style={{ color: 'var(--red)' }} />
        }
        <span className="text-xs font-semibold" style={{ color: isPos ? 'var(--emerald)' : 'var(--red)' }}>
          {isPos ? '+' : ''}{trend}%
        </span>
        <span className="text-xs" style={{ color: 'var(--muted-foreground)' }}>
          {trendLabel || 'vs last month'}
        </span>
      </div>
    </div>
  );
};

export default KPICard;
