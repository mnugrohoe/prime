import { type FC } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { Card, SectionHeader, ProgressBar } from '../components/ui';
import { CATEGORIES } from '../data/mockData';

const Categories: FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <SectionHeader title="Categories" subtitle="Manage spending categories and budgets"
      action={<button className="btn-primary"><Plus size={13} /> New Category</button>}
    />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
      {CATEGORIES.map(cat => {
        const pct = cat.budget > 0 ? Math.min(Math.round((cat.spent / cat.budget) * 100), 100) : 0;
        const over = cat.spent > cat.budget;
        const color = over ? 'var(--red)' : pct > 80 ? 'var(--orange)' : 'var(--primary)';
        return (
          <div key={cat.id} className="card-base card-hover" style={{ padding: 18, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: cat.color, borderRadius: '12px 12px 0 0' }} />
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 40, height: 40, borderRadius: 11, background: cat.color + '1a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
                  {cat.icon}
                </div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--foreground)' }}>{cat.name}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: cat.color }} />
                    <span style={{ fontSize: 10, fontFamily: "'JetBrains Mono'", color: 'var(--muted-foreground)' }}>{cat.color}</span>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 2 }}>
                <button style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid var(--border)', background: 'var(--muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted-foreground)' }}>
                  <Edit2 size={11} />
                </button>
                <button style={{ width: 28, height: 28, borderRadius: 7, border: '1px solid var(--border)', background: 'var(--muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--red)' }}>
                  <Trash2 size={11} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 10 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginBottom: 2 }}>Spent</div>
                <div style={{ fontSize: 20, fontFamily: "'JetBrains Mono'", fontWeight: 700, color, letterSpacing: '-0.03em' }}>
                  ${cat.spent.toLocaleString()}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginBottom: 2 }}>Budget</div>
                <div style={{ fontSize: 20, fontFamily: "'JetBrains Mono'", fontWeight: 700, color: 'var(--muted-foreground)', letterSpacing: '-0.03em' }}>
                  ${cat.budget.toLocaleString()}
                </div>
              </div>
            </div>

            {cat.budget > 0 && (
              <>
                <ProgressBar value={cat.spent} max={cat.budget} color={color} size="md" />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color }}>{pct}% used</span>
                  {over && <span className="chip chip-red">Over budget</span>}
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  </div>
);

export default Categories;
