import { type FC } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, SectionHeader, ProgressBar, StatPill, ChartTooltip } from '../components/ui';
import { DEBTS } from '../data/mockData';

const payoff = [
  { m: "Jul'26", v: 34440 }, { m: "Jan'27", v: 29800 }, { m: "Jul'27", v: 24900 },
  { m: "Jan'28", v: 19700 }, { m: "Jul'28", v: 14200 }, { m: "Jan'29", v:  8400 },
  { m: "Jul'29", v:  2600 }, { m: "Jan'30", v:      0 },
];

const Debt: FC = () => {
  const total    = DEBTS.reduce((s,d) => s + d.balance, 0);
  const original = DEBTS.reduce((s,d) => s + d.original, 0);
  const paid     = original - total;
  const monthly  = DEBTS.reduce((s,d) => s + d.monthly, 0);
  const avgRate  = DEBTS.reduce((s,d) => s + d.rate, 0) / DEBTS.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader title="Debt & Loans" subtitle="Payoff tracker and loan management" />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
        <StatPill label="Total Debt"      value={`$${total.toLocaleString()}`}   color="var(--red)"     bg="var(--red-lt)"          />
        <StatPill label="Total Paid"      value={`$${paid.toLocaleString()}`}    color="var(--primary)" bg="var(--primary-subtle)"   />
        <StatPill label="Monthly Payment" value={`$${monthly}/mo`}               color="#3b82f6"        bg="var(--blue-lt)"          />
        <StatPill label="Avg APR"         value={`${avgRate.toFixed(1)}%`}       color="var(--amber)"   bg="var(--amber-lt)"         />
      </div>

      {/* Overall payoff progress */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Overall Payoff Progress</div>
            <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>
              ${paid.toLocaleString()} paid of ${original.toLocaleString()} · {Math.round(paid/original*100)}%
            </div>
          </div>
          <span className="chip chip-blue">Est. payoff: Jan 2030</span>
        </div>
        <ProgressBar value={paid} max={original} color="var(--primary)" size="lg" />
      </Card>

      {/* Debt cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {DEBTS.map(debt => {
          const debtPaid = debt.original - debt.balance;
          const pct = Math.round((debtPaid / debt.original) * 100);
          const monthlyInterest = (debt.balance * (debt.rate / 100)) / 12;
          return (
            <div key={debt.id} className="card-base card-hover" style={{ padding: 20, borderTop: `3px solid ${debt.color}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--foreground)' }}>{debt.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>{debt.lender}</div>
                </div>
                <span className="chip chip-orange">{debt.rate}% APR</span>
              </div>

              <div style={{ fontSize: 28, fontFamily: "'JetBrains Mono'", fontWeight: 700, letterSpacing: '-0.04em', color: debt.color, marginBottom: 4 }}>
                ${debt.balance.toLocaleString()}
              </div>
              <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginBottom: 14 }}>
                of ${debt.original.toLocaleString()} original
              </div>

              <ProgressBar value={debtPaid} max={debt.original} color={debt.color} size="md" />
              <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 5, marginBottom: 16 }}>
                {pct}% paid off
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
                {[
                  { label: 'Monthly',   value: `$${debt.monthly}/mo`,            color: 'var(--foreground)' },
                  { label: 'Interest',  value: `$${monthlyInterest.toFixed(0)}/mo`, color: 'var(--red)'   },
                  { label: 'Next Due',  value: debt.nextDue,                      color: 'var(--foreground)' },
                  { label: 'Lender',    value: debt.lender,                       color: 'var(--muted-foreground)' },
                ].map(f => (
                  <div key={f.label}>
                    <div style={{ fontSize: 10, color: 'var(--muted-foreground)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>{f.label}</div>
                    <div style={{ fontSize: 12, fontFamily: "'JetBrains Mono'", fontWeight: 600, color: f.color }}>{f.value}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Payoff timeline */}
      <Card>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Debt Payoff Timeline</div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={payoff} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="dGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ef4444" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
            <XAxis dataKey="m" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
            <Tooltip content={<ChartTooltip />} />
            <Area type="monotone" dataKey="v" name="Remaining Debt" stroke="#ef4444" strokeWidth={2} fill="url(#dGrad)" dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
};

export default Debt;
