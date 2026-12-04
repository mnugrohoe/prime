// ── People ─────────────────────────────────────────────────────────────
export const PEOPLE = [
  { id: 'alex',   name: 'Alex Chen',   avatar: 'AC', color: '#3b82f6' },
  { id: 'morgan', name: 'Morgan Lee',  avatar: 'ML', color: '#8b5cf6' },
  { id: 'shared', name: 'Shared',      avatar: 'SH', color: '#64748b' },
];

// ── Categories ─────────────────────────────────────────────────────────
export const CATEGORIES = [
  { id: 'housing',       name: 'Housing',        icon: '🏠', color: '#64748b', budget: 2000, spent: 2000 },
  { id: 'food',          name: 'Food & Dining',  icon: '🍽️', color: '#f97316', budget: 800,  spent: 642  },
  { id: 'transport',     name: 'Transport',      icon: '🚗', color: '#3b82f6', budget: 300,  spent: 218  },
  { id: 'shopping',      name: 'Shopping',       icon: '🛍️', color: '#8b5cf6', budget: 500,  spent: 387  },
  { id: 'entertainment', name: 'Entertainment',  icon: '🎬', color: '#ec4899', budget: 200,  spent: 156  },
  { id: 'utilities',     name: 'Utilities',      icon: '⚡', color: '#f59e0b', budget: 250,  spent: 198  },
  { id: 'health',        name: 'Health',         icon: '💊', color: '#10b981', budget: 300,  spent: 89   },
  { id: 'education',     name: 'Education',      icon: '📚', color: '#06b6d4', budget: 400,  spent: 220  },
  { id: 'travel',        name: 'Travel',         icon: '✈️', color: '#14b8a6', budget: 600,  spent: 0    },
  { id: 'insurance',     name: 'Insurance',      icon: '🛡️', color: '#0ea5e9', budget: 400,  spent: 380  },
  { id: 'income',        name: 'Income',         icon: '💵', color: '#10b981', budget: 0,    spent: 0    },
  { id: 'investment',    name: 'Investment',     icon: '📈', color: '#8b5cf6', budget: 0,    spent: 0    },
];

// ── Accounts ────────────────────────────────────────────────────────────
export const ACCOUNTS = [
  { id: 'checking',   name: 'Chase Checking',    type: 'bank',       balance:  12480.50, currency: 'USD', icon: '🏦', color: '#3b82f6', trend:  3.2,  lastTx: '2m ago',   limit: null   },
  { id: 'savings',    name: 'Marcus Savings',    type: 'savings',    balance:  48200.00, currency: 'USD', icon: '💰', color: '#10b981', trend:  1.8,  lastTx: '1d ago',   limit: null   },
  { id: 'sapphire',   name: 'Chase Sapphire',    type: 'credit',     balance:  -3240.80, currency: 'USD', icon: '💳', color: '#8b5cf6', trend: -2.1,  lastTx: '4h ago',   limit: 15000  },
  { id: 'amex',       name: 'Amex Gold',         type: 'credit',     balance:  -1890.20, currency: 'USD', icon: '💳', color: '#f59e0b', trend: -0.8,  lastTx: '1d ago',   limit: 10000  },
  { id: 'fidelity',   name: 'Fidelity',          type: 'investment', balance:  94320.60, currency: 'USD', icon: '📈', color: '#14b8a6', trend:  6.4,  lastTx: '1d ago',   limit: null   },
  { id: 'coinbase',   name: 'Coinbase',          type: 'crypto',     balance:   8420.00, currency: 'USD', icon: '₿',  color: '#f97316', trend: 12.3,  lastTx: '3h ago',   limit: null   },
  { id: 'cash',       name: 'Cash',              type: 'cash',       balance:    840.00, currency: 'USD', icon: '💵', color: '#64748b', trend:  0,    lastTx: '3d ago',   limit: null   },
];

