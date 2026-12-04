// Shared primitive UI components used across pages
import { type FC, type ReactNode } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';

// ── Section header ─────────────────────────────────────────────────────
interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}
export const SectionHeader: FC<SectionHeaderProps> = ({ title, subtitle, action }) => (
  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 }}>
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--foreground)', letterSpacing: '-0.025em', lineHeight: 1.2 }}>
        {title}
      </h1>
      {subtitle && (
        <p style={{ fontSize: 13, color: 'var(--muted-foreground)', marginTop: 3 }}>{subtitle}</p>
      )}
    </div>
    {action && <div style={{ flexShrink: 0 }}>{action}</div>}
  </div>
);

// ── Card wrapper ───────────────────────────────────────────────────────
interface CardProps {
  children: ReactNode;
  style?: React.CSSProperties;
  className?: string;
  hover?: boolean;
  padding?: number | string;
}
export const Card: FC<CardProps> = ({ children, style, className = '', hover = false, padding = 20 }) => (
  <div
    className={`card-base${hover ? ' card-hover' : ''} ${className}`}
    style={{ padding, ...style }}
  >
    {children}
  </div>
);

// ── Card title row ─────────────────────────────────────────────────────
export const CardHeader: FC<{ title: string; subtitle?: string; action?: ReactNode }> = ({ title, subtitle, action }) => (
  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
    <div>
      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', letterSpacing: '-0.01em' }}>{title}</div>
      {subtitle && <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>{subtitle}</div>}
    </div>
    {action}
  </div>
);

// ── Trend badge ────────────────────────────────────────────────────────
export const Trend: FC<{ value: number; small?: boolean }> = ({ value, small }) => {
  const pos  = value > 0;
  const zero = value === 0;
  const color = zero ? 'var(--muted-foreground)' : pos ? 'var(--primary)' : 'var(--red)';
  const Icon  = zero ? Minus : pos ? TrendingUp : TrendingDown;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 3,
      fontSize: small ? 11 : 12, fontWeight: 600, color,
    }}>
      <Icon size={small ? 10 : 12} />
      {pos ? '+' : ''}{value}%
    </span>
  );
};

// ── Tiny sparkline ─────────────────────────────────────────────────────
interface SparkProps {
  data: number[];
  color?: string;
  width?: number;
  height?: number;
}
export const Spark: FC<SparkProps> = ({ data, color = '#10b981', width = 72, height = 32 }) => {
  const d = data.map((v, i) => ({ i, v }));
  return (
    <div style={{ width, height, flexShrink: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={d}>
          <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

// ── Progress bar ───────────────────────────────────────────────────────
export const ProgressBar: FC<{ value: number; max?: number; color?: string; size?: 'sm' | 'md' | 'lg' }> = ({
  value, max = 100, color = 'var(--primary)', size = 'sm',
}) => {
  const pct = Math.min((value / max) * 100, 100);
  const h = size === 'lg' ? 10 : size === 'md' ? 7 : 5;
  return (
    <div style={{ height: h, borderRadius: 99, background: 'var(--border)', overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 99, transition: 'width 0.6s cubic-bezier(.4,0,.2,1)' }} />
    </div>
  );
};

// ── Avatar ─────────────────────────────────────────────────────────────
export const Avatar: FC<{ label: string; color: string; size?: number }> = ({ label, color, size = 24 }) => (
  <div style={{
    width: size, height: size, borderRadius: 6,
    background: color, display: 'flex', alignItems: 'center',
    justifyContent: 'center', fontSize: size * 0.4, fontWeight: 700,
    color: 'white', flexShrink: 0,
  }}>
    {label}
  </div>
);

// ── Tooltip ────────────────────────────────────────────────────────────
export const ChartTooltip: FC<{ active?: boolean; payload?: any[]; label?: string }> = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass" style={{
      padding: '10px 14px', borderRadius: 10,
      border: '1px solid var(--border)',
      boxShadow: 'var(--shadow-lg)',
      fontSize: 12,
    }}>
      {label && <div style={{ fontWeight: 600, color: 'var(--foreground)', marginBottom: 6 }}>{label}</div>}
      {payload.map((p: any, i: number) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: i < payload.length - 1 ? 3 : 0 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
          <span style={{ color: 'var(--muted-foreground)' }}>{p.name}:</span>
          <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 600, color: 'var(--foreground)' }}>
            {typeof p.value === 'number' && p.value > 999 ? `$${p.value.toLocaleString()}` : p.value}
          </span>
        </div>
      ))}
    </div>
  );
};

// ── Tab bar ────────────────────────────────────────────────────────────
export const TabBar: FC<{
  tabs: string[];
  active: string;
  onChange: (t: string) => void;
  size?: 'sm' | 'md';
}> = ({ tabs, active, onChange, size = 'md' }) => (
  <div style={{
    display: 'flex', gap: 2, padding: 3,
    background: 'var(--muted)', borderRadius: 9,
    alignSelf: 'flex-start',
  }}>
    {tabs.map(t => (
      <button
        key={t}
        onClick={() => onChange(t)}
        style={{
          padding: size === 'sm' ? '4px 10px' : '5px 12px',
          borderRadius: 7, fontSize: size === 'sm' ? 11 : 12, fontWeight: 500,
          cursor: 'pointer', border: 'none', transition: 'all 0.15s',
          background: active === t ? 'var(--card)' : 'transparent',
          color: active === t ? 'var(--foreground)' : 'var(--muted-foreground)',
          boxShadow: active === t ? 'var(--shadow-sm)' : 'none',
        }}
      >
        {t}
      </button>
    ))}
  </div>
);

// ── Stat pill ──────────────────────────────────────────────────────────
export const StatPill: FC<{ label: string; value: string; color: string; bg: string }> = ({ label, value, color, bg }) => (
  <div style={{ padding: '10px 14px', borderRadius: 10, background: bg, border: `1px solid ${color}22` }}>
    <div style={{ fontSize: 11, fontWeight: 600, color, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
    <div style={{ fontSize: 20, fontWeight: 700, color, fontFamily: "'JetBrains Mono'", letterSpacing: '-0.03em' }}>{value}</div>
  </div>
);
