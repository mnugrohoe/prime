import { type FC, useState } from 'react';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell, Treemap,
} from 'recharts';
import { Card, SectionHeader, TabBar, ChartTooltip, StatPill } from '../components/ui';
import { MONTHLY, CATEGORIES, DAILY, HEATMAP } from '../data/mockData';

const heatColor = (v: number) => {
  if (!v) return 'var(--border)';
  if (v < 80)  return '#bbf7d0';
  if (v < 160) return '#6ee7b7';
  if (v < 280) return '#34d399';
  if (v < 380) return '#10b981';
  return '#059669';
};

const DAYS_LABEL  = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const WEEKS_LABEL = Array.from({ length: 14 }, (_, i) => `W${i+1}`);

const CustomTreeContent = (props: any) => {
  const { x, y, width, height, name, fill } = props;
  return (
    <g>
      <rect x={x+1} y={y+1} width={width-2} height={height-2} fill={fill} fillOpacity={0.88} rx={4} />
      {width > 50 && height > 30 && (
        <text x={x + width/2} y={y + height/2} textAnchor="middle" dominantBaseline="middle" fill="white" fontSize={11} fontWeight={600}>
          {name}
        </text>
      )}
    </g>
  );
};

const Analytics: FC = () => {
  const [compTab, setCompTab] = useState('MoM');

  const radarData = CATEGORIES.slice(0,6).map(c => ({
    cat: c.name.split(' ')[0],
    pct: Math.round((c.spent / c.budget) * 100),
    avg: 72,
  }));
  const treemapData = CATEGORIES.filter(c => c.spent > 0).map(c => ({ name: c.name.split(' ')[0], size: c.spent, fill: c.color }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader title="Analytics" subtitle="Deep financial intelligence · July 2026" />

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
        <StatPill label="Avg Daily Spend"    value="$201"      color="#f97316" bg="var(--orange-lt)" />
        <StatPill label="Largest Transaction" value="$2,000"   color="var(--red)"     bg="var(--red-lt)"    />
        <StatPill label="Top Category"       value="Housing"   color="#64748b" bg="var(--muted)"     />
        <StatPill label="Top Spend Day"      value="Saturday"  color="#8b5cf6" bg="var(--purple-lt)" />
      </div>

      {/* Main charts */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Monthly comparison */}
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Monthly Comparison</div>
            <TabBar tabs={['MoM', 'YoY']} active={compTab} onChange={setCompTab} size="sm" />
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={MONTHLY} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip content={<ChartTooltip />} />
              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="income"  name="Income"  fill="#10b981" radius={[3,3,0,0]} maxBarSize={18} />
              <Bar dataKey="expense" name="Expense" fill="#f97316" radius={[3,3,0,0]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Net worth trend */}
        <Card>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Net Worth Growth</div>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={MONTHLY} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
              <Tooltip content={<ChartTooltip />} />
              <Area type="monotone" dataKey="net" name="Net Worth" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#nwGrad)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Treemap + Radar */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Card>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Spending Treemap</div>
          <ResponsiveContainer width="100%" height={230}>
            <Treemap data={treemapData} dataKey="size" content={<CustomTreeContent />} />
          </ResponsiveContainer>
        </Card>

        <Card>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Budget Radar</div>
          <ResponsiveContainer width="100%" height={230}>
            <RadarChart data={radarData} margin={{ top: 10, right: 20, left: 20, bottom: 10 }}>
              <PolarGrid stroke="var(--border)" />
              <PolarAngleAxis dataKey="cat" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
              <PolarRadiusAxis domain={[0,120]} tick={{ fontSize: 9, fill: 'var(--muted-foreground)' }} tickCount={4} />
              <Radar name="% Spent" dataKey="pct" stroke="#10b981" fill="#10b981" fillOpacity={0.18} strokeWidth={2} />
              <Radar name="Avg"     dataKey="avg" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.08} strokeWidth={1.5} strokeDasharray="5 4" />
              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
            </RadarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Weekly pattern + Savings trend */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Card>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Weekly Spending Pattern</div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={DAILY} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="amount" name="Spending" radius={[4,4,0,0]} maxBarSize={36}>
                {DAILY.map((e, i) => <Cell key={i} fill={e.day === 'Sat' ? 'var(--orange)' : '#10b981'} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Savings Trend</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={MONTHLY} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="savGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.18} />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
              <Tooltip content={<ChartTooltip />} />
              <Line type="monotone" dataKey="savings" name="Savings" stroke="#3b82f6" strokeWidth={2.5} dot={{ fill: '#3b82f6', r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Spending heatmap */}
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Spending Heatmap</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>Less</span>
            {['var(--border)', '#bbf7d0', '#6ee7b7', '#34d399', '#10b981', '#059669'].map((c, i) => (
              <div key={i} style={{ width: 14, height: 14, borderRadius: 3, background: c }} />
            ))}
            <span style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>More</span>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          {/* Day headers */}
          <div style={{ display: 'flex', gap: 3, marginBottom: 3, paddingLeft: 28 }}>
            {DAYS_LABEL.map(d => (
              <div key={d} style={{ flex: 1, textAlign: 'center', fontSize: 10, color: 'var(--muted-foreground)', fontWeight: 600 }}>{d}</div>
            ))}
          </div>
          {/* Weeks */}
          {WEEKS_LABEL.map((wk, wi) => (
            <div key={wk} style={{ display: 'flex', alignItems: 'center', gap: 3, marginBottom: 3 }}>
              <div style={{ width: 24, fontSize: 9, color: 'var(--muted-foreground)', fontFamily: "'JetBrains Mono'", flexShrink: 0, textAlign: 'right', paddingRight: 4 }}>{wk}</div>
              {DAYS_LABEL.map((_, di) => {
                const cell = HEATMAP.find(h => h.week === wi && h.day === di);
                return (
                  <div key={di}
                    title={cell?.value ? `$${cell.value}` : '$0'}
                    style={{ flex: 1, aspectRatio: '1', borderRadius: 3, background: heatColor(cell?.value || 0), cursor: 'pointer', transition: 'opacity 0.1s' }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};

export default Analytics;