// ── Transactions ────────────────────────────────────────────────────────
export const TRANSACTIONS = [
  { id:  1, date: '2026-07-29', person: 'alex',   category: 'food',          description: 'Whole Foods Market',   amount: -124.50, currency: 'USD', account: 'checking', recurring: false, status: 'cleared', type: 'expense' },
  { id:  2, date: '2026-07-29', person: 'alex',   category: 'transport',     description: 'Uber',                 amount:  -18.40, currency: 'USD', account: 'sapphire', recurring: false, status: 'cleared', type: 'expense' },
  { id:  3, date: '2026-07-28', person: 'morgan', category: 'shopping',      description: 'Amazon.com',           amount:  -89.99, currency: 'USD', account: 'amex',     recurring: false, status: 'cleared', type: 'expense' },
  { id:  4, date: '2026-07-28', person: 'alex',   category: 'food',          description: 'Blue Bottle Coffee',   amount:  -14.20, currency: 'USD', account: 'sapphire', recurring: false, status: 'cleared', type: 'expense' },
  { id:  5, date: '2026-07-27', person: 'shared', category: 'utilities',     description: 'PG&E Electric',        amount: -142.80, currency: 'USD', account: 'checking', recurring: true,  status: 'cleared', type: 'expense' },
  { id:  6, date: '2026-07-27', person: 'alex',   category: 'health',        description: 'CVS Pharmacy',         amount:  -32.60, currency: 'USD', account: 'sapphire', recurring: false, status: 'cleared', type: 'expense' },
  { id:  7, date: '2026-07-26', person: 'morgan', category: 'entertainment', description: 'Netflix',              amount:  -22.99, currency: 'USD', account: 'amex',     recurring: true,  status: 'cleared', type: 'expense' },
  { id:  8, date: '2026-07-25', person: 'alex',   category: 'food',          description: 'Chipotle',             amount:  -28.40, currency: 'USD', account: 'checking', recurring: false, status: 'cleared', type: 'expense' },
  { id:  9, date: '2026-07-25', person: 'alex',   category: 'transport',     description: 'Shell Gas Station',    amount:  -62.10, currency: 'USD', account: 'sapphire', recurring: false, status: 'cleared', type: 'expense' },
  { id: 10, date: '2026-07-24', person: 'morgan', category: 'education',     description: 'Coursera Subscription',amount:  -49.00, currency: 'USD', account: 'amex',     recurring: true,  status: 'cleared', type: 'expense' },
  { id: 11, date: '2026-07-24', person: 'morgan', category: 'shopping',      description: 'Target',               amount: -156.30, currency: 'USD', account: 'sapphire', recurring: false, status: 'cleared', type: 'expense' },
  { id: 12, date: '2026-07-23', person: 'alex',   category: 'entertainment', description: 'Spotify Premium',      amount:  -10.99, currency: 'USD', account: 'amex',     recurring: true,  status: 'cleared', type: 'expense' },
  { id: 13, date: '2026-07-22', person: 'shared', category: 'housing',       description: 'Rent Payment',         amount: -2000.00,currency: 'USD', account: 'checking', recurring: true,  status: 'cleared', type: 'expense' },
  { id: 14, date: '2026-07-21', person: 'alex',   category: 'food',          description: "Trader Joe's",         amount:  -98.70, currency: 'USD', account: 'checking', recurring: false, status: 'cleared', type: 'expense' },
  { id: 15, date: '2026-07-15', person: 'shared', category: 'insurance',     description: 'GEICO Auto Insurance', amount: -189.00, currency: 'USD', account: 'checking', recurring: true,  status: 'cleared', type: 'expense' },
  { id: 16, date: '2026-07-01', person: 'alex',   category: 'income',        description: 'Salary — Acme Corp',   amount:  8500.00,currency: 'USD', account: 'checking', recurring: true,  status: 'cleared', type: 'income'  },
  { id: 17, date: '2026-07-01', person: 'morgan', category: 'income',        description: 'Freelance Payment',    amount:  2200.00,currency: 'USD', account: 'savings',  recurring: false, status: 'cleared', type: 'income'  },
  { id: 18, date: '2026-07-15', person: 'alex',   category: 'income',        description: 'Dividend — Fidelity',  amount:   340.80,currency: 'USD', account: 'fidelity', recurring: true,  status: 'cleared', type: 'income'  },
  { id: 19, date: '2026-07-10', person: 'alex',   category: 'health',        description: 'Gym Membership',       amount:  -49.99, currency: 'USD', account: 'checking', recurring: true,  status: 'cleared', type: 'expense' },
  { id: 20, date: '2026-07-08', person: 'morgan', category: 'food',          description: 'DoorDash',             amount:  -42.30, currency: 'USD', account: 'amex',     recurring: false, status: 'cleared', type: 'expense' },
];

