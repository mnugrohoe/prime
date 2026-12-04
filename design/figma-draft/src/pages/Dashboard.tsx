import { type FC, useState } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { AlertTriangle, ChevronRight, ArrowUpRight, ArrowDownRight, Clock, CheckCircle2, Wrench, Package, CheckSquare, CalendarDays, Plus } from 'lucide-react';
import { Card, CardHeader, Trend, Spark, ProgressBar, ChartTooltip, TabBar, StatPill } from '../components/ui';
import {
  MONTHLY, CATEGORIES, ACCOUNTS, TRANSACTIONS,
  GOALS, AI_INSIGHTS, UPCOMING, HOME_ASSETS, MAINTENANCE_SCHEDULE, HOME_TASKS, IMPORTANT_DATES,
} from '../data/mockData';

interface Props { onNav: (page: string) => void }

const QUICK_ACTIONS = [
  { label: 'Add Expense',    icon: '💸', page: 'transactions', color: '#ef4444', bg: 'var(--red-lt)'          },
  { label: 'Add Income',     icon: '💰', page: 'transactions', color: 'var(--primary)', bg: 'var(--primary-subtle)'  },
  { label: 'Add Asset',      icon: '📦', page: 'assets',       color: '#8b5cf6', bg: 'var(--purple-lt)'       },
  { label: 'Add Maintenance',icon: '🔧', page: 'maintenance',  color: '#f97316', bg: 'var(--orange-lt)'       },
  { label: 'Add Task',       icon: '✅', page: 'hometasks',    color: '#3b82f6', bg: 'var(--blue-lt)'         },
  { label: 'Add Reminder',   icon: '📅', page: 'calendar',     color: '#f59e0b', bg: 'var(--amber-lt)'        },
];

const allChartData = MONTHLY;

