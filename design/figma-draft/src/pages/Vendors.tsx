import { type FC, useState } from 'react';
import { Plus, Phone, Mail, Star, Search } from 'lucide-react';
import { Card, SectionHeader } from '../components/ui';
import { VENDORS } from '../data/mockData';

const SERVICE_COLORS: Record<string, { bg: string; color: string }> = {
  HVAC:       { bg: 'var(--blue-lt)',    color: '#2b8fd9'       },
  Plumbing:   { bg: 'var(--primary-subtle)', color: 'var(--primary-vivid)' },
  Appliances: { bg: 'var(--purple-lt)',  color: 'var(--purple)' },
  Security:   { bg: 'var(--amber-lt)',   color: 'var(--amber)'  },
  General:    { bg: 'var(--muted)',      color: 'var(--muted-foreground)' },
  Electrical: { bg: 'var(--orange-lt)', color: 'var(--orange)'  },
};

const Vendors: FC = () => {
  const [search, setSearch] = useState('');

  const filtered = VENDORS.filter(v =>
    v.name.toLowerCase().includes(search.toLowerCase()) ||
    v.serviceType.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader
        title="Vendors"
        subtitle="Service providers and contractors"
        action={<button className="btn-primary"><Plus size={13} /> Add Vendor</button>}
      />

      {/* Search */}
      <div style={{ position: 'relative', maxWidth: 360 }}>
        <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted-foreground)' }} />
        <input
          className="input-base"
          placeholder="Search vendors…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ paddingLeft: 34 }}
        />
      </div>

      {/* Vendor cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
        {filtered.map(vendor => {
          const cfg = SERVICE_COLORS[vendor.serviceType] ?? SERVICE_COLORS.General;
          return (
            <div key={vendor.id} className="card-base card-hover" style={{ padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 46, height: 46, borderRadius: 13, background: cfg.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, color: cfg.color, flexShrink: 0 }}>
                    {vendor.name.charAt(0)}
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--foreground)', marginBottom: 3 }}>{vendor.name}</div>
                    <span style={{ padding: '2px 8px', borderRadius: 99, fontSize: 11, fontWeight: 600, background: cfg.bg, color: cfg.color }}>
                      {vendor.serviceType}
                    </span>
                  </div>
                </div>

                {/* Stars */}
                <div style={{ display: 'flex', gap: 2 }}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} size={13} fill={i < vendor.rating ? '#f59e0b' : 'transparent'} style={{ color: i < vendor.rating ? '#f59e0b' : 'var(--border)' }} />
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--foreground)' }}>
                  <Phone size={12} style={{ color: 'var(--muted-foreground)', flexShrink: 0 }} />
                  <span style={{ fontFamily: "'JetBrains Mono'", fontSize: 11 }}>{vendor.phone}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--foreground)' }}>
                  <Mail size={12} style={{ color: 'var(--muted-foreground)', flexShrink: 0 }} />
                  <span>{vendor.email}</span>
                </div>
              </div>

              {vendor.notes && (
                <div style={{ padding: '10px 12px', borderRadius: 8, background: 'var(--muted)', fontSize: 12, color: 'var(--muted-foreground)', marginBottom: 14, lineHeight: 1.5 }}>
                  {vendor.notes}
                </div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', fontSize: 12, padding: '7px 12px' }}>
                  Schedule Service
                </button>
                <button className="btn-ghost" style={{ fontSize: 12, padding: '7px 12px' }}>Edit</button>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <Card>
          <div style={{ padding: '48px 0', textAlign: 'center' }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>👥</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--foreground)', marginBottom: 6 }}>No vendors found</div>
            <div style={{ fontSize: 13, color: 'var(--muted-foreground)', marginBottom: 20 }}>Try a different search or add your first vendor.</div>
            <button className="btn-primary"><Plus size={13} /> Add Vendor</button>
          </div>
        </Card>
      )}
    </div>
  );
};

export default Vendors;
