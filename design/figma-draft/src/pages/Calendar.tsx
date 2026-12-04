import { type FC, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, SectionHeader } from '../components/ui';
import { CAL_EVENTS } from '../data/mockData';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const Calendar: FC = () => {
  const [sel, setSel] = useState<number | null>(29);
  const startDay = 3; // July 2026 starts Wednesday
  const cells = Array.from({ length: startDay + 31 }, (_, i) => i < startDay ? null : i - startDay + 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader title="Calendar" subtitle="July 2026 · Bills, recurring, and financial events"
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            {[
              { l: '💚 Income', c: 'var(--primary-subtle)', t: 'var(--primary-dark)' },
              { l: '🔴 Bills',  c: 'var(--red-lt)',          t: 'var(--red-dk)'       },
              { l: '🔵 Subs',   c: 'var(--blue-lt)',         t: 'var(--blue-dk)'      },
              { l: '💜 Debt',   c: 'var(--purple-lt)',       t: 'var(--purple-dk)'    },
            ].map(l => (
              <span key={l.l} style={{ padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600, background: l.c, color: l.t }}>{l.l}</span>
            ))}
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button className="btn-ghost" style={{ padding: '5px 8px' }}><ChevronLeft size={14} /></button>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)', padding: '0 8px' }}>July 2026</span>
              <button className="btn-ghost" style={{ padding: '5px 8px' }}><ChevronRight size={14} /></button>
            </div>
          </div>
        }
      />

      <Card padding={0}>
        {/* Day headers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', background: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
          {DAYS.map(d => (
            <div key={d} style={{ padding: '10px 0', textAlign: 'center', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              {d}
            </div>
          ))}
        </div>
        {/* Days grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
          {cells.map((day, i) => {
            const events = day ? CAL_EVENTS[day] || [] : [];
            const isToday = day === 29;
            const isSel   = day === sel;
            const isWeekend = i % 7 === 0 || i % 7 === 6;
            return (
              <div key={i}
                onClick={() => day && setSel(day === sel ? null : day)}
                style={{
                  minHeight: 92, padding: 8,
                  borderRight: (i + 1) % 7 !== 0 ? '1px solid var(--border-subtle)' : 'none',
                  borderBottom: i < cells.length - 7 ? '1px solid var(--border-subtle)' : 'none',
                  cursor: day ? 'pointer' : 'default',
                  background: isSel ? 'var(--primary-subtle)' : isWeekend && day ? 'var(--subtle)' : 'transparent',
                  transition: 'background 0.1s',
                }}
              >
                {day && (
                  <>
                    <div style={{
                      width: 28, height: 28, borderRadius: '50%', display: 'flex',
                      alignItems: 'center', justifyContent: 'center', marginBottom: 4,
                      background: isToday ? 'var(--primary)' : 'transparent',
                      fontSize: 13, fontWeight: isToday ? 700 : 400,
                      color: isToday ? 'white' : 'var(--foreground)',
                    }}>
                      {day}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {events.map((ev, ei) => (
                        <div key={ei} style={{
                          fontSize: 10, padding: '2px 5px', borderRadius: 4, fontWeight: 600,
                          background: ev.color + '22', color: ev.color,
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>
                          {ev.label}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Selected day detail */}
      {sel && CAL_EVENTS[sel] && (
        <Card>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 14 }}>
            July {sel}, 2026
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {CAL_EVENTS[sel].map((ev, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 10,
                background: ev.color + '10', border: `1px solid ${ev.color}30`,
              }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: ev.color, flexShrink: 0 }} />
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)', flex: 1 }}>{ev.label}</span>
                <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: 11, fontWeight: 600, background: ev.color + '22', color: ev.color, textTransform: 'capitalize' }}>
                  {ev.type}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

export default Calendar;