// ── Monthly overview ────────────────────────────────────────────────────
export const MONTHLY = [
  { month: 'Jan', income: 10840, expense: 6920, savings: 3920, net: 142000 },
  { month: 'Feb', income: 10840, expense: 7240, savings: 3600, net: 145600 },
  { month: 'Mar', income: 11200, expense: 6800, savings: 4400, net: 150000 },
  { month: 'Apr', income: 10840, expense: 8100, savings: 2740, net: 152740 },
  { month: 'May', income: 10840, expense: 7350, savings: 3490, net: 156230 },
  { month: 'Jun', income: 12400, expense: 7100, savings: 5300, net: 161530 },
  { month: 'Jul', income: 11040, expense: 5840, savings: 5200, net: 166730 },
];

export const FORECAST = [
  { month: 'Aug', income: 10840, expense: 7200, savings: 3640, net: 170370, forecast: true },
  { month: 'Sep', income: 10840, expense: 7000, savings: 3840, net: 174210, forecast: true },
  { month: 'Oct', income: 10840, expense: 7400, savings: 3440, net: 177650, forecast: true },
];

// ── Income sources ──────────────────────────────────────────────────────
export const INCOME_SOURCES = [
  { source: 'Salary',     amount: 8500, color: '#10b981' },
  { source: 'Freelance',  amount: 2200, color: '#3b82f6' },
  { source: 'Dividends',  amount:  341, color: '#8b5cf6' },
  { source: 'Interest',   amount:  120, color: '#f59e0b' },
  { source: 'Other',      amount:   80, color: '#64748b' },
];

// ── Savings goals ───────────────────────────────────────────────────────
export const GOALS = [
  { id: 1, name: 'Emergency Fund', icon: '🛡️', target: 25000, current: 18400, color: '#10b981', deadline: 'Dec 2026' },
  { id: 2, name: 'Japan Trip',     icon: '🗾', target:  6000, current:  3240, color: '#3b82f6', deadline: 'Mar 2027' },
  { id: 3, name: 'New Car',        icon: '🚗', target: 35000, current:  8500, color: '#8b5cf6', deadline: 'Sep 2027' },
  { id: 4, name: 'Down Payment',   icon: '🏠', target: 80000, current: 48200, color: '#f59e0b', deadline: 'Jun 2028' },
];

// ── Debts ───────────────────────────────────────────────────────────────
export const DEBTS = [
  { id: 1, name: 'Student Loan',    lender: 'Navient',           balance: 18400, original: 32000, rate: 4.5,  monthly: 380, nextDue: '2026-08-05', color: '#ef4444' },
  { id: 2, name: 'Car Loan',        lender: 'Toyota Financial',  balance: 12800, original: 22000, rate: 3.9,  monthly: 420, nextDue: '2026-08-10', color: '#f97316' },
  { id: 3, name: 'Chase Sapphire',  lender: 'Chase',             balance:  3241, original:  3241, rate: 22.99,monthly: 100, nextDue: '2026-08-18', color: '#8b5cf6' },
];

