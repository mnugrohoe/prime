import { type FC, useState } from 'react';
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Plus, AlertTriangle, CheckCircle2, Edit2 } from 'lucide-react';
import { Card, SectionHeader, ProgressBar, ChartTooltip, TabBar, StatPill } from '../components/ui';
import { CATEGORIES } from '../data/mockData';

const Budget: FC = () => {
  const [view, setView] = useState('Overview');
  const totalBudget = CATEGORIES.reduce((s,c) => s + c.budget, 0);
  const totalSpent  = CATEGORIES.reduce((s,c) => s + c.spent,  0);
  const remaining   = totalBudget - totalSpent;
  const overCount   = CATEGORIES.filter(c => c.spent > c.budget).length;

  const chartData = CATEGORIES.map(c => ({
    name: c.name.split(' ')[0], Budget: c.budget, Spent: c.spent,
  }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader title="Budget" subtitle="July 2026 · Monthly plan"
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <TabBar tabs={['Overview', 'By Category']} active={view} onChange={setView} />
            <button className="btn-primary"><Plus size={13} /> New Budget</button>
          </div>
        }
      />

      {/* Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
        <StatPill label="Total Budget"   value={`$${totalBudget.toLocaleString()}`} color="#3b82f6"       bg="var(--blue-lt)"         />
        <StatPill label="Total Spent"    value={`$${totalSpent.toLocaleString()}`}  color="var(--orange)" bg="var(--orange-lt)"        />
        <StatPill label="Remaining"      value={`$${remaining.toLocaleString()}`}   color="var(--primary)"bg="var(--primary-subtle)"   />
        <StatPill label="Over Budget"    value={`${overCount} cats`}                color="var(--red)"    bg="var(--red-lt)"           />
      </div>

      {/* Overall progress */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Overall Usage</div>
            <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>
              ${totalSpent.toLocaleString()} of ${totalBudget.toLocaleString()} · {Math.round(totalSpent/totalBudget*100)}% used
            </div>
          </div>
          <span className={`chip ${totalSpent/totalBudget > 0.9 ? 'chip-red' : totalSpent/totalBudget > 0.7 ? 'chip-orange' : 'chip-emerald'}`}>
            {Math.round(totalSpent/totalBudget*100)}% used
          </span>
        </div>
        <ProgressBar value={totalSpent} max={totalBudget} color="var(--primary)" size="lg" />
      </Card>

      {/* Budget vs Actual chart */}
      <Card>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Budget vs Actual by Category</div>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={chartData} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
            <Tooltip content={<ChartTooltip />} />
            <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Budget" fill="#3b82f6" radius={[3,3,0,0]} maxBarSize={24} opacity={0.45} />
            <Bar dataKey="Spent"  radius={[3,3,0,0]} maxBarSize={24}>
              {chartData.map((entry, i) => {
                const cat = CATEGORIES[i];
                return <Cell key={i} fill={cat?.spent > cat?.budget ? 'var(--red)' : 'var(--primary)'} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Category cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
        {CATEGORIES.map(cat => {
          const pct  = Math.min(Math.round((cat.spent / cat.budget) * 100), 100);
          const over = cat.spent > cat.budget;
          const near = pct >= 80 && !over;
          const color = over ? 'var(--red)' : near ? 'var(--orange)' : 'var(--primary)';
          return (
            <div key={cat.id} className="card-base card-hover" style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: cat.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17 }}>
                    {cat.icon}
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--foreground)' }}>{cat.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 2 }}>Budget: <span style={{ fontFamily: "'JetBrains Mono'" }}>${cat.budget}</span></div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {over ? <AlertTriangle size={14} style={{ color: 'var(--red)' }} /> : <CheckCircle2 size={14} style={{ color: 'var(--primary)' }} />}
                  <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)', display: 'flex' }}>
                    <Edit2 size={13} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 10 }}>
                <div>
                  <div style={{ fontSize: 22, fontFamily: "'JetBrains Mono'", fontWeight: 700, color, letterSpacing: '-0.03em' }}>
                    ${cat.spent.toLocaleString()}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 3 }}>
                    {over ? 'Over by ' : 'Remaining: '}
                    <span style={{ color, fontWeight: 700 }}>${Math.abs(cat.budget - cat.spent)}</span>
                  </div>
                </div>
                <div style={{ fontSize: 28, fontFamily: "'JetBrains Mono'", fontWeight: 800, color, letterSpacing: '-0.04em' }}>{pct}%</div>
              </div>

              <ProgressBar value={cat.spent} max={cat.budget} color={color} size="md" />

              {(over || near) && (
                <div style={{ marginTop: 8 }}>
                  <span className={`chip ${over ? 'chip-red' : 'chip-orange'}`}>
                    {over ? '⚠ Over budget' : '⚡ Near limit'}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Budget;
