import { type FC, useState } from 'react';
import { Download } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Card, SectionHeader, ChartTooltip } from '../components/ui';
import { MONTHLY } from '../data/mockData';

const TYPES = [
  { id: 'pl',        label: 'P&L',          icon: '📊', color: '#10b981' },
  { id: 'cashflow',  label: 'Cash Flow',     icon: '💸', color: '#3b82f6' },
  { id: 'category',  label: 'Categories',   icon: '🏷️', color: '#8b5cf6' },
  { id: 'account',   label: 'Accounts',     icon: '💳', color: '#f97316' },
  { id: 'person',    label: 'By Person',    icon: '👤', color: '#ec4899' },
  { id: 'debt',      label: 'Debt',         icon: '📉', color: '#ef4444' },
];

const Reports: FC = () => {
  const [active, setActive] = useState('pl');

  const plData = MONTHLY.map(m => ({ month: m.month, Income: m.income, Expense: m.expense, Net: m.income - m.expense }));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader title="Reports" subtitle="Export-ready financial reports"
        action={<button className="btn-primary"><Download size={13} /> Export PDF</button>}
      />

      {/* Report type selector */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 10 }}>
        {TYPES.map(rt => (
          <button key={rt.id} onClick={() => setActive(rt.id)} style={{
            padding: '14px 10px', borderRadius: 12, textAlign: 'center', cursor: 'pointer',
            border: `2px solid ${active === rt.id ? rt.color : 'var(--border)'}`,
            background: active === rt.id ? rt.color + '10' : 'var(--card)',
            transition: 'all 0.15s',
          }}>
            <div style={{ fontSize: 22, marginBottom: 6 }}>{rt.icon}</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: active === rt.id ? rt.color : 'var(--foreground)' }}>{rt.label}</div>
          </button>
        ))}
      </div>

      {active === 'pl' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Profit & Loss — YTD 2026</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn-ghost" style={{ fontSize: 12, padding: '5px 10px' }}><Download size={11} /> CSV</button>
                <button className="btn-ghost" style={{ fontSize: 12, padding: '5px 10px' }}><Download size={11} /> PDF</button>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={plData} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                <Tooltip content={<ChartTooltip />} />
                <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Income"  fill="#10b981" radius={[3,3,0,0]} maxBarSize={22} />
                <Bar dataKey="Expense" fill="#ef4444" radius={[3,3,0,0]} maxBarSize={22} />
                <Bar dataKey="Net"     fill="#3b82f6" radius={[3,3,0,0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card padding={0}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                  {['Month', 'Income', 'Expense', 'Net', 'Savings Rate'].map(h => (
                    <th key={h} style={{ padding: '10px 20px', textAlign: 'left', fontWeight: 700, fontSize: 11, color: 'var(--muted-foreground)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {plData.map((row, i) => {
                  const rate = Math.round((row.Net / row.Income) * 100);
                  return (
                    <tr key={i} className="tr-hover" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '11px 20px', fontWeight: 600, color: 'var(--foreground)' }}>{row.month} 2026</td>
                      <td style={{ padding: '11px 20px', fontFamily: "'JetBrains Mono'", fontWeight: 700, color: 'var(--primary)' }}>+${row.Income.toLocaleString()}</td>
                      <td style={{ padding: '11px 20px', fontFamily: "'JetBrains Mono'", fontWeight: 700, color: 'var(--red)' }}>-${row.Expense.toLocaleString()}</td>
                      <td style={{ padding: '11px 20px', fontFamily: "'JetBrains Mono'", fontWeight: 700, color: '#3b82f6' }}>+${row.Net.toLocaleString()}</td>
                      <td style={{ padding: '11px 20px' }}>
                        <span className={`chip ${rate >= 30 ? 'chip-emerald' : rate >= 20 ? 'chip-blue' : 'chip-orange'}`}>{rate}%</span>
                      </td>
                    </tr>
                  );
                })}
                <tr style={{ background: 'var(--muted)', borderTop: '2px solid var(--border)' }}>
                  <td style={{ padding: '12px 20px', fontWeight: 800, fontSize: 13, color: 'var(--foreground)' }}>Total</td>
                  <td style={{ padding: '12px 20px', fontFamily: "'JetBrains Mono'", fontWeight: 800, color: 'var(--primary)' }}>+${plData.reduce((s,r)=>s+r.Income,0).toLocaleString()}</td>
                  <td style={{ padding: '12px 20px', fontFamily: "'JetBrains Mono'", fontWeight: 800, color: 'var(--red)' }}>-${plData.reduce((s,r)=>s+r.Expense,0).toLocaleString()}</td>
                  <td style={{ padding: '12px 20px', fontFamily: "'JetBrains Mono'", fontWeight: 800, color: '#3b82f6' }}>+${plData.reduce((s,r)=>s+r.Net,0).toLocaleString()}</td>
                  <td style={{ padding: '12px 20px' }}>
                    <span className="chip chip-emerald">{Math.round(plData.reduce((s,r)=>s+r.Net,0)/plData.reduce((s,r)=>s+r.Income,0)*100)}%</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {active !== 'pl' && (
        <Card>
          <div style={{ padding: '60px 0', textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>{TYPES.find(t => t.id === active)?.icon}</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--foreground)', marginBottom: 6 }}>
              {TYPES.find(t => t.id === active)?.label} Report
            </div>
            <div style={{ fontSize: 13, color: 'var(--muted-foreground)', marginBottom: 20 }}>
              Select a date range and filters to generate this report.
            </div>
            <button className="btn-primary">Generate Report</button>
          </div>
        </Card>
      )}
    </div>
  );
};

export default Reports;