// ── Recurring ───────────────────────────────────────────────────────────
export const RECURRING = [
  { id: 1, name: 'Rent',         amount: 2000.00, due:  1, category: 'housing',       account: 'checking', status: 'active', icon: '🏠' },
  { id: 2, name: 'Gym',          amount:   49.99, due:  5, category: 'health',        account: 'checking', status: 'active', icon: '💪' },
  { id: 3, name: 'Internet',     amount:   89.99, due: 12, category: 'utilities',     account: 'checking', status: 'active', icon: '📡' },
  { id: 4, name: 'GEICO Auto',   amount:  189.00, due: 15, category: 'insurance',     account: 'checking', status: 'active', icon: '🛡️' },
  { id: 5, name: 'Netflix',      amount:   22.99, due: 26, category: 'entertainment', account: 'amex',     status: 'active', icon: '🎬' },
  { id: 6, name: 'Spotify',      amount:   10.99, due: 23, category: 'entertainment', account: 'amex',     status: 'active', icon: '🎵' },
  { id: 7, name: 'Adobe CC',     amount:   54.99, due: 20, category: 'education',     account: 'amex',     status: 'active', icon: '🎨' },
  { id: 8, name: 'Coursera',     amount:   49.00, due: 24, category: 'education',     account: 'amex',     status: 'paused', icon: '📚' },
];

// ── AI Insights ─────────────────────────────────────────────────────────
export const AI_INSIGHTS = [
  { id: 1, severity: 'warn',    icon: '📈', title: 'Food spending up 18%',       body: 'You\'ve spent $642 on food — 18% above your monthly avg of $544.',      action: 'View breakdown' },
  { id: 2, severity: 'tip',     icon: '💡', title: 'Save an extra $340',         body: 'Based on current income & expenses, you can redirect $340 to savings.',  action: 'See how' },
  { id: 3, severity: 'warn',    icon: '📅', title: 'Shopping budget at 77%',     body: '3 days remain in July. Consider pausing discretionary purchases.',       action: 'View budget' },
  { id: 4, severity: 'alert',   icon: '⚡', title: 'Unusually high utility bill', body: 'PG&E charge ($143) is 38% above your 3-month avg of $103.',              action: 'Compare history' },
  { id: 5, severity: 'tip',     icon: '🔄', title: 'Unused subscription',        body: 'Coursera ($49/mo) has had no activity in 87 days.',                      action: 'Manage' },
];

// ── Heatmap ─────────────────────────────────────────────────────────────
export const HEATMAP: { week: number; day: number; value: number }[] = (() => {
  const d: { week: number; day: number; value: number }[] = [];
  for (let w = 0; w < 14; w++)
    for (let day = 0; day < 7; day++)
      d.push({ week: w, day, value: Math.random() > 0.25 ? Math.floor(Math.random() * 450) : 0 });
  return d;
})();

// ── Weekly spending pattern ─────────────────────────────────────────────
export const DAILY = [
  { day: 'Mon', amount: 124 },
  { day: 'Tue', amount:  89 },
  { day: 'Wed', amount: 234 },
  { day: 'Thu', amount:  56 },
  { day: 'Fri', amount: 312 },
  { day: 'Sat', amount: 445 },
  { day: 'Sun', amount: 178 },
];

// ── Upcoming bills ──────────────────────────────────────────────────────
export const UPCOMING = [
  { name: 'Rent',          amount: 2000.00, due: 'Aug 1',  daysLeft: 3,  icon: '🏠', urgent: true  },
  { name: 'Student Loan',  amount:  380.00, due: 'Aug 5',  daysLeft: 7,  icon: '🎓', urgent: false },
  { name: 'Internet',      amount:   89.99, due: 'Aug 12', daysLeft: 14, icon: '📡', urgent: false },
  { name: 'GEICO Auto',    amount:  189.00, due: 'Aug 15', daysLeft: 17, icon: '🛡️', urgent: false },
  { name: 'Adobe CC',      amount:   54.99, due: 'Aug 20', daysLeft: 22, icon: '🎨', urgent: false },
  { name: 'Coursera',      amount:   49.00, due: 'Aug 24', daysLeft: 26, icon: '📚', urgent: false },
];

