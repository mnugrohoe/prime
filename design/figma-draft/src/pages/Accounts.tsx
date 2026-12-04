import { type FC } from 'react';
import { Plus, TrendingUp, TrendingDown, ArrowLeftRight, ExternalLink } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts';
import { Card, SectionHeader, ProgressBar, StatPill } from '../components/ui';
import { ACCOUNTS, MONTHLY } from '../data/mockData';

const ACCOUNT_TYPES = ['All', 'Bank', 'Credit', 'Investment', 'Cash'];

const AccountCard: FC<{ account: typeof ACCOUNTS[0] }> = ({ account: acc }) => {
  const isCredit = acc.type === 'credit';
  const util = isCredit && acc.limit ? Math.round((Math.abs(acc.balance) / acc.limit) * 100) : null;
  const sparkData = MONTHLY.map((m, i) => ({ m: m.month, v: Math.abs(acc.balance) * (0.82 + i * 0.03) }));

  return (
    <div className="card-base card-hover" style={{ padding: 20, cursor: 'pointer' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 40, height: 40, borderRadius: 11, background: acc.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
            {acc.icon}
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--foreground)' }}>{acc.name}</div>
            <div style={{ fontSize: 11, color: 'var(--muted-foreground)', textTransform: 'capitalize', marginTop: 2 }}>{acc.type}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {acc.trend > 0 ? <TrendingUp size={13} style={{ color: 'var(--primary)' }} /> : acc.trend < 0 ? <TrendingDown size={13} style={{ color: 'var(--red)' }} /> : null}
          <span style={{ fontSize: 12, fontWeight: 600, color: acc.trend > 0 ? 'var(--primary)' : acc.trend < 0 ? 'var(--red)' : 'var(--muted-foreground)' }}>
            {acc.trend !== 0 ? `${acc.trend > 0 ? '+' : ''}${acc.trend}%` : '—'}
          </span>
        </div>
      </div>

      {/* Balance */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 26, fontFamily: "'JetBrains Mono'", fontWeight: 700, letterSpacing: '-0.04em', color: acc.balance < 0 ? 'var(--red)' : 'var(--foreground)', lineHeight: 1 }}>
          {acc.balance < 0 ? '-' : ''}${Math.abs(acc.balance).toLocaleString('en-US', { minimumFractionDigits: 2 })}
        </div>
        <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 4 }}>{acc.currency}</div>
      </div>

      {/* Sparkline */}
      <div style={{ height: 52, marginBottom: 12 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={sparkData}>
            <defs>
              <linearGradient id={`ag-${acc.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={acc.color} stopOpacity={0.2} />
                <stop offset="100%" stopColor={acc.color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="v" stroke={acc.color} strokeWidth={1.5} fill={`url(#ag-${acc.id})`} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Credit utilization */}
      {isCredit && util !== null && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5, fontSize: 11 }}>
            <span style={{ color: 'var(--muted-foreground)', fontWeight: 500 }}>Credit Utilization</span>
            <span style={{ fontWeight: 700, color: util > 30 ? 'var(--orange)' : 'var(--primary)' }}>{util}%</span>
          </div>
          <ProgressBar value={util} color={util > 30 ? 'var(--orange)' : 'var(--primary)'} size="md" />
          <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 5 }}>
            ${Math.abs(acc.balance).toLocaleString()} / ${acc.limit!.toLocaleString()} limit
          </div>
        </div>
      )}

      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, borderTop: '1px solid var(--border-subtle)', fontSize: 11 }}>
        <span style={{ color: 'var(--muted-foreground)' }}>Last: {acc.lastTx}</span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button style={{ display: 'flex', alignItems: 'center', gap: 3, color: 'var(--primary)', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', fontSize: 11 }}>
            <ArrowLeftRight size={11} /> Transfer
          </button>
          <button style={{ display: 'flex', alignItems: 'center', gap: 3, color: 'var(--muted-foreground)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 11 }}>
            <ExternalLink size={11} /> Details
          </button>
        </div>
      </div>
    </div>
  );
};

const Accounts: FC = () => {
  const totalAssets = ACCOUNTS.filter(a => a.balance > 0).reduce((s, a) => s + a.balance, 0);
  const totalLiab   = ACCOUNTS.filter(a => a.balance < 0).reduce((s, a) => s + Math.abs(a.balance), 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <SectionHeader
        title="Accounts"
        subtitle={`${ACCOUNTS.length} accounts connected`}
        action={<button className="btn-primary"><Plus size={13} /> Add Account</button>}
      />

      {/* Net worth summary */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
        <StatPill label="Total Assets"      value={`$${totalAssets.toLocaleString('en-US', { maximumFractionDigits: 0 })}`} color="var(--primary)" bg="var(--primary-subtle)" />
        <StatPill label="Total Liabilities" value={`$${totalLiab.toLocaleString('en-US', { maximumFractionDigits: 0 })}`}   color="var(--red)"     bg="var(--red-lt)"        />
        <StatPill label="Net Worth"         value={`$${(totalAssets - totalLiab).toLocaleString('en-US', { maximumFractionDigits: 0 })}`} color="#3b82f6" bg="var(--blue-lt)" />
      </div>

      {/* Cards by type */}
      {(['bank', 'savings', 'credit', 'investment', 'crypto', 'cash'] as const).map(type => {
        const accs = ACCOUNTS.filter(a => a.type === type);
        if (!accs.length) return null;
        const labels: Record<string, string> = { bank: 'Bank Accounts', savings: 'Savings', credit: 'Credit Cards', investment: 'Investments', crypto: 'Crypto', cash: 'Cash' };
        return (
          <div key={type}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--muted-foreground)', letterSpacing: '0.07em', textTransform: 'uppercase', marginBottom: 12 }}>
              {labels[type]}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
              {accs.map(acc => <AccountCard key={acc.id} account={acc} />)}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default Accounts;
