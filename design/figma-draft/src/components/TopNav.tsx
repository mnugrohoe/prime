import { type FC, useState } from 'react';
import { Search, Plus, Bell, ChevronDown, Moon, Sun, Command, X, Check } from 'lucide-react';

interface Props {
  darkMode: boolean;
  onToggleDark: () => void;
  onOpenCmd: () => void;
  onAddTx: () => void;
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const TopNav: FC<Props> = ({ darkMode, onToggleDark, onOpenCmd, onAddTx }) => {
  const [showNotif, setShowNotif]     = useState(false);
  const [showCurrency, setShowCurrency] = useState(false);
  const [showMonth, setShowMonth]     = useState(false);
  const [currency, setCurrency]        = useState('USD');
  const [month, setMonth]              = useState('Jul 2026');

  const NOTIFS = [
    { icon: '⚠️', title: 'Water Pump maintenance overdue 26d', time: '2m ago', read: false },
    { icon: '🔧', title: 'AC Living Room service in 7 days',   time: '1h ago', read: false },
    { icon: '📋', title: 'Washing Machine warranty expires Aug 5', time: '3h ago', read: false },
    { icon: '💸', title: 'Budget 77% used this month',         time: '6h ago', read: true  },
    { icon: '✅', title: 'Deep Clean task completed',          time: '1d ago', read: true  },
  ];

  return (
    <header style={{
      height: 56, display: 'flex', alignItems: 'center', gap: 8,
      padding: '0 20px', flexShrink: 0,
      background: 'var(--card)', borderBottom: '1px solid var(--border)',
    }}>
      {/* Search */}
      <button
        onClick={onOpenCmd}
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '6px 12px', borderRadius: 8, flex: 1, maxWidth: 320,
          background: 'var(--muted)', border: '1px solid var(--border)',
          cursor: 'pointer', color: 'var(--muted-foreground)', fontSize: 13,
          transition: 'border-color 0.15s',
        }}
      >
        <Search size={13} />
        <span style={{ flex: 1, textAlign: 'left' }}>Search…</span>
        <span style={{
          display: 'flex', alignItems: 'center', gap: 2, fontSize: 11,
          padding: '1px 5px', borderRadius: 4,
          background: 'var(--card)', border: '1px solid var(--border)',
          color: 'var(--muted-foreground)',
        }}>
          <Command size={9} />K
        </span>
      </button>

      <div style={{ flex: 1 }} />