// ── Net-worth growth (for assets page) ─────────────────────────────────
export const NW_GROWTH = [
  { month: 'Jan', value: 142000 },
  { month: 'Feb', value: 145600 },
  { month: 'Mar', value: 150000 },
  { month: 'Apr', value: 152740 },
  { month: 'May', value: 156230 },
  { month: 'Jun', value: 161530 },
  { month: 'Jul', value: 166730 },
];

// ── Calendar events ─────────────────────────────────────────────────────
export const CAL_EVENTS: Record<number, { label: string; color: string; type: string }[]> = {
   1: [{ label: 'Rent $2,000',    color: '#ef4444', type: 'bill'   }],
   5: [{ label: 'Gym $50',        color: '#10b981', type: 'sub'    }],
  12: [{ label: 'Internet $90',   color: '#3b82f6', type: 'bill'   }],
  15: [{ label: 'GEICO $189',     color: '#f97316', type: 'bill'   },
       { label: '💰 Salary',      color: '#10b981', type: 'income' }],
  18: [{ label: 'Chase Due',      color: '#8b5cf6', type: 'debt'   }],
  20: [{ label: 'Adobe $55',      color: '#ec4899', type: 'sub'    }],
  23: [{ label: 'Spotify $11',    color: '#10b981', type: 'sub'    }],
  24: [{ label: 'Coursera $49',   color: '#06b6d4', type: 'sub'    }],
  26: [{ label: 'Netflix $23',    color: '#ef4444', type: 'sub'    }],
  29: [{ label: 'Today',          color: '#10b981', type: 'today'  }],
};

// ── Home Assets ─────────────────────────────────────────────────────────
export const HOME_ASSETS = [
  { id: 'AST-000001', name: 'AC Living Room',    category: 'HVAC',        brand: 'Daikin',    model: 'FTKC35',        purchaseDate: '2021-06-15', purchasePrice: 4200, warrantyEnd: '2026-06-15', location: 'Living Room', status: 'Active',             condition: 'Good',          expectedLifetime: 10, nextMaintenance: '2026-09-01', lastMaintenance: '2026-06-01', totalMaintenanceCost: 650,  icon: '❄️', color: '#2b8fd9' },
  { id: 'AST-000002', name: 'AC Bedroom',         category: 'HVAC',        brand: 'Daikin',    model: 'FTKC25',        purchaseDate: '2022-03-20', purchasePrice: 3500, warrantyEnd: '2027-03-20', location: 'Master Bedroom', status: 'Active',          condition: 'Excellent',     expectedLifetime: 10, nextMaintenance: '2026-09-15', lastMaintenance: '2026-06-15', totalMaintenanceCost: 200,  icon: '❄️', color: '#2b8fd9' },
  { id: 'AST-000003', name: 'Refrigerator',       category: 'Kitchen',     brand: 'Samsung',   model: 'RS64T5F01B4',   purchaseDate: '2020-01-10', purchasePrice: 8500, warrantyEnd: '2025-01-10', location: 'Kitchen',     status: 'Active',             condition: 'Good',          expectedLifetime: 15, nextMaintenance: '2026-08-10', lastMaintenance: '2026-02-10', totalMaintenanceCost: 380,  icon: '🧊', color: '#5bbfbe' },
  { id: 'AST-000004', name: 'Washing Machine',    category: 'Appliance',   brand: 'LG',        model: 'F2V5GYP0W',     purchaseDate: '2021-08-05', purchasePrice: 5200, warrantyEnd: '2026-08-05', location: 'Laundry Room',status: 'Under Maintenance',  condition: 'Fair',          expectedLifetime: 12, nextMaintenance: '2026-08-20', lastMaintenance: '2026-01-20', totalMaintenanceCost: 920,  icon: '🫧', color: '#f97316' },
  { id: 'AST-000005', name: 'Water Pump',         category: 'Plumbing',    brand: 'Grundfos',  model: 'CM-5',          purchaseDate: '2019-04-12', purchasePrice: 2800, warrantyEnd: '2022-04-12', location: 'Utility Room',status: 'Active',             condition: 'Needs Attention',expectedLifetime: 10, nextMaintenance: '2026-07-30', lastMaintenance: '2025-07-30', totalMaintenanceCost: 1200, icon: '💧', color: '#ef4444' },
  { id: 'AST-000006', name: 'Water Heater',       category: 'Plumbing',    brand: 'Rheem',     model: 'PROEL40',       purchaseDate: '2020-11-22', purchasePrice: 3100, warrantyEnd: '2025-11-22', location: 'Utility Room',status: 'Active',             condition: 'Good',          expectedLifetime: 12, nextMaintenance: '2026-11-22', lastMaintenance: '2025-11-22', totalMaintenanceCost: 450,  icon: '🔥', color: '#f59e0b' },
  { id: 'AST-000007', name: 'Generator',          category: 'Electrical',  brand: 'Honda',     model: 'EU3000IS',      purchaseDate: '2022-09-01', purchasePrice: 6500, warrantyEnd: '2025-09-01', location: 'Garage',      status: 'Active',             condition: 'Good',          expectedLifetime: 15, nextMaintenance: '2027-03-01', lastMaintenance: '2026-03-01', totalMaintenanceCost: 300,  icon: '⚡', color: '#8b5cf6' },
  { id: 'AST-000008', name: 'CCTV System',        category: 'Security',    brand: 'Hikvision', model: 'DS-7608NI-Q2',  purchaseDate: '2023-02-14', purchasePrice: 4800, warrantyEnd: '2026-02-14', location: 'Whole House', status: 'Active',             condition: 'Excellent',     expectedLifetime: 8,  nextMaintenance: '2027-02-14', lastMaintenance: '2026-02-14', totalMaintenanceCost: 150,  icon: '📹', color: '#64748b' },
];

