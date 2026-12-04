'use client';

// Adapted for Prime: runs inside Next.js at /design/draft (DESIGN.md §0). Styles are scoped to .figma-draft
// in draft.css, colors come from Prime's tokens, and dark mode uses the app's theme (next-themes).
import React, { useState, useEffect, type FC } from 'react';
import { useTheme } from 'next-themes';
import './draft.css';
import Sidebar from './components/Sidebar';
import TopNav from './components/TopNav';
import Dashboard    from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Accounts     from './pages/Accounts';
import Budget       from './pages/Budget';
import Analytics    from './pages/Analytics';
import Recurring    from './pages/Recurring';
import Calendar     from './pages/Calendar';
import Reports      from './pages/Reports';
import Settings     from './pages/Settings';
import Assets       from './pages/Assets';
import Maintenance  from './pages/Maintenance';
import HomeTasks    from './pages/HomeTasks';
import Vendors      from './pages/Vendors';
import { Plus } from 'lucide-react';

// ── Command palette items ─────────────────────────────────────────────
const CMD = [
  { label: 'Go to Dashboard',      page: 'dashboard',    icon: '🏠', group: 'Navigate' },
  { label: 'Go to Budget',         page: 'budget',       icon: '🎯', group: 'Navigate' },
  { label: 'Go to Expenses',       page: 'transactions', icon: '↕️', group: 'Navigate' },
  { label: 'Go to Assets',         page: 'assets',       icon: '📦', group: 'Navigate' },
  { label: 'Go to Maintenance',    page: 'maintenance',  icon: '🔧', group: 'Navigate' },
  { label: 'Go to Home Tasks',     page: 'hometasks',    icon: '✅', group: 'Navigate' },
  { label: 'Go to Important Dates',page: 'calendar',     icon: '📅', group: 'Navigate' },
  { label: 'Go to Vendors',        page: 'vendors',      icon: '👥', group: 'Navigate' },
  { label: 'Go to Analytics',      page: 'analytics',    icon: '📊', group: 'Navigate' },
  { label: 'Go to Reports',        page: 'reports',      icon: '📄', group: 'Navigate' },
  { label: 'Go to Settings',       page: 'settings',     icon: '⚙️', group: 'Navigate' },
  { label: 'Add Expense',          page: null,           icon: '➕', group: 'Actions'  },
  { label: 'Add Asset',            page: null,           icon: '📦', group: 'Actions'  },
  { label: 'Add Task',             page: null,           icon: '✅', group: 'Actions'  },
  { label: 'Export CSV',           page: null,           icon: '📥', group: 'Actions'  },
  { label: 'Toggle Dark Mode',     page: null,           icon: '🌙', group: 'Actions'  },
];

