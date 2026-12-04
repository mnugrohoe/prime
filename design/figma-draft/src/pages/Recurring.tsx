import { type FC, useState } from 'react';
import { Play, Pause, SkipForward, Plus } from 'lucide-react';
import { Card, SectionHeader, StatPill } from '../components/ui';
import { RECURRING, CATEGORIES } from '../data/mockData';

const Recurring: FC = () => {
  const [items, setItems] = useState(RECURRING);
  const toggle = (id: number) => setItems(p => p.map(r => r.id === id ? { ...r, status: r.status === 'active' ? 'paused' : 'active' } : r));

  const activeTotal = items.filter(r => r.status === 'active').reduce((s,r) => s + r.amount, 0);
  const pausedTotal = items.filter(r => r.status === 'paused').reduce((s,r) => s + r.amount, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader title="Recurring Transactions" subtitle="Subscriptions, bills, and auto-payments"
        action={<button className="btn-primary"><Plus size={13} /> Add Recurring</button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        <StatPill label="Monthly Active" value={`$${activeTotal.toFixed(2)}`}           color="var(--primary)" bg="var(--primary-subtle)" />
        <StatPill label="Monthly Paused" value={`$${pausedTotal.toFixed(2)}`}           color="var(--orange)"  bg="var(--orange-lt)"      />
        <StatPill label="Yearly Active"  value={`$${(activeTotal * 12).toFixed(0)}`}    color="#3b82f6"        bg="var(--blue-lt)"         />
      </div>

      {/* Due calendar */}
      <Card>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 14 }}>Due This Month</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map(day => {
            const pay = items.find(r => r.due === day && r.status === 'active');
            return (
              <div key={day}
                title={pay ? `${pay.name} · $${pay.amount}` : undefined}
                style={{
                  aspectRatio: '1', borderRadius: 8, display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center', cursor: pay ? 'pointer' : 'default',
                  background: pay ? 'var(--primary-subtle)' : 'var(--muted)',
                  border: `1px solid ${pay ? 'var(--primary)' : 'var(--border-subtle)'}`,
                  fontSize: 11, fontWeight: pay ? 700 : 400,
                  color: pay ? 'var(--primary-vivid)' : 'var(--muted-foreground)',
                  transition: 'all 0.15s',
                }}>
                {day}
                {pay && <span style={{ fontSize: 10, marginTop: 1 }}>{pay.icon}</span>}
              </div>
            );
          })}
        </div>
      </Card>

      {/* List */}
      <Card padding={0}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>All Recurring</div>
          <div style={{ display: 'flex', gap: 6 }}>
            <span className="chip chip-emerald">{items.filter(r => r.status === 'active').length} active</span>
            <span className="chip chip-orange">{items.filter(r => r.status === 'paused').length} paused</span>
          </div>
        </div>
        {items.map((item, i) => {
          const cat    = CATEGORIES.find(c => c.id === item.category);
          const paused = item.status === 'paused';
          return (
            <div key={item.id} style={{
              display: 'flex', alignItems: 'center', gap: 14, padding: '13px 18px',
              borderBottom: i < items.length - 1 ? '1px solid var(--border-subtle)' : 'none',
              opacity: paused ? 0.55 : 1, transition: 'opacity 0.2s',
            }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: cat ? cat.color + '18' : 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>
                {item.icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)' }}>{item.name}</div>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 2 }}>
                  Due on the {item.due}th · {cat?.name || item.category}
                </div>
              </div>
              <div style={{ textAlign: 'right', marginRight: 12 }}>
                <div style={{ fontSize: 15, fontFamily: "'JetBrains Mono'", fontWeight: 700, color: 'var(--foreground)' }}>
                  ${item.amount.toFixed(2)}
                </div>
                <div style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>/ month</div>
              </div>
              <span className={`chip ${paused ? 'chip-orange' : 'chip-emerald'}`}>{paused ? 'Paused' : 'Active'}</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button onClick={() => toggle(item.id)}
                  style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--card)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: paused ? 'var(--primary)' : 'var(--orange)', transition: 'all 0.15s' }}>
                  {paused ? <Play size={13} /> : <Pause size={13} />}
                </button>
                <button style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--card)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted-foreground)', transition: 'all 0.15s' }}>
                  <SkipForward size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </Card>
    </div>
  );
};

export default Recurring;
