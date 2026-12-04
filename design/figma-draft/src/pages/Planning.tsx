import { type FC, useState } from 'react';
import { Plus, Star } from 'lucide-react';
import { Card, SectionHeader, ProgressBar, TabBar } from '../components/ui';
import { GOALS } from '../data/mockData';

const WISHLIST = [
  { id: 1, name: 'MacBook Pro M4', priority: 'high',   budget: 2499, saved: 1200, date: 'Sep 2026', cat: '💻', status: 'in-progress', color: '#3b82f6'  },
  { id: 2, name: 'Standing Desk',  priority: 'medium', budget:  800, saved:  800, date: 'Aug 2026', cat: '🪑', status: 'ready',       color: '#10b981'  },
  { id: 3, name: 'DSLR Camera',    priority: 'low',    budget: 1800, saved:  400, date: 'Jan 2027', cat: '📷', status: 'planning',    color: '#8b5cf6'  },
  { id: 4, name: 'Japan Trip',     priority: 'high',   budget: 6000, saved: 3240, date: 'Mar 2027', cat: '🗾', status: 'in-progress', color: '#f97316'  },
  { id: 5, name: 'Home Gym',       priority: 'medium', budget: 3000, saved:    0, date: 'Jun 2027', cat: '🏋️', status: 'planning',    color: '#64748b'  },
];

const PRIO_COLOR: Record<string, string> = { high: 'var(--red)', medium: 'var(--orange)', low: '#3b82f6' };
const STATUS_CHIP: Record<string, string> = { ready: 'chip-emerald', 'in-progress': 'chip-blue', planning: 'chip-slate' };

const Planning: FC = () => {
  const [tab, setTab] = useState('Wishlist');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader title="Planning" subtitle="Future purchases and savings goals"
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <TabBar tabs={['Wishlist', 'Goals']} active={tab} onChange={setTab} />
            <button className="btn-primary"><Plus size={13} /> Add Item</button>
          </div>
        }
      />

      {tab === 'Wishlist' ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {WISHLIST.map(item => {
            const pct = Math.min(Math.round((item.saved / item.budget) * 100), 100);
            const pcolor = PRIO_COLOR[item.priority];
            return (
              <div key={item.id} className="card-base card-hover" style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 42, height: 42, borderRadius: 12, background: item.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                      {item.cat}
                    </div>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--foreground)' }}>{item.name}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3 }}>
                        <Star size={10} fill={pcolor} style={{ color: pcolor }} />
                        <span style={{ fontSize: 11, color: pcolor, fontWeight: 600, textTransform: 'capitalize' }}>{item.priority}</span>
                      </div>
                    </div>
                  </div>
                  <span className={`chip ${STATUS_CHIP[item.status]}`}>{item.status.replace('-', ' ')}</span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 10 }}>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginBottom: 2 }}>Saved</div>
                    <div style={{ fontSize: 20, fontFamily: "'JetBrains Mono'", fontWeight: 700, color: item.color, letterSpacing: '-0.03em' }}>
                      ${item.saved.toLocaleString()}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginBottom: 2 }}>Target</div>
                    <div style={{ fontSize: 20, fontFamily: "'JetBrains Mono'", fontWeight: 700, color: 'var(--foreground)', letterSpacing: '-0.03em' }}>
                      ${item.budget.toLocaleString()}
                    </div>
                  </div>
                </div>

                <ProgressBar value={item.saved} max={item.budget} color={item.status === 'ready' ? 'var(--primary)' : item.color} size="md" />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 11 }}>
                  <span style={{ color: item.color, fontWeight: 600 }}>{pct}% funded</span>
                  <span style={{ color: 'var(--muted-foreground)' }}>🗓 {item.date}</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {GOALS.map(goal => {
            const pct = Math.round((goal.current / goal.target) * 100);
            const left = goal.target - goal.current;
            return (
              <div key={goal.id} className="card-base card-hover" style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div style={{ width: 46, height: 46, borderRadius: 13, background: goal.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>
                    {goal.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--foreground)' }}>{goal.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 2 }}>Target: {goal.deadline}</div>
                  </div>
                  <div style={{ fontSize: 26, fontFamily: "'JetBrains Mono'", fontWeight: 800, color: goal.color, letterSpacing: '-0.04em' }}>
                    {pct}%
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 14 }}>
                  {[
                    { l: 'Saved',  v: `$${goal.current.toLocaleString()}`, c: goal.color   },
                    { l: 'Left',   v: `$${left.toLocaleString()}`,         c: 'var(--muted-foreground)' },
                    { l: 'Target', v: `$${goal.target.toLocaleString()}`,  c: 'var(--foreground)' },
                  ].map(f => (
                    <div key={f.l} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--muted)', textAlign: 'center' }}>
                      <div style={{ fontSize: 10, color: 'var(--muted-foreground)', fontWeight: 600, marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{f.l}</div>
                      <div style={{ fontSize: 13, fontFamily: "'JetBrains Mono'", fontWeight: 700, color: f.c }}>{f.v}</div>
                    </div>
                  ))}
                </div>

                <ProgressBar value={goal.current} max={goal.target} color={goal.color} size="lg" />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Planning;
