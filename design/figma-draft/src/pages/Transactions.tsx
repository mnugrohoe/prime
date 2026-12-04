import { Fragment, type FC, useState } from 'react';
import { Search, Filter, Download, Plus, ChevronUp, ChevronDown, CheckSquare, Square, X, SlidersHorizontal } from 'lucide-react';
import { Card, SectionHeader, TabBar, Avatar } from '../components/ui';
import { TRANSACTIONS, CATEGORIES, ACCOUNTS } from '../data/mockData';

const PERSON_MAP: Record<string, { name: string; color: string }> = {
  alex:   { name: 'Alex',   color: '#3b82f6' },
  morgan: { name: 'Morgan', color: '#8b5cf6' },
  shared: { name: 'Shared', color: '#64748b' },
};

const Transactions: FC = () => {
  const [search,     setSearch]     = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [selected,   setSelected]   = useState<number[]>([]);
  const [sortCol,    setSortCol]     = useState<'date' | 'amount'>('date');
  const [sortDir,    setSortDir]     = useState<'asc' | 'desc'>('desc');
  const [showFilters, setShowFilters] = useState(false);
  const [groupBy, setGroupBy] = useState<'none' | 'date' | 'category'>('date');

  const toggleSort = (col: 'date' | 'amount') => {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortCol(col); setSortDir('desc'); }
  };

  const filtered = TRANSACTIONS
    .filter(tx => {
      if (typeFilter === 'Income' && tx.type !== 'income') return false;
      if (typeFilter === 'Expense' && tx.type !== 'expense') return false;
      if (search && !tx.description.toLowerCase().includes(search.toLowerCase()) &&
          !CATEGORIES.find(c => c.id === tx.category)?.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => {
      const diff = sortCol === 'date' ? a.date.localeCompare(b.date) : a.amount - b.amount;
      return sortDir === 'desc' ? -diff : diff;
    });

  const grouped = groupBy === 'date'
    ? filtered.reduce<Record<string, typeof filtered>>((acc, tx) => {
        (acc[tx.date] = acc[tx.date] || []).push(tx); return acc;
      }, {})
    : groupBy === 'category'
    ? filtered.reduce<Record<string, typeof filtered>>((acc, tx) => {
        (acc[tx.category] = acc[tx.category] || []).push(tx); return acc;
      }, {})
    : { all: filtered };

  const totalIncome  = filtered.filter(t => t.type === 'income').reduce((s,t) => s + t.amount, 0);
  const totalExpense = filtered.filter(t => t.type === 'expense').reduce((s,t) => s + Math.abs(t.amount), 0);
  const isAllSelected = selected.length === filtered.length && filtered.length > 0;

  const SortBtn: FC<{ col: 'date' | 'amount'; label: string }> = ({ col, label }) => (
    <button onClick={() => toggleSort(col)} style={{ display: 'flex', alignItems: 'center', gap: 3, background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 600, color: 'var(--muted-foreground)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
      {label}
      {sortCol === col ? (sortDir === 'asc' ? <ChevronUp size={11} /> : <ChevronDown size={11} />) : <span style={{ width: 11 }} />}
    </button>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <SectionHeader
        title="Transactions"
        subtitle={`${filtered.length} transactions · July 2026`}
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-ghost"><Download size={13} /> Export</button>
            <button className="btn-ghost"><Download size={13} /> Import</button>
            <button className="btn-primary"><Plus size={13} /> Add Transaction</button>
          </div>
        }
      />

      {/* Summary row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
        {[
          { label: 'Total Income',  value: `+$${totalIncome.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,  color: 'var(--primary)', bg: 'var(--primary-subtle)' },
          { label: 'Total Expense', value: `-$${totalExpense.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, color: 'var(--red)',     bg: 'var(--red-lt)'    },
          { label: 'Net',           value: `$${(totalIncome - totalExpense).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, color: '#3b82f6', bg: 'var(--blue-lt)' },
        ].map(s => (
          <div key={s.label} className="card-base" style={{ padding: '14px 18px', border: `1px solid ${s.color}20` }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: s.color, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{s.label}</div>
            <div style={{ fontSize: 22, fontFamily: "'JetBrains Mono'", fontWeight: 700, color: s.color, letterSpacing: '-0.03em' }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <Card padding="12px 14px">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {/* Search */}
          <div style={{ position: 'relative', flex: 1, maxWidth: 280 }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted-foreground)' }} />
            <input
              className="input-base"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search description, category…"
              style={{ paddingLeft: 30 }}
            />
          </div>

          {/* Type filter */}
          <TabBar tabs={['All', 'Income', 'Expense']} active={typeFilter} onChange={setTypeFilter} size="sm" />

          {/* Group by */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
            <span style={{ fontSize: 12, color: 'var(--muted-foreground)', fontWeight: 500 }}>Group:</span>
            <TabBar tabs={['None', 'Date', 'Category']} active={groupBy === 'none' ? 'None' : groupBy === 'date' ? 'Date' : 'Category'} onChange={t => setGroupBy(t.toLowerCase() as any)} size="sm" />
          </div>

          {/* Filters */}
          <button className="btn-ghost" onClick={() => setShowFilters(!showFilters)}>
            <SlidersHorizontal size={13} /> Filters
          </button>

          {/* Bulk actions */}
          {selected.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 12px', borderRadius: 8, background: 'var(--blue-lt)', border: '1px solid var(--blue)22' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--blue-dk)' }}>{selected.length} selected</span>
              <button onClick={() => setSelected([])} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--blue-dk)', display: 'flex' }}>
                <X size={12} />
              </button>
            </div>
          )}
        </div>
      </Card>

      {/* Table */}
      <Card padding={0}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '10px 16px', width: 40 }}>
                  <button
                    onClick={() => setSelected(isAllSelected ? [] : filtered.map(t => t.id))}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)', display: 'flex' }}>
                    {isAllSelected ? <CheckSquare size={14} style={{ color: 'var(--primary)' }} /> : <Square size={14} />}
                  </button>
                </th>
                {[
                  { key: 'date',        label: 'Date',        sortable: true  },
                  { key: 'person',      label: 'Person',      sortable: false },
                  { key: 'description', label: 'Description', sortable: false },
                  { key: 'category',    label: 'Category',    sortable: false },
                  { key: 'account',     label: 'Account',     sortable: false },
                  { key: 'amount',      label: 'Amount',      sortable: true  },
                  { key: 'type',        label: 'Type',        sortable: false },
                  { key: 'status',      label: 'Status',      sortable: false },
                ].map(col => (
                  <th key={col.key} style={{ padding: '10px 16px', textAlign: 'left', fontWeight: 600, fontSize: 11, color: 'var(--muted-foreground)', letterSpacing: '0.05em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
                    {col.sortable
                      ? <button onClick={() => toggleSort(col.key as any)} style={{ display: 'flex', alignItems: 'center', gap: 3, background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 600, color: sortCol === col.key ? 'var(--primary)' : 'var(--muted-foreground)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                          {col.label}
                          {sortCol === col.key && (sortDir === 'asc' ? <ChevronUp size={11}/> : <ChevronDown size={11}/>)}
                        </button>
                      : col.label
                    }
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(grouped).map(([group, txs]) => (
                <Fragment key={group}>
                  {groupBy !== 'none' && (
                    <tr key={`g-${group}`} style={{ background: 'var(--subtle)' }}>
                      <td colSpan={9} style={{ padding: '7px 16px', fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                        {groupBy === 'date' ? group : CATEGORIES.find(c => c.id === group)?.name || group}
                        <span style={{ marginLeft: 8, fontWeight: 400 }}>({txs.length})</span>
                      </td>
                    </tr>
                  )}
                  {txs.map(tx => {
                    const cat    = CATEGORIES.find(c => c.id === tx.category);
                    const acc    = ACCOUNTS.find(a => a.id === tx.account);
                    const person = PERSON_MAP[tx.person];
                    const isSel  = selected.includes(tx.id);
                    return (
                      <tr
                        key={tx.id}
                        className="tr-hover"
                        onClick={() => setSelected(p => p.includes(tx.id) ? p.filter(i => i !== tx.id) : [...p, tx.id])}
                        style={{ borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer', background: isSel ? 'rgba(16,185,129,0.04)' : 'transparent' }}
                      >
                        <td style={{ padding: '10px 16px' }} onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => setSelected(p => p.includes(tx.id) ? p.filter(i => i !== tx.id) : [...p, tx.id])}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)', display: 'flex' }}>
                            {isSel ? <CheckSquare size={14} style={{ color: 'var(--primary)' }} /> : <Square size={14} />}
                          </button>
                        </td>
                        <td style={{ padding: '10px 16px', fontFamily: "'JetBrains Mono'", fontSize: 11, color: 'var(--muted-foreground)', whiteSpace: 'nowrap' }}>
                          {tx.date}
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <Avatar label={person.name[0]} color={person.color} size={22} />
                            <span style={{ color: 'var(--foreground)', fontWeight: 500 }}>{person.name}</span>
                          </div>
                        </td>
                        <td style={{ padding: '10px 16px', maxWidth: 220 }}>
                          <div style={{ fontWeight: 500, color: 'var(--foreground)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {tx.description}
                          </div>
                          {tx.recurring && <span className="chip chip-blue" style={{ marginTop: 2 }}>↻</span>}
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          {cat && (
                            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <span>{cat.icon}</span>
                              <span style={{ color: 'var(--muted-foreground)', fontWeight: 500 }}>{cat.name.split(' ')[0]}</span>
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          {acc && (
                            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <span style={{ width: 7, height: 7, borderRadius: '50%', background: acc.color }} />
                              <span style={{ color: 'var(--muted-foreground)' }}>{acc.name.split(' ')[0]}</span>
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '10px 16px', whiteSpace: 'nowrap' }}>
                          <span style={{ fontFamily: "'JetBrains Mono'", fontWeight: 700, fontSize: 13, color: tx.amount > 0 ? 'var(--primary)' : 'var(--foreground)' }}>
                            {tx.amount > 0 ? '+' : ''}${Math.abs(tx.amount).toFixed(2)}
                          </span>
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          <span className={`chip ${tx.type === 'income' ? 'chip-emerald' : 'chip-orange'}`}>
                            {tx.type}
                          </span>
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          <span className="chip chip-emerald">✓ Cleared</span>
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div style={{ padding: '10px 18px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>
            Showing {filtered.length} of {TRANSACTIONS.length} transactions
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            {[1,2,3].map(p => (
              <button key={p} style={{ width: 28, height: 28, borderRadius: 6, fontSize: 12, fontWeight: 500, cursor: 'pointer', border: '1px solid var(--border)', background: p === 1 ? 'var(--primary)' : 'var(--card)', color: p === 1 ? 'white' : 'var(--foreground)' }}>
                {p}
              </button>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
};

export default Transactions;
