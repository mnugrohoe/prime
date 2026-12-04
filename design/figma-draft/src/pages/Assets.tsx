import { type FC, useState } from 'react';
import { Plus, Search, Wrench } from 'lucide-react';
import { SectionHeader, StatPill } from '../components/ui';
import { HOME_ASSETS } from '../data/mockData';

const CONDITION_CONFIG: Record<string, { color: string; bg: string; chip: string }> = {
  'Excellent':       { color: 'var(--primary)',  bg: 'var(--primary-subtle)', chip: 'chip-emerald' },
  'Good':            { color: '#3b82f6',          bg: 'var(--blue-lt)',        chip: 'chip-blue'    },
  'Fair':            { color: 'var(--amber)',     bg: 'var(--amber-lt)',       chip: 'chip-amber'   },
  'Needs Attention': { color: 'var(--orange)',    bg: 'var(--orange-lt)',      chip: 'chip-orange'  },
  'Critical':        { color: 'var(--red)',       bg: 'var(--red-lt)',         chip: 'chip-red'     },
};

const STATUS_CHIP: Record<string, string> = {
  'Active':             'chip-emerald',
  'Under Maintenance':  'chip-orange',
  'Broken':             'chip-red',
  'Retired':            'chip-slate',
};

const ALL_CATEGORIES = ['All', ...Array.from(new Set(HOME_ASSETS.map(a => a.category)))];

const Assets: FC = () => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [selected, setSelected] = useState<string | null>(null);

  const filtered = HOME_ASSETS.filter(a => {
    const matchSearch = a.name.toLowerCase().includes(search.toLowerCase()) || a.brand.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === 'All' || a.category === catFilter;
    return matchSearch && matchCat;
  });

  const activeCount    = HOME_ASSETS.filter(a => a.status === 'Active').length;
  const attentionCount = HOME_ASSETS.filter(a => a.condition === 'Needs Attention' || a.condition === 'Critical').length;
  const totalValue     = HOME_ASSETS.reduce((s,a) => s + a.purchasePrice, 0);
  const maintenanceCost = HOME_ASSETS.reduce((s,a) => s + a.totalMaintenanceCost, 0);

  const selectedAsset = HOME_ASSETS.find(a => a.id === selected);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader
        title="All Assets"
        subtitle="Home asset registry and lifecycle tracking"
        action={<button className="btn-primary"><Plus size={13} /> Add Asset</button>}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14 }}>
        <StatPill label="Active Assets"     value={String(activeCount)}              color="var(--primary)" bg="var(--primary-subtle)" />
        <StatPill label="Need Attention"    value={String(attentionCount)}           color="var(--orange)"  bg="var(--orange-lt)"      />
        <StatPill label="Total Asset Value" value={`$${totalValue.toLocaleString()}`}    color="#2b8fd9"    bg="var(--blue-lt)"        />
        <StatPill label="Maint. Spent"      value={`$${maintenanceCost.toLocaleString()}`} color="#8b5cf6" bg="var(--purple-lt)"      />
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', minWidth: 240 }}>
          <Search size={13} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted-foreground)' }} />
          <input className="input-base" placeholder="Search assets…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 32 }} />
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {ALL_CATEGORIES.map(cat => (
            <button key={cat} onClick={() => setCatFilter(cat)} style={{
              padding: '5px 12px', borderRadius: 99, fontSize: 12, fontWeight: 600, cursor: 'pointer',
              border: `1px solid ${catFilter === cat ? 'var(--primary)' : 'var(--border)'}`,
              background: catFilter === cat ? 'var(--primary-subtle)' : 'var(--card)',
              color: catFilter === cat ? 'var(--primary-vivid)' : 'var(--muted-foreground)',
              transition: 'all 0.15s',
            }}>{cat}</button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 380px' : '1fr', gap: 16, alignItems: 'start' }}>
        {/* Asset grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 14 }}>
          {filtered.map(asset => {
            const cond = CONDITION_CONFIG[asset.condition] ?? CONDITION_CONFIG.Good;
            const isSelected = selected === asset.id;
            return (
              <div key={asset.id}
                onClick={() => setSelected(isSelected ? null : asset.id)}
                className="card-base card-hover"
                style={{ padding: 18, cursor: 'pointer', borderColor: isSelected ? 'var(--primary)' : undefined, borderTopWidth: 3, borderTopColor: cond.color }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 42, height: 42, borderRadius: 11, background: asset.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>
                      {asset.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--foreground)', marginBottom: 2 }}>{asset.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>{asset.brand} {asset.model}</div>
                    </div>
                  </div>
                  <span className={`chip ${STATUS_CHIP[asset.status] ?? 'chip-slate'}`}>{asset.status}</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                  {[
                    { l: 'Location',  v: asset.location },
                    { l: 'Category',  v: asset.category },
                    { l: 'Purchased', v: asset.purchaseDate.slice(0, 7) },
                    { l: 'Value',     v: `$${asset.purchasePrice.toLocaleString()}` },
                  ].map(f => (
                    <div key={f.l} style={{ background: 'var(--muted)', borderRadius: 7, padding: '7px 9px' }}>
                      <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>{f.l}</div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--foreground)' }}>{f.v}</div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span className={`chip ${cond.chip}`}>{asset.condition}</span>
                  <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>
                    Next: {asset.nextMaintenance?.slice(5) ?? '—'}
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div style={{ gridColumn: '1/-1', padding: '40px 20px', textAlign: 'center', color: 'var(--muted-foreground)', fontSize: 13 }}>
              No assets found. Try adjusting your filters.
            </div>
          )}
        </div>

        {/* Detail panel */}
        {selectedAsset && (
          <div className="card-base anim-slide-up" style={{ padding: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
              <div style={{ width: 52, height: 52, borderRadius: 14, background: selectedAsset.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, flexShrink: 0 }}>
                {selectedAsset.icon}
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--foreground)' }}>{selectedAsset.name}</div>
                <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 2 }}>{selectedAsset.brand} · {selectedAsset.model}</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, marginBottom: 18, flexWrap: 'wrap' }}>
              <span className={`chip ${STATUS_CHIP[selectedAsset.status] ?? 'chip-slate'}`}>{selectedAsset.status}</span>
              <span className={`chip ${CONDITION_CONFIG[selectedAsset.condition]?.chip ?? 'chip-slate'}`}>{selectedAsset.condition}</span>
              <span className="chip chip-slate">{selectedAsset.category}</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {[
                { label: 'Location',         value: selectedAsset.location },
                { label: 'Asset ID',         value: selectedAsset.id },
                { label: 'Purchase Date',    value: selectedAsset.purchaseDate },
                { label: 'Purchase Price',   value: `$${selectedAsset.purchasePrice.toLocaleString()}` },
                { label: 'Warranty Until',   value: selectedAsset.warrantyEnd },
                { label: 'Expected Lifetime',value: `${selectedAsset.expectedLifetime} years` },
                { label: 'Last Maintenance', value: selectedAsset.lastMaintenance },
                { label: 'Next Maintenance', value: selectedAsset.nextMaintenance },
                { label: 'Total Maint. Cost',value: `$${selectedAsset.totalMaintenanceCost.toLocaleString()}` },
              ].map(f => (
                <div key={f.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                  <span style={{ fontSize: 12, color: 'var(--muted-foreground)', fontWeight: 500 }}>{f.label}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--foreground)' }}>{f.value}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
              <button className="btn-primary" style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}>
                <Wrench size={12} /> Schedule Maintenance
              </button>
              <button className="btn-ghost" style={{ fontSize: 12 }}>Edit</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Assets;
