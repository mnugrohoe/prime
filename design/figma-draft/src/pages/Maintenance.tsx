import { type FC, useState } from 'react';
import { Plus, Wrench, AlertTriangle, Clock, CheckCircle } from 'lucide-react';
import { Card, SectionHeader, StatPill, TabBar } from '../components/ui';
import { MAINTENANCE_SCHEDULE, ASSET_PARTS } from '../data/mockData';

const STATUS_CHIP: Record<string, string> = {
  Overdue:   'chip-red',
  Upcoming:  'chip-orange',
  Scheduled: 'chip-blue',
  Completed: 'chip-emerald',
};

const PRIORITY_COLOR: Record<string, string> = {
  High:   'var(--red)',
  Medium: 'var(--orange)',
  Low:    '#3b82f6',
};

const Maintenance: FC = () => {
  const [tab, setTab] = useState('Schedule');

  const overdue  = MAINTENANCE_SCHEDULE.filter(m => m.status === 'Overdue').length;
  const upcoming = MAINTENANCE_SCHEDULE.filter(m => m.status === 'Upcoming').length;
  const totalCost = MAINTENANCE_SCHEDULE.reduce((s, m) => s + m.estimatedCost, 0);

  const overdueparts = ASSET_PARTS.filter(p => p.status === 'Overdue').length;
  const dueParts     = ASSET_PARTS.filter(p => p.status === 'Due').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader
        title="Maintenance"
        subtitle="Asset service schedules and part replacement tracking"
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <TabBar tabs={['Schedule', 'Parts']} active={tab} onChange={setTab} />
            <button className="btn-primary"><Plus size={13} /> Add Schedule</button>
          </div>
        }
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
        <StatPill label="Overdue"        value={String(overdue)}   color="var(--red)"     bg="var(--red-lt)"     />
        <StatPill label="Upcoming 30d"   value={String(upcoming)}  color="var(--orange)"  bg="var(--orange-lt)"  />
        <StatPill label="Est. Cost"      value={`$${totalCost.toLocaleString()}`} color="var(--primary)" bg="var(--primary-subtle)" />
        <StatPill label="Parts Due/Overdue" value={String(overdueparts + dueParts)} color="#8b5cf6" bg="var(--purple-lt)" />
      </div>

      {tab === 'Schedule' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Overdue alert */}
          {overdue > 0 && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 16px', borderRadius: 12, background: 'var(--red-lt)', border: '1px solid var(--red)33' }}>
              <AlertTriangle size={18} style={{ color: 'var(--red)', flexShrink: 0, marginTop: 1 }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--red)' }}>{overdue} maintenance overdue</div>
                <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>
                  Overdue maintenance can shorten asset lifespan and void warranties. Address these urgently.
                </div>
              </div>
            </div>
          )}

          <Card padding={0}>
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>All Maintenance Schedules</div>
              <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{MAINTENANCE_SCHEDULE.length} records</span>
            </div>
            {MAINTENANCE_SCHEDULE.map((item, i) => (
              <div key={item.id} style={{
                display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px',
                borderBottom: i < MAINTENANCE_SCHEDULE.length - 1 ? '1px solid var(--border-subtle)' : 'none',
              }} className="tr-hover">
                {/* Icon */}
                <div style={{ width: 40, height: 40, borderRadius: 10, background: item.status === 'Overdue' ? 'var(--red-lt)' : item.status === 'Upcoming' ? 'var(--orange-lt)' : 'var(--primary-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {item.status === 'Overdue'  ? <AlertTriangle size={18} style={{ color: 'var(--red)' }}     /> :
                   item.status === 'Upcoming' ? <Clock         size={18} style={{ color: 'var(--orange)' }}  /> :
                                                <CheckCircle   size={18} style={{ color: 'var(--primary)' }} />}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--foreground)' }}>{item.assetName}</div>
                    <span className={`chip ${STATUS_CHIP[item.status] ?? 'chip-slate'}`}>{item.status}</span>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: PRIORITY_COLOR[item.priority], display: 'inline-block' }} title={item.priority} />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
                    {item.type} · {item.vendor}
                    {item.interval && ` · Every ${item.interval}`}
                  </div>
                </div>

                <div style={{ textAlign: 'right', minWidth: 100 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: item.daysUntil < 0 ? 'var(--red)' : item.daysUntil <= 14 ? 'var(--orange)' : 'var(--foreground)' }}>
                    {item.daysUntil < 0 ? `${Math.abs(item.daysUntil)}d overdue` : `In ${item.daysUntil}d`}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 2 }}>{item.nextDate}</div>
                </div>

                <div style={{ textAlign: 'right', minWidth: 80 }}>
                  <div style={{ fontSize: 13, fontFamily: "'JetBrains Mono'", fontWeight: 700, color: 'var(--foreground)' }}>
                    ${item.estimatedCost.toLocaleString()}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>est.</div>
                </div>

                <button className="btn-ghost" style={{ fontSize: 12, padding: '5px 10px' }}>
                  <Wrench size={12} /> Schedule
                </button>
              </div>
            ))}
          </Card>
        </div>
      )}

      {tab === 'Parts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {ASSET_PARTS.map(part => {
              const isOverdue = part.status === 'Overdue';
              const isDue     = part.status === 'Due';
              const borderColor = isOverdue ? 'var(--red)' : isDue ? 'var(--orange)' : 'var(--border)';
              return (
                <div key={part.id} className="card-base" style={{ padding: 18, borderTop: `3px solid ${borderColor}` }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--foreground)', marginBottom: 3 }}>{part.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{part.assetName}</div>
                    </div>
                    <span className={`chip ${STATUS_CHIP[part.status] ?? 'chip-slate'}`}>{part.status}</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
                    {[
                      { l: 'Last Replaced', v: part.lastReplacement },
                      { l: 'Next Due',      v: part.nextReplacement },
                      { l: 'Condition',     v: part.condition },
                      { l: 'Est. Price',    v: `$${part.estimatedPrice}` },
                    ].map(f => (
                      <div key={f.l} style={{ background: 'var(--muted)', borderRadius: 8, padding: '8px 10px' }}>
                        <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>{f.l}</div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--foreground)' }}>{f.v}</div>
                      </div>
                    ))}
                  </div>

                  <div style={{ fontSize: 12, fontWeight: 600, color: isOverdue ? 'var(--red)' : isDue ? 'var(--orange)' : 'var(--muted-foreground)' }}>
                    {part.daysUntil < 0 ? `⚠ Overdue by ${Math.abs(part.daysUntil)} days` : `Due in ${part.daysUntil} days`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default Maintenance;