// ── Maintenance Schedule ────────────────────────────────────────────────
export const MAINTENANCE_SCHEDULE = [
  { id: 'MNT-000001', assetId: 'AST-000001', assetName: 'AC Living Room',  type: 'Preventive Maintenance', lastDate: '2026-06-01', nextDate: '2026-09-01', interval: '3 months',  estimatedCost: 250, status: 'Upcoming', priority: 'High',   vendor: 'CoolAir Services',  daysUntil: 7  },
  { id: 'MNT-000002', assetId: 'AST-000005', assetName: 'Water Pump',       type: 'Inspection',             lastDate: '2025-07-30', nextDate: '2026-07-30', interval: '12 months', estimatedCost: 150, status: 'Overdue',  priority: 'High',   vendor: 'AquaTech',           daysUntil: -26 },
  { id: 'MNT-000003', assetId: 'AST-000003', assetName: 'Refrigerator',     type: 'Cleaning',               lastDate: '2026-02-10', nextDate: '2026-08-10', interval: '6 months',  estimatedCost: 80,  status: 'Upcoming', priority: 'Medium', vendor: 'Self',               daysUntil: 14 },
  { id: 'MNT-000004', assetId: 'AST-000004', assetName: 'Washing Machine',  type: 'Repair',                 lastDate: '2026-01-20', nextDate: '2026-08-20', interval: null,        estimatedCost: 480, status: 'Scheduled',priority: 'High',   vendor: 'LG Service Center',  daysUntil: 24 },
  { id: 'MNT-000005', assetId: 'AST-000002', assetName: 'AC Bedroom',       type: 'Preventive Maintenance', lastDate: '2026-06-15', nextDate: '2026-09-15', interval: '3 months',  estimatedCost: 250, status: 'Upcoming', priority: 'Medium', vendor: 'CoolAir Services',   daysUntil: 21 },
  { id: 'MNT-000006', assetId: 'AST-000006', assetName: 'Water Heater',     type: 'Inspection',             lastDate: '2025-11-22', nextDate: '2026-11-22', interval: '12 months', estimatedCost: 120, status: 'Scheduled',priority: 'Low',    vendor: 'PlumbRight',         daysUntil: 89 },
];