// ── Quick Add modal ───────────────────────────────────────────────────
const QuickAdd: FC<{ onClose: () => void; onSave: () => void }> = ({ onClose, onSave }) => (
  <div style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    onClick={onClose}>
    <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)' }} />
    <div className="glass anim-slide-up" onClick={e => e.stopPropagation()}
      style={{ position: 'relative', width: 420, borderRadius: 20, padding: 28, border: '1px solid var(--border)', boxShadow: 'var(--shadow-xl)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--foreground)' }}>Quick Add</div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)', fontSize: 18, lineHeight: 1 }}>×</button>
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {['Expense', 'Income', 'Asset', 'Task'].map(t => (
          <button key={t} style={{ flex: 1, padding: '8px 0', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer', border: '1px solid var(--border)', background: t === 'Expense' ? 'var(--primary-subtle)' : 'var(--card)', color: t === 'Expense' ? 'var(--primary-vivid)' : 'var(--muted-foreground)', transition: 'all 0.15s' }}>
            {t}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {['Description', 'Amount', 'Category', 'Date'].map(f => (
          <div key={f}>
            <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{f}</label>
            <input className="input-base" placeholder={`Enter ${f.toLowerCase()}…`} style={{ background: 'var(--muted)' }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
        <button onClick={onClose} className="btn-ghost" style={{ flex: 1, justifyContent: 'center' }}>Cancel</button>
        <button onClick={() => { onSave(); onClose(); }} className="btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
          <Plus size={14} /> Save
        </button>
      </div>
    </div>
  </div>
);

// ── Toast ─────────────────────────────────────────────────────────────
const Toast: FC<{ msg: string; type: 'success' | 'error' }> = ({ msg, type }) => (
  <div className="anim-slide-up" style={{
    position: 'fixed', bottom: 24, right: 24, zIndex: 300,
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '12px 18px', borderRadius: 12,
    background: type === 'success' ? 'var(--primary)' : 'var(--red)',
    color: 'white', fontSize: 13, fontWeight: 600,
    boxShadow: 'var(--shadow-xl)',
  }}>
    {type === 'success' ? '✓' : '✗'} {msg}
  </div>
);

// ── App ───────────────────────────────────────────────────────────────
export default function App() {
  const [page,      setPage]      = useState('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const darkMode = resolvedTheme === 'dark';
  const setDarkMode = (next: (d: boolean) => boolean) => setTheme(next(darkMode) ? 'dark' : 'light');
  const [cmdOpen,   setCmdOpen]   = useState(false);
  const [cmdQuery,  setCmdQuery]  = useState('');
  const [cmdIdx,    setCmdIdx]    = useState(0);
  const [addOpen,   setAddOpen]   = useState(false);
  const [toast,     setToast]     = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setCmdOpen(true); setCmdQuery(''); setCmdIdx(0); }
      if (e.key === 'Escape') { setCmdOpen(false); setAddOpen(false); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const filtered = CMD.filter(c => c.label.toLowerCase().includes(cmdQuery.toLowerCase()));

  const execCmd = (item: typeof CMD[0]) => {
    setCmdOpen(false);
    if (item.page) { setPage(item.page); return; }
    if (item.label === 'Toggle Dark Mode') { setDarkMode(d => !d); return; }
    if (item.label === 'Add Expense')  { setAddOpen(true); return; }
    showToast(`${item.label} initiated`, 'success');
  };

  const pages: Record<string, React.ReactElement> = {
    dashboard:    <Dashboard    onNav={setPage} />,
    transactions: <Transactions />,
    accounts:     <Accounts />,
    budget:       <Budget />,
    recurring:    <Recurring />,
    analytics:    <Analytics />,
    reports:      <Reports />,
    calendar:     <Calendar />,
    assets:       <Assets />,
    maintenance:  <Maintenance />,
    hometasks:    <HomeTasks />,
    vendors:      <Vendors />,
    settings:     <Settings />,
  };

  return (
    <div className="figma-draft" style={{ display: 'flex', overflow: 'hidden', background: 'var(--background)' }}>
      <Sidebar active={page} onNav={setPage} collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <TopNav
          darkMode={darkMode}
          onToggleDark={() => setDarkMode(d => !d)}
          onOpenCmd={() => { setCmdOpen(true); setCmdQuery(''); setCmdIdx(0); }}
          onAddTx={() => setAddOpen(true)}
        />
        <main style={{ flex: 1, overflowY: 'auto', padding: '24px', paddingBottom: 40 }}>
          <div className="anim-fade-up">
            {pages[page] || <Dashboard onNav={setPage} />}
          </div>
        </main>
      </div>

      {/* ── Command Palette ─────────────────────────────────────────── */}
      {cmdOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 150, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 100 }}
          onClick={() => setCmdOpen(false)}>
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)' }} />
          <div className="glass anim-slide-dn" onClick={e => e.stopPropagation()}
            style={{ position: 'relative', width: 540, borderRadius: 16, overflow: 'hidden', border: '1px solid var(--border)', boxShadow: 'var(--shadow-xl)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: 16 }}>🔍</span>
              <input
                autoFocus
                value={cmdQuery}
                onChange={e => { setCmdQuery(e.target.value); setCmdIdx(0); }}
                onKeyDown={e => {
                  if (e.key === 'ArrowDown') { e.preventDefault(); setCmdIdx(i => Math.min(i+1, filtered.length-1)); }
                  if (e.key === 'ArrowUp')   { e.preventDefault(); setCmdIdx(i => Math.max(i-1, 0)); }
                  if (e.key === 'Enter' && filtered[cmdIdx]) execCmd(filtered[cmdIdx]);
                }}
                placeholder="Search pages, actions…"
                style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', fontSize: 14, color: 'var(--foreground)', fontFamily: 'inherit' }}
              />
              <kbd style={{ fontSize: 11, padding: '2px 6px', borderRadius: 5, background: 'var(--muted)', color: 'var(--muted-foreground)', border: '1px solid var(--border)' }}>ESC</kbd>
            </div>
            <div style={{ maxHeight: 360, overflowY: 'auto' }}>
              {filtered.length === 0 && (
                <div style={{ padding: '40px 20px', textAlign: 'center', fontSize: 13, color: 'var(--muted-foreground)' }}>No results</div>
              )}
              {Object.entries(
                filtered.reduce<Record<string, typeof CMD>>((acc, item) => {
                  (acc[item.group] = acc[item.group] || []).push(item); return acc;
                }, {})
              ).map(([group, items]) => (
                <div key={group}>
                  <div style={{ padding: '8px 16px 4px', fontSize: 10, fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    {group}
                  </div>
                  {items.map(item => {
                    const idx = filtered.indexOf(item);
                    const isActive = idx === cmdIdx;
                    return (
                      <button key={item.label} onClick={() => execCmd(item)}
                        onMouseEnter={() => setCmdIdx(idx)}
                        style={{
                          width: '100%', display: 'flex', alignItems: 'center', gap: 12,
                          padding: '10px 16px', border: 'none', cursor: 'pointer', textAlign: 'left',
                          background: isActive ? 'var(--primary-subtle)' : 'transparent',
                          transition: 'background 0.1s',
                        }}>
                        <span style={{ fontSize: 16, width: 24, textAlign: 'center' }}>{item.icon}</span>
                        <span style={{ flex: 1, fontSize: 13, fontWeight: 500, color: isActive ? 'var(--primary-vivid)' : 'var(--foreground)' }}>
                          {item.label}
                        </span>
                        {isActive && (
                          <kbd style={{ fontSize: 10, padding: '1px 5px', borderRadius: 4, background: 'var(--primary-muted)', color: 'var(--primary-dark)' }}>↵</kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div style={{ padding: '8px 16px', borderTop: '1px solid var(--border)', display: 'flex', gap: 16, fontSize: 11, color: 'var(--muted-foreground)' }}>
              <span>↑↓ navigate</span>
              <span>↵ select</span>
              <span>ESC close</span>
            </div>
          </div>
        </div>
      )}

      {addOpen && (
        <QuickAdd
          onClose={() => setAddOpen(false)}
          onSave={() => showToast('Saved successfully')}
        />
      )}

      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </div>
  );
}