const Dashboard: FC<Props> = ({ onNav }) => {
  const [chartTab, setChartTab] = useState('Monthly');

  const overdueMaintenanceCount = MAINTENANCE_SCHEDULE.filter(m => m.status === 'Overdue').length;
  const upcomingMaintenanceCount = MAINTENANCE_SCHEDULE.filter(m => m.status === 'Upcoming').length;
  const pendingTaskCount = HOME_TASKS.filter(t => t.status !== 'Done').length;
  const criticalAssets = HOME_ASSETS.filter(a => a.condition === 'Critical' || a.condition === 'Needs Attention').length;

  const totalExpense = CATEGORIES.reduce((s, c) => s + c.spent, 0);
  const donutData = CATEGORIES.filter(c => c.spent > 0).sort((a,b) => b.spent - a.spent);

  const PRIORITY_ITEMS = [
    ...MAINTENANCE_SCHEDULE.filter(m => m.status === 'Overdue').map(m => ({
      type: 'overdue', icon: '⚠️', title: m.assetName, sub: `Maintenance overdue ${Math.abs(m.daysUntil)} days`, color: 'var(--red)', bg: 'var(--red-lt)',
    })),
    ...MAINTENANCE_SCHEDULE.filter(m => m.status === 'Upcoming' && m.daysUntil <= 10).map(m => ({
      type: 'upcoming', icon: '🔧', title: m.assetName, sub: `Service in ${m.daysUntil} days`, color: 'var(--orange)', bg: 'var(--orange-lt)',
    })),
    ...IMPORTANT_DATES.filter(d => d.daysUntil >= 0 && d.daysUntil <= 14).map(d => ({
      type: 'date', icon: d.icon, title: d.title, sub: `In ${d.daysUntil} days`, color: d.color, bg: 'var(--amber-lt)',
    })),
    ...HOME_TASKS.filter(t => t.status === 'Done').slice(0,2).map(t => ({
      type: 'done', icon: '✅', title: t.name, sub: 'Completed today', color: 'var(--primary)', bg: 'var(--primary-subtle)',
    })),
  ].slice(0, 6);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--foreground)', letterSpacing: '-0.025em' }}>Home Dashboard</h1>
          <p style={{ fontSize: 13, color: 'var(--muted-foreground)', marginTop: 3 }}>August 2026 · Prime Home Management</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-ghost" style={{ fontSize: 12, padding: '6px 12px' }}>
            <Clock size={12} /> Last sync: just now
          </button>
        </div>
      </div>

      {/* KPI grid — home + finance */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12 }}>
        {[
          { title: 'Maint. Overdue',  value: String(overdueMaintenanceCount),   trend: null,  color: 'var(--red)',     bg: 'var(--red-lt)',          spark: [0,1,1,2,2,2,overdueMaintenanceCount], page: 'maintenance' },
          { title: 'Upcoming 30d',    value: String(upcomingMaintenanceCount),   trend: null,  color: 'var(--orange)', bg: 'var(--orange-lt)',        spark: [1,2,2,3,3,3,upcomingMaintenanceCount], page: 'maintenance' },
          { title: 'Active Assets',   value: String(HOME_ASSETS.filter(a=>a.status==='Active').length), trend: null, color: '#2b8fd9', bg: 'var(--blue-lt)', spark: [6,6,7,7,8,8,8], page: 'assets' },
          { title: 'Pending Tasks',   value: String(pendingTaskCount),           trend: null,  color: '#8b5cf6',       bg: 'var(--purple-lt)',        spark: [5,6,5,6,7,6,pendingTaskCount], page: 'hometasks' },
          { title: 'Monthly Budget',  value: '$12,500',  trend:  2.4,  color: 'var(--primary)', bg: 'var(--primary-subtle)', spark: [40,45,42,55,48,60,72], page: 'budget' },
          { title: 'Spent Jul',       value: `$${CATEGORIES.reduce((s,c)=>s+c.spent,0).toLocaleString()}`, trend: -3.1, color: '#f59e0b', bg: 'var(--amber-lt)', spark: [65,58,70,52,60,55,48], page: 'transactions' },
        ].map((k, i) => (
          <button
            key={k.title}
            onClick={() => onNav(k.page)}
            className={`card-base card-hover anim-fade-up delay-${i + 1}`}
            style={{ padding: 16, cursor: 'pointer', textAlign: 'left', border: 'none' }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: k.color, marginTop: 3 }} />
              <Spark data={k.spark} color={k.color} width={64} height={28} />
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>
              {k.title}
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--foreground)', fontFamily: "'JetBrains Mono'", letterSpacing: '-0.04em', lineHeight: 1 }}>
              {k.value}
            </div>
            {k.trend !== null && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                <Trend value={k.trend} small />
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Priority / Attention Center + Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>

        {/* Priority list */}
        <Card padding={0}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Priority &amp; Attention</div>
              <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 1 }}>Items that need your attention today</div>
            </div>
            {overdueMaintenanceCount > 0 && (
              <span style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 99, background: 'var(--red-lt)', color: 'var(--red)', fontSize: 12, fontWeight: 700 }}>
                <AlertTriangle size={12} /> {overdueMaintenanceCount} overdue
              </span>
            )}
          </div>
          {PRIORITY_ITEMS.length === 0 ? (
            <div style={{ padding: '40px 20px', textAlign: 'center' }}>
              <CheckCircle2 size={32} style={{ color: 'var(--primary)', margin: '0 auto 12px' }} />
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>All clear!</div>
              <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 4 }}>No immediate attention required.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {PRIORITY_ITEMS.map((item, i) => (
                <div key={i} className="tr-hover" style={{
                  display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px',
                  borderBottom: i < PRIORITY_ITEMS.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                }}>
                  <div style={{ width: 36, height: 36, borderRadius: 9, background: item.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>
                    {item.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)' }}>{item.title}</div>
                    <div style={{ fontSize: 11, color: item.color, fontWeight: 500, marginTop: 2 }}>{item.sub}</div>
                  </div>
                  <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
                    <ChevronRight size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Quick Actions */}
        <Card>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 14 }}>Quick Actions</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {QUICK_ACTIONS.map(qa => (
              <button key={qa.label} onClick={() => onNav(qa.page)} style={{
                padding: '12px 10px', borderRadius: 10, cursor: 'pointer',
                border: '1px solid var(--border)', background: 'var(--card)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                transition: 'all 0.15s', textAlign: 'center',
              }}
                onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = qa.bg; (e.currentTarget as HTMLButtonElement).style.borderColor = qa.color + '44'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--card)'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border)'; }}
              >
                <span style={{ fontSize: 20 }}>{qa.icon}</span>
                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', lineHeight: 1.3 }}>{qa.label}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Asset status + Home tasks */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Asset status */}
        <Card padding={0}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Package size={16} style={{ color: 'var(--primary)' }} />
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Asset Status</div>
            </div>
            <button onClick={() => onNav('assets')} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, color: 'var(--primary)', fontWeight: 500, background: 'none', border: 'none', cursor: 'pointer' }}>
              View all <ChevronRight size={12} />
            </button>
          </div>
          <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
            {HOME_ASSETS.slice(0, 6).map(asset => {
              const condColor = asset.condition === 'Excellent' ? 'var(--primary)' : asset.condition === 'Good' ? '#3b82f6' : asset.condition === 'Fair' ? 'var(--amber)' : asset.condition === 'Needs Attention' ? 'var(--orange)' : 'var(--red)';
              return (
                <button key={asset.id} className="tr-hover" style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 9,
                  border: 'none', background: 'transparent', cursor: 'pointer', width: '100%',
                }}>
                  <div style={{ width: 36, height: 36, borderRadius: 9, background: asset.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>
                    {asset.icon}
                  </div>
                  <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--foreground)', lineHeight: 1.3 }}>{asset.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{asset.location}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: condColor, padding: '2px 7px', borderRadius: 99, background: condColor + '15' }}>
                      {asset.condition}
                    </span>
                    <div style={{ fontSize: 10, color: 'var(--muted-foreground)', marginTop: 3 }}>
                      Next: {asset.nextMaintenance?.slice(5)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Today's Tasks */}
        <Card padding={0}>
          <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckSquare size={16} style={{ color: 'var(--primary)' }} />
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Home Tasks</div>
            </div>
            <button onClick={() => onNav('hometasks')} style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 12, color: 'var(--primary)', fontWeight: 500, background: 'none', border: 'none', cursor: 'pointer' }}>
              View all <ChevronRight size={12} />
            </button>
          </div>
          {HOME_TASKS.map((task, i) => {
            const done = task.status === 'Done';
            return (
              <div key={task.id} style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '11px 18px',
                borderBottom: i < HOME_TASKS.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                opacity: done ? 0.55 : 1,
              }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>{task.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--foreground)', textDecoration: done ? 'line-through' : 'none' }}>{task.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 1 }}>{task.assignedTo} · {task.location}</div>
                </div>
                {done
                  ? <CheckCircle2 size={16} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                  : <span style={{ fontSize: 10, padding: '2px 7px', borderRadius: 99, background: 'var(--orange-lt)', color: 'var(--orange)', fontWeight: 600 }}>{task.dueDate.slice(5)}</span>
                }
              </div>
            );
          }).slice(0, 6)}
        </Card>
      </div>

      {/* Financial overview + Expense donut */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>Financial Overview</div>
              <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>Income vs expenses YTD</div>
            </div>
            <TabBar tabs={['Monthly', 'Yearly']} active={chartTab} onChange={setChartTab} size="sm" />
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={allChartData} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="gInc2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1b9e98" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#1b9e98" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gExp2" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ef4444" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
              <Tooltip content={<ChartTooltip />} />
              <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
              <Area type="monotone" dataKey="income"  name="Income"  stroke="#1b9e98" strokeWidth={2} fill="url(#gInc2)" dot={false} />
              <Area type="monotone" dataKey="expense" name="Expense" stroke="#ef4444" strokeWidth={2} fill="url(#gExp2)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <CardHeader title="Expense Breakdown" subtitle="Jul 2026" />
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <PieChart width={150} height={150}>
              <Pie data={donutData} cx={71} cy={71} innerRadius={44} outerRadius={68} dataKey="spent" paddingAngle={2} strokeWidth={0}>
                {donutData.map(cat => <Cell key={cat.id} fill={cat.color} />)}
              </Pie>
            </PieChart>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {donutData.slice(0, 5).map(cat => (
              <div key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, background: cat.color, flexShrink: 0 }} />
                <span style={{ flex: 1, fontSize: 11, color: 'var(--foreground)', fontWeight: 500 }}>{cat.name.split(' ')[0]}</span>
                <span style={{ fontSize: 11, fontFamily: "'JetBrains Mono'", fontWeight: 600, color: 'var(--foreground)' }}>${cat.spent}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Upcoming maintenance + Important dates + Upcoming payments */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>

        {/* Upcoming maintenance */}
        <Card padding={0}>
          <div style={{ padding: '13px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Wrench size={14} style={{ color: 'var(--orange)' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)' }}>Upcoming Maintenance</span>
          </div>
          {MAINTENANCE_SCHEDULE.slice(0, 5).map((item, i) => (
            <div key={item.id} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px',
              borderBottom: i < 4 ? '1px solid var(--border-subtle)' : 'none',
            }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--foreground)' }}>{item.assetName}</div>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 1 }}>{item.type}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: item.daysUntil < 0 ? 'var(--red)' : item.daysUntil <= 14 ? 'var(--orange)' : 'var(--foreground)' }}>
                  {item.daysUntil < 0 ? `${Math.abs(item.daysUntil)}d overdue` : `${item.daysUntil}d`}
                </div>
                <span className={`chip ${item.status === 'Overdue' ? 'chip-red' : item.status === 'Upcoming' ? 'chip-orange' : 'chip-blue'}`} style={{ marginTop: 2 }}>
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </Card>

        {/* Important dates */}
        <Card padding={0}>
          <div style={{ padding: '13px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <CalendarDays size={14} style={{ color: '#8b5cf6' }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)' }}>Important Dates</span>
          </div>
          {IMPORTANT_DATES.slice(0, 5).map((item, i) => (
            <div key={item.id} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px',
              borderBottom: i < 4 ? '1px solid var(--border-subtle)' : 'none',
            }}>
              <span style={{ fontSize: 16, flexShrink: 0 }}>{item.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.title}</div>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 1 }}>{item.category}</div>
              </div>
              <span style={{ fontSize: 11, fontWeight: 600, color: item.daysUntil < 0 ? 'var(--red)' : item.daysUntil <= 14 ? 'var(--orange)' : 'var(--muted-foreground)', flexShrink: 0 }}>
                {item.daysUntil < 0 ? 'Expired' : `${item.daysUntil}d`}
              </span>
            </div>
          ))}
        </Card>

        {/* Upcoming payments */}
        <Card padding={0}>
          <div style={{ padding: '13px 16px', borderBottom: '1px solid var(--border)' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--foreground)' }}>Upcoming Payments</span>
          </div>
          {UPCOMING.map((item, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px',
              borderBottom: i < UPCOMING.length - 1 ? '1px solid var(--border-subtle)' : 'none',
              background: item.urgent ? 'rgba(239,68,68,0.025)' : 'transparent',
            }}>
              <span style={{ fontSize: 15, flexShrink: 0 }}>{item.icon}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--foreground)' }}>{item.name}</div>
                <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 1 }}>Due {item.due}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 13, fontFamily: "'JetBrains Mono'", fontWeight: 700, color: item.urgent ? 'var(--red)' : 'var(--foreground)' }}>
                  ${item.amount.toLocaleString()}
                </div>
                <span className={`chip ${item.daysLeft <= 7 ? 'chip-red' : item.daysLeft <= 14 ? 'chip-orange' : 'chip-slate'}`}>
                  {item.daysLeft}d
                </span>
              </div>
            </div>
          ))}
        </Card>
      </div>

    </div>
  );
};

export default Dashboard;