// ── Asset Parts ─────────────────────────────────────────────────────────
export const ASSET_PARTS = [
  { id: 'PART-000001', assetId: 'AST-000001', assetName: 'AC Living Room', name: 'Air Filter',    lastReplacement: '2026-06-10', nextReplacement: '2026-09-10', condition: 'Good',         status: 'Upcoming',    daysUntil: 16, estimatedPrice: 120 },
  { id: 'PART-000002', assetId: 'AST-000001', assetName: 'AC Living Room', name: 'Capacitor',     lastReplacement: '2024-01-15', nextReplacement: '2026-01-15', condition: 'Needs Attention', status: 'Overdue',  daysUntil: -196, estimatedPrice: 350 },
  { id: 'PART-000003', assetId: 'AST-000003', assetName: 'Refrigerator',   name: 'Water Filter',  lastReplacement: '2026-02-20', nextReplacement: '2026-08-20', condition: 'Fair',         status: 'Due',         daysUntil: 24, estimatedPrice: 180 },
  { id: 'PART-000004', assetId: 'AST-000005', assetName: 'Water Pump',     name: 'Impeller',      lastReplacement: '2023-04-12', nextReplacement: '2026-04-12', condition: 'Critical',     status: 'Overdue',     daysUntil: -105, estimatedPrice: 420 },
  { id: 'PART-000005', assetId: 'AST-000002', assetName: 'AC Bedroom',     name: 'Remote Battery',lastReplacement: '2026-01-01', nextReplacement: '2026-07-01', condition: 'Fair',         status: 'Overdue',     daysUntil: -54, estimatedPrice: 15  },
];

// ── Home Tasks ──────────────────────────────────────────────────────────
export const HOME_TASKS = [
  { id: 'TASK-000001', name: 'Clean AC Filters',     category: 'Cleaning',    location: 'Living Room', assignedTo: 'Alex',   priority: 'High',   dueDate: '2026-07-31', frequency: 'Monthly',   status: 'Todo',        icon: '🧹' },
  { id: 'TASK-000002', name: 'Take Out Trash',        category: 'Cleaning',    location: 'Whole House', assignedTo: 'Morgan', priority: 'Medium', dueDate: '2026-07-29', frequency: 'Weekly',    status: 'Done',        icon: '🗑️' },
  { id: 'TASK-000003', name: 'Mow the Lawn',          category: 'Gardening',   location: 'Garden',      assignedTo: 'Alex',   priority: 'Medium', dueDate: '2026-08-02', frequency: 'Biweekly',  status: 'Todo',        icon: '🌿' },
  { id: 'TASK-000004', name: 'Refill Water Dispenser',category: 'Household',   location: 'Kitchen',     assignedTo: 'Morgan', priority: 'Low',    dueDate: '2026-07-30', frequency: 'Weekly',    status: 'In Progress', icon: '💧' },
  { id: 'TASK-000005', name: 'Deep Clean Bathroom',   category: 'Cleaning',    location: 'Bathroom',    assignedTo: 'Alex',   priority: 'Medium', dueDate: '2026-08-05', frequency: 'Monthly',   status: 'Todo',        icon: '🚿' },
  { id: 'TASK-000006', name: 'Change Bedsheets',      category: 'Household',   location: 'Bedrooms',    assignedTo: 'Morgan', priority: 'Low',    dueDate: '2026-08-01', frequency: 'Weekly',    status: 'Todo',        icon: '🛏️' },
  { id: 'TASK-000007', name: 'Pest Control Check',    category: 'Maintenance', location: 'Whole House', assignedTo: 'Alex',   priority: 'Low',    dueDate: '2026-08-15', frequency: 'Quarterly', status: 'Todo',        icon: '🪲' },
  { id: 'TASK-000008', name: 'Vacuum All Rooms',      category: 'Cleaning',    location: 'Whole House', assignedTo: 'Morgan', priority: 'Medium', dueDate: '2026-07-29', frequency: 'Weekly',    status: 'Done',        icon: '🧹' },
];

