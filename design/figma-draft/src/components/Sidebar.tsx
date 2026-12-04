import { type FC } from 'react';
import {
  LayoutDashboard, Target, ArrowLeftRight, RefreshCw, Wallet,
  Package, Wrench, Users, CheckSquare, CalendarDays,
  BarChart3, FileText, Settings, ChevronLeft, ChevronRight,
} from 'lucide-react';
import logoImg from '@/imports/image.png';

const GROUPS = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard',   label: 'Dashboard',       Icon: LayoutDashboard },
    ],
  },
  {
    label: 'Finance',
    items: [
      { id: 'budget',       label: 'Budget',          Icon: Target       },
      { id: 'transactions', label: 'Expenses',         Icon: ArrowLeftRight },
      { id: 'recurring',    label: 'Recurring',        Icon: RefreshCw    },
      { id: 'accounts',     label: 'Accounts',         Icon: Wallet       },
    ],
  },
  {
    label: 'Assets',
    items: [
      { id: 'assets',       label: 'All Assets',       Icon: Package      },
      { id: 'maintenance',  label: 'Maintenance',      Icon: Wrench       },
      { id: 'vendors',      label: 'Vendors',          Icon: Users        },
    ],
  },
  {
    label: 'Home',
    items: [
      { id: 'hometasks',    label: 'Home Tasks',       Icon: CheckSquare  },
      { id: 'calendar',     label: 'Important Dates',  Icon: CalendarDays },
    ],
  },
  {
    label: 'Reports',
    items: [
      { id: 'analytics',   label: 'Analytics',        Icon: BarChart3    },
      { id: 'reports',     label: 'Reports',           Icon: FileText     },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'settings',    label: 'Settings',          Icon: Settings     },
    ],
  },
];

interface Props {
  active: string;
  onNav: (id: string) => void;
  collapsed: boolean;
  onToggle: () => void;
}

const Sidebar: FC<Props> = ({ active, onNav, collapsed, onToggle }) => {
  return (
    <aside
      style={{
        width: collapsed ? 60 : 228,
        flexShrink: 0,
        background: 'var(--card)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        transition: 'width 0.2s cubic-bezier(.4,0,.2,1)',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Logo */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: collapsed ? '14px 0' : '14px 14px',
        justifyContent: collapsed ? 'center' : 'flex-start',
        borderBottom: '1px solid var(--border)',
        flexShrink: 0,
      }}>
        <img
          src={logoImg}
          alt="Prime logo"
          style={{ width: 32, height: 32, borderRadius: 8, flexShrink: 0, objectFit: 'contain' }}
        />
        {!collapsed && (
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--foreground)', lineHeight: 1.2, letterSpacing: '-0.03em' }}>
              Prime
            </div>
            <div style={{ fontSize: 10, color: 'var(--muted-foreground)', marginTop: 1 }}>Home Management</div>
          </div>
        )}
      </div>

      {/* Nav groups */}
      <nav style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '8px 8px' }}>
        {GROUPS.map((group, gi) => (
          <div key={group.label} style={{ marginBottom: 4 }}>
            {!collapsed && (
              <div style={{
                fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
                color: 'var(--muted-foreground)', textTransform: 'uppercase',
                padding: '8px 4px 4px', marginTop: gi === 0 ? 0 : 4,
              }}>
                {group.label}
              </div>
            )}
            {collapsed && gi > 0 && <div style={{ height: 1, background: 'var(--border)', margin: '6px 4px' }} />}
            {group.items.map(({ id, label, Icon }) => {
              const isActive = active === id;
              return (
                <button
                  key={id}
                  onClick={() => onNav(id)}
                  className={`nav-item${isActive ? ' active' : ''}`}
                  title={collapsed ? label : undefined}
                  style={{
                    width: '100%',
                    justifyContent: collapsed ? 'center' : 'flex-start',
                    paddingLeft: collapsed ? 0 : undefined,
                    paddingRight: collapsed ? 0 : undefined,
                    marginBottom: 1,
                  }}
                >
                  <Icon size={15} style={{ flexShrink: 0 }} />
                  {!collapsed && <span style={{ flex: 1, textAlign: 'left' }}>{label}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Home summary footer */}
      {!collapsed && (
        <div style={{
          padding: '12px 14px',
          borderTop: '1px solid var(--border)',
          flexShrink: 0,
        }}>
          <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--muted-foreground)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Home Status
          </div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--foreground)', fontFamily: "'JetBrains Mono', monospace", letterSpacing: '-0.03em' }}>
                8
              </div>
              <div style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>Assets</div>
            </div>
            <div style={{ width: 1, background: 'var(--border)' }} />
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--red)', fontFamily: "'JetBrains Mono', monospace" }}>
                2
              </div>
              <div style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>Overdue</div>
            </div>
            <div style={{ width: 1, background: 'var(--border)' }} />
            <div>
              <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--amber)', fontFamily: "'JetBrains Mono', monospace" }}>
                3
              </div>
              <div style={{ fontSize: 10, color: 'var(--muted-foreground)' }}>Tasks</div>
            </div>
          </div>
        </div>
      )}

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        style={{
          position: 'absolute', bottom: collapsed ? 16 : 68, right: -12,
          width: 24, height: 24, borderRadius: '50%',
          background: 'var(--card)', border: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', color: 'var(--muted-foreground)',
          boxShadow: 'var(--shadow-sm)', zIndex: 10,
          transition: 'color 0.15s',
        }}
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
    </aside>
  );
};

export default Sidebar;