      {/* Month picker */}
      <div style={{ position: 'relative' }}>
        <button
          onClick={() => { setShowMonth(!showMonth); setShowCurrency(false); setShowNotif(false); }}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 10px', borderRadius: 8, cursor: 'pointer',
            background: 'var(--muted)', border: '1px solid var(--border)',
            color: 'var(--foreground)', fontSize: 13, fontWeight: 500,
          }}
        >
          {month}
          <ChevronDown size={13} style={{ color: 'var(--muted-foreground)' }} />
        </button>
        {showMonth && (
          <div className="anim-slide-dn" style={{
            position: 'absolute', top: '100%', right: 0, marginTop: 6,
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 10, boxShadow: 'var(--shadow-lg)',
            padding: 8, width: 200, zIndex: 100,
          }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 2 }}>
              {MONTHS.map(m => {
                const label = `${m} 2026`;
                const active = label === month;
                return (
                  <button key={m} onClick={() => { setMonth(label); setShowMonth(false); }}
                    style={{
                      padding: '6px 0', borderRadius: 6, fontSize: 12, fontWeight: 500,
                      textAlign: 'center', cursor: 'pointer',
                      background: active ? 'var(--primary-subtle)' : 'transparent',
                      color: active ? 'var(--primary-vivid)' : 'var(--foreground)',
                      border: 'none',
                    }}>
                    {m}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Currency */}
      <div style={{ position: 'relative' }}>
        <button
          onClick={() => { setShowCurrency(!showCurrency); setShowMonth(false); setShowNotif(false); }}
          style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '6px 10px', borderRadius: 8, cursor: 'pointer',
            background: 'var(--muted)', border: '1px solid var(--border)',
            color: 'var(--foreground)', fontSize: 13, fontWeight: 600,
            fontFamily: "'JetBrains Mono', monospace",
          }}
        >
          {currency}
          <ChevronDown size={12} style={{ color: 'var(--muted-foreground)' }} />
        </button>
        {showCurrency && (
          <div className="anim-slide-dn" style={{
            position: 'absolute', top: '100%', right: 0, marginTop: 6,
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 10, boxShadow: 'var(--shadow-lg)',
            padding: 6, width: 130, zIndex: 100,
          }}>
            {['USD', 'EUR', 'GBP', 'JPY', 'CAD'].map(c => (
              <button key={c} onClick={() => { setCurrency(c); setShowCurrency(false); }}
                style={{
                  width: '100%', padding: '7px 10px', borderRadius: 6,
                  display: 'flex', alignItems: 'center', gap: 8,
                  background: currency === c ? 'var(--primary-subtle)' : 'transparent',
                  color: currency === c ? 'var(--primary-vivid)' : 'var(--foreground)',
                  fontSize: 13, fontWeight: 500, cursor: 'pointer', border: 'none',
                  fontFamily: "'JetBrains Mono', monospace",
                }}>
                {currency === c && <Check size={12} />}
                {currency !== c && <span style={{ width: 12 }} />}
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Add transaction */}
      <button className="btn-primary" onClick={onAddTx}>
        <Plus size={14} /> Add
      </button>

      {/* Notifications */}
      <div style={{ position: 'relative' }}>
        <button
          onClick={() => { setShowNotif(!showNotif); setShowCurrency(false); setShowMonth(false); }}
          style={{
            width: 36, height: 36, borderRadius: 8, display: 'flex',
            alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
            background: 'transparent', border: '1px solid var(--border)',
            color: 'var(--muted-foreground)', position: 'relative', transition: 'all 0.15s',
          }}
        >
          <Bell size={15} />
          <span style={{
            position: 'absolute', top: 7, right: 7, width: 7, height: 7,
            borderRadius: '50%', background: 'var(--red)',
            border: '1.5px solid var(--card)',
          }} />
        </button>
        {showNotif && (
          <div className="anim-slide-dn" style={{
            position: 'absolute', top: '100%', right: 0, marginTop: 6,
            background: 'var(--card)', border: '1px solid var(--border)',
            borderRadius: 12, boxShadow: 'var(--shadow-xl)',
            width: 300, zIndex: 100, overflow: 'hidden',
          }}>
            <div style={{
              padding: '12px 14px', display: 'flex', alignItems: 'center',
              justifyContent: 'space-between', borderBottom: '1px solid var(--border)',
            }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)' }}>Notifications</span>
              <span className="chip chip-red">3 new</span>
            </div>
            {NOTIFS.map((n, i) => (
              <div key={i} style={{
                padding: '10px 14px', display: 'flex', gap: 10,
                borderBottom: i < NOTIFS.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                opacity: n.read ? 0.6 : 1, cursor: 'pointer',
                transition: 'background 0.1s',
              }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>{n.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--foreground)' }}>{n.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 2 }}>{n.time}</div>
                </div>
                {!n.read && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--primary)', marginTop: 4, flexShrink: 0 }} />}
              </div>
            ))}
            <div style={{ padding: '8px 14px', borderTop: '1px solid var(--border)' }}>
              <button style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 500, background: 'none', border: 'none', cursor: 'pointer' }}>
                Mark all as read
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Dark mode */}
      <button
        onClick={onToggleDark}
        style={{
          width: 36, height: 36, borderRadius: 8, display: 'flex',
          alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
          background: 'transparent', border: '1px solid var(--border)',
          color: 'var(--muted-foreground)', transition: 'all 0.15s',
        }}
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
      </button>

      {/* User avatar */}
      <button style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '4px 4px', borderRadius: 8, cursor: 'pointer',
        background: 'transparent', border: 'none',
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 700, color: 'white',
        }}>AC</div>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--foreground)', lineHeight: 1.2 }}>Alex Chen</div>
          <div style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>Family Plan</div>
        </div>
        <ChevronDown size={12} style={{ color: 'var(--muted-foreground)' }} />
      </button>

      {/* Backdrop for dropdowns */}
      {(showNotif || showCurrency || showMonth) && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 90 }}
          onClick={() => { setShowNotif(false); setShowCurrency(false); setShowMonth(false); }}
        />
      )}
    </header>
  );
};

export default TopNav;
