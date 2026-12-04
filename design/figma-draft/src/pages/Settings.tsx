import { type FC, useState } from 'react';
import { User, Globe, Palette, Bell, Shield, Database, ChevronRight } from 'lucide-react';
import { Card, SectionHeader } from '../components/ui';

const Toggle: FC<{ label: string; sub?: string; on?: boolean }> = ({ label, sub, on: init = false }) => {
  const [on, setOn] = useState(init);
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border-subtle)' }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--foreground)' }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 2 }}>{sub}</div>}
      </div>
      <button onClick={() => setOn(!on)} style={{
        width: 44, height: 24, borderRadius: 99, border: 'none', cursor: 'pointer',
        background: on ? 'var(--primary)' : 'var(--border)', position: 'relative', transition: 'background 0.2s',
      }}>
        <div style={{
          width: 18, height: 18, borderRadius: '50%', background: 'white',
          position: 'absolute', top: 3,
          left: on ? 22 : 4, transition: 'left 0.2s',
          boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
        }} />
      </button>
    </div>
  );
};

const SECTIONS = [
  { id: 'profile',      label: 'Profile',        Icon: User     },
  { id: 'currency',     label: 'Currency',        Icon: Globe    },
  { id: 'appearance',   label: 'Appearance',      Icon: Palette  },
  { id: 'notifications',label: 'Notifications',   Icon: Bell     },
  { id: 'security',     label: 'Security',        Icon: Shield   },
  { id: 'data',         label: 'Data & Backup',   Icon: Database },
];

const Settings: FC = () => {
  const [sec, setSec] = useState('profile');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader title="Settings" subtitle="Manage your account and preferences" />

      <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: 20 }}>
        {/* Sidebar */}
        <Card style={{ alignSelf: 'start' }} padding="8px">
          {SECTIONS.map(({ id, label, Icon }) => (
            <button key={id} onClick={() => setSec(id)}
              className={`nav-item${sec === id ? ' active' : ''}`}
              style={{ width: '100%', marginBottom: 1 }}>
              <Icon size={14} />
              {label}
            </button>
          ))}
        </Card>

        {/* Content */}
        <div>
          {sec === 'profile' && (
            <Card>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 20 }}>Profile Information</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20, paddingBottom: 20, borderBottom: '1px solid var(--border)' }}>
                <div style={{ width: 60, height: 60, borderRadius: 16, background: 'linear-gradient(135deg,#3b82f6,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700, color: 'white' }}>
                  AC
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--foreground)' }}>Alex Chen</div>
                  <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 3 }}>alex.chen@example.com</div>
                  <button style={{ fontSize: 12, color: 'var(--primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0' }}>Change photo</button>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 20 }}>
                {[['First Name','Alex'],['Last Name','Chen'],['Email','alex.chen@example.com'],['Phone','+1 (555) 123-4567']].map(([l,v]) => (
                  <div key={l}>
                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{l}</label>
                    <input className="input-base" defaultValue={v} />
                  </div>
                ))}
              </div>
              <button className="btn-primary">Save Changes</button>
            </Card>
          )}

          {sec === 'appearance' && (
            <Card>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Appearance</div>
              <Toggle label="Dark Mode"    sub="Switch to dark theme"           on={false} />
              <Toggle label="Compact View" sub="Reduce padding for more density"         />
              <Toggle label="Animations"   sub="Enable micro-interactions"       on={true}  />
              <Toggle label="Currency symbols" sub="Show $ before amounts"       on={true}  />
            </Card>
          )}

          {sec === 'notifications' && (
            <Card>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Notifications</div>
              <Toggle label="Budget alerts"      sub="When a category hits 80% of budget" on={true}  />
              <Toggle label="Bill reminders"     sub="3 days before due date"              on={true}  />
              <Toggle label="Large transactions" sub="Alert for transactions over $500"    on={true}  />
              <Toggle label="Weekly summary"     sub="Weekly financial health digest"                 />
              <Toggle label="AI insights"        sub="Smart spending recommendations"      on={true}  />
            </Card>
          )}

          {sec === 'security' && (
            <Card>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>Security</div>
              <Toggle label="Two-factor auth"    sub="Extra security layer"                            />
              <Toggle label="Biometric login"    sub="Face ID or Touch ID"                 on={true}  />
              <Toggle label="Auto-lock"          sub="Lock after 5 minutes of inactivity"  on={true}  />
              <div style={{ marginTop: 16 }}>
                <button style={{ padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer', background: 'var(--red-lt)', color: 'var(--red-dk)', border: `1px solid var(--red)22` }}>
                  Change Password
                </button>
              </div>
            </Card>
          )}

          {(sec === 'currency' || sec === 'data') && (
            <Card>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)', marginBottom: 16 }}>
                {SECTIONS.find(s => s.id === sec)?.label}
              </div>
              {sec === 'currency' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', display: 'block', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Primary Currency</label>
                    <select className="input-base" style={{ maxWidth: 280 }}>
                      <option>USD — US Dollar</option>
                      <option>EUR — Euro</option>
                      <option>GBP — British Pound</option>
                      <option>JPY — Japanese Yen</option>
                    </select>
                  </div>
                  <Toggle label="Auto-update rates" sub="Refresh exchange rates every 6 hours" on={true} />
                  <Toggle label="Multi-currency totals" sub="Convert to primary currency" on={true} />
                </div>
              )}
              {sec === 'data' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    { l: 'Export all data (CSV)', icon: '📥' },
                    { l: 'Export all data (JSON)', icon: '📦' },
                    { l: 'Import from CSV', icon: '📤' },
                    { l: 'Create backup', icon: '💾' },
                  ].map(a => (
                    <button key={a.l} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--card)', cursor: 'pointer', transition: 'all 0.15s', textAlign: 'left' }}>
                      <span style={{ fontSize: 18 }}>{a.icon}</span>
                      <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--foreground)', flex: 1 }}>{a.l}</span>
                      <ChevronRight size={13} style={{ color: 'var(--muted-foreground)' }} />
                    </button>
                  ))}
                  <div style={{ marginTop: 8, fontSize: 12, color: 'var(--muted-foreground)' }}>
                    Last backup: July 28, 2026 at 11:45 PM
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