// ── Vendors ─────────────────────────────────────────────────────────────
export const VENDORS = [
  { id: 'VND-000001', name: 'CoolAir Services',    serviceType: 'HVAC',         contact: 'David Tan',   phone: '+62-812-3456-7890', email: 'david@coolair.id',    rating: 5, notes: 'Certified Daikin technician. Fast response.' },
  { id: 'VND-000002', name: 'AquaTech Plumbing',   serviceType: 'Plumbing',     contact: 'Rudi Santoso',phone: '+62-815-9876-5432', email: 'rudi@aquatech.id',    rating: 4, notes: 'Good for water pump and heater repairs.' },
  { id: 'VND-000003', name: 'LG Service Center',   serviceType: 'Appliances',   contact: 'Service Desk',phone: '+62-021-500-5454',  email: 'service@lgindonesia.com', rating: 4, notes: 'Official LG authorized service.' },
  { id: 'VND-000004', name: 'PlumbRight',           serviceType: 'Plumbing',     contact: 'Budi Prasetyo',phone: '+62-813-2233-4455',email: 'budi@plumbright.id',  rating: 3, notes: 'Available for emergency calls 24/7.' },
  { id: 'VND-000005', name: 'HomeFix Solutions',    serviceType: 'General',      contact: 'Andi Wijaya', phone: '+62-877-8899-0011', email: 'andi@homefix.id',     rating: 5, notes: 'Excellent all-around handyman service.' },
  { id: 'VND-000006', name: 'SecureTech CCTV',      serviceType: 'Security',     contact: 'Hendra',      phone: '+62-822-6677-8899', email: 'hendra@securetech.id',rating: 4, notes: 'Hikvision certified installer.' },
];

// ── Important Dates ─────────────────────────────────────────────────────
export const IMPORTANT_DATES = [
  { id: 'REM-000001', title: 'AC Living Room Warranty Expiry', category: 'Warranty',     date: '2026-06-15', daysUntil: -40, relatedAsset: 'AST-000001', priority: 'High',   status: 'Expired',  icon: '⚠️', color: '#ef4444' },
  { id: 'REM-000002', title: 'Washing Machine Warranty',       category: 'Warranty',     date: '2026-08-05', daysUntil: 10,  relatedAsset: 'AST-000004', priority: 'High',   status: 'Upcoming', icon: '📋', color: '#f97316' },
  { id: 'REM-000003', title: 'Property Tax Due',               category: 'Tax',          date: '2026-09-30', daysUntil: 66,  relatedAsset: null,         priority: 'High',   status: 'Upcoming', icon: '🏛️', color: '#8b5cf6' },
  { id: 'REM-000004', title: 'Home Insurance Renewal',         category: 'Insurance',    date: '2026-10-15', daysUntil: 81,  relatedAsset: null,         priority: 'Medium', status: 'Upcoming', icon: '🛡️', color: '#3b82f6' },
  { id: 'REM-000005', title: 'Annual Deep Cleaning',           category: 'Maintenance',  date: '2026-12-01', daysUntil: 128, relatedAsset: null,         priority: 'Low',    status: 'Upcoming', icon: '🧹', color: '#1b9e98' },
  { id: 'REM-000006', title: 'Water Heater Warranty',          category: 'Warranty',     date: '2025-11-22', daysUntil: -250,relatedAsset: 'AST-000006', priority: 'Medium', status: 'Expired',  icon: '⚠️', color: '#ef4444' },
];
