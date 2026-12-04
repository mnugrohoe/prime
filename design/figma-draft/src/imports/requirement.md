# Home Management App — Requirements

## 1. Overview

**Home Management App** adalah aplikasi untuk membantu mengelola operasional rumah secara terpusat, dengan fokus pada:

- Budget dan keuangan rumah tangga
- Asset management
- Service & maintenance aset
- Pengelolaan pekerjaan rumah
- Pengingat hari penting
- Rekomendasi penggantian part dan maintenance berikutnya
- Dashboard kondisi dan kebutuhan rumah

Aplikasi dirancang menggunakan **Google Sheets sebagai database**, dengan struktur database yang mengikuti model data/relasi yang jelas agar dapat dikembangkan menjadi database yang lebih proper di kemudian hari.

---

## 2. Goals

Aplikasi harus membantu user untuk:

1. Mengetahui kondisi keuangan rumah secara cepat.
2. Mengetahui aset apa saja yang dimiliki dan statusnya.
3. Mengetahui aset mana yang membutuhkan maintenance.
4. Mengetahui kapan service berikutnya dilakukan.
5. Mengetahui part/component apa yang perlu diganti.
6. Mendapatkan suggestion untuk maintenance atau replacement berikutnya.
7. Mengatur dan memonitor pekerjaan rumah.
8. Mengingat hari penting dan aktivitas terkait rumah.
9. Memiliki satu centralized view untuk seluruh kebutuhan home management.

---

# 3. Core Modules

## 3.1 Dashboard

Dashboard menjadi halaman utama aplikasi.

### Informasi utama

- Total budget bulan berjalan
- Total pengeluaran bulan berjalan
- Sisa budget
- Outstanding payment
- Upcoming maintenance
- Overdue maintenance
- Asset yang membutuhkan perhatian
- Upcoming important dates
- Today's household tasks
- Upcoming household tasks

### Quick action

User dapat melakukan aksi cepat:

- Add Expense
- Add Income
- Add Asset
- Add Maintenance
- Add Task
- Add Important Date
- Add Service Record

### Dashboard priority

Sistem harus dapat menampilkan **Priority / Attention List**, contoh:

```text
⚠ AC Living Room
Maintenance overdue 12 days

⚠ Water Pump
Recommended service in 5 days

⚠ Refrigerator
Filter replacement due in 20 days

✓ Electricity Bill
Paid

✓ Cleaning Task
Completed
```

---

# 4. Budget Management

## 4.1 Budget

User dapat membuat budget berdasarkan periode.

### Fields

- Budget ID
- Period
- Category
- Budget Amount
- Actual Amount
- Remaining Amount
- Status
- Notes

### Budget period

Minimal mendukung:

- Monthly
- Yearly

### Budget category

Contoh:

- Electricity
- Water
- Internet
- Gas
- Groceries
- Cleaning
- Maintenance
- Transportation
- Household Supplies
- Subscription
- Emergency
- Others

---

## 4.2 Income

Sistem dapat menyimpan sumber pemasukan.

### Fields

- Income ID
- Date
- Source
- Category
- Amount
- Account
- Notes

---

## 4.3 Expense

Setiap pengeluaran dicatat sebagai transaksi.

### Fields

- Expense ID
- Date
- Category
- Subcategory
- Amount
- Payment Method
- Account
- Related Asset
- Related Maintenance
- Vendor
- Receipt URL
- Notes

### Expense status

- Planned
- Pending
- Paid
- Cancelled

---

## 4.4 Recurring Expense

Sistem dapat mendukung pengeluaran berulang.

Contoh:

- Internet
- Electricity
- Water
- Subscription
- Security
- Cleaning service

### Fields

- Recurring Expense ID
- Name
- Category
- Amount
- Frequency
- Start Date
- End Date
- Next Due Date
- Payment Method
- Auto Generate
- Status

---

# 5. Asset Management

## 5.1 Asset Registry

Semua aset rumah harus dapat dicatat secara terpusat.

Contoh aset:

- Air Conditioner
- Refrigerator
- Washing Machine
- Water Pump
- Water Heater
- Stove
- TV
- Furniture
- Electronic Devices
- Vehicle
- Plumbing Equipment
- Electrical Equipment

### Asset fields

- Asset ID
- Asset Name
- Asset Category
- Brand
- Model
- Serial Number
- Purchase Date
- Purchase Price
- Warranty Start
- Warranty End
- Location
- Current Status
- Condition
- Expected Lifetime
- Vendor / Supplier
- Warranty Document URL
- Manual URL
- Photo URL
- Notes

### Asset status

- Active
- Under Maintenance
- Broken
- Retired
- Replaced
- Sold

### Asset condition

- Excellent
- Good
- Fair
- Needs Attention
- Critical

---

# 6. Asset Lifecycle

Setiap asset harus memiliki lifecycle.

```text
Purchased
   ↓
Active
   ↓
Maintenance
   ↓
Repair / Replacement
   ↓
Active
   ↓
Retired
```

Sistem harus dapat menyimpan histori lifecycle asset.

### Lifecycle fields

- Lifecycle ID
- Asset ID
- Event Type
- Event Date
- Old Status
- New Status
- Cost
- Notes

---

# 7. Service & Maintenance Management

## 7.1 Maintenance Schedule

Setiap aset dapat memiliki jadwal maintenance.

### Maintenance fields

- Maintenance ID
- Asset ID
- Maintenance Type
- Schedule Type
- Last Maintenance Date
- Next Maintenance Date
- Maintenance Interval
- Estimated Cost
- Priority
- Status
- Vendor
- Notes

### Maintenance type

- Inspection
- Cleaning
- Preventive Maintenance
- Repair
- Replacement
- Calibration
- Refill
- Other

### Schedule type

- Fixed Date
- Interval
- Usage Based
- Manual

---

# 8. Maintenance History

Setiap maintenance yang dilakukan harus tercatat sebagai histori.

### Fields

- Maintenance Record ID
- Asset ID
- Maintenance ID
- Date
- Service Type
- Vendor
- Technician
- Cost
- Parts Used
- Description
- Result
- Next Maintenance Date
- Warranty
- Receipt URL
- Photo URL
- Notes

---

# 9. Part / Component Management

Aplikasi harus dapat mencatat komponen atau part yang digunakan oleh sebuah aset.

Contoh:

```text
Asset: AC Living Room

Components:
- Air Filter
- Capacitor
- Fan Motor
- Refrigerant
- Remote Battery
```

### Part fields

- Part ID
- Asset ID
- Part Name
- Part Category
- Part Number
- Brand
- Installation Date
- Expected Lifetime
- Last Replacement Date
- Expected Replacement Date
- Current Condition
- Stock Quantity
- Minimum Stock
- Estimated Price
- Supplier
- Supplier URL
- Notes

---

# 10. Replacement Recommendation

Sistem harus dapat memberikan rekomendasi penggantian part.

### Trigger recommendation

Recommendation dapat dibuat berdasarkan:

- Umur part
- Jumlah penggunaan
- Maintenance history
- Condition
- Failure history
- Manufacturer recommendation
- Last replacement date
- Expected lifetime

### Recommendation status

- Recommended
- Upcoming
- Due
- Overdue
- Replaced
- Dismissed

### Example

```text
AC Living Room

Air Filter
Last replacement: 10 June 2026
Recommended interval: 3 months
Next replacement: 10 September 2026

Status: UPCOMING
```

---

# 11. Maintenance Suggestion Engine

Sistem dapat menghasilkan suggestion berdasarkan data yang tersedia.

Contoh:

```text
Suggestion

1. AC Bedroom
   Service recommended in 15 days.

2. Water Pump
   Inspection overdue by 7 days.

3. Refrigerator
   Filter replacement recommended.

4. Washing Machine
   Estimated maintenance due next month.
```

Suggestion harus memiliki:

- Suggestion ID
- Asset ID
- Part ID
- Suggestion Type
- Reason
- Recommended Action
- Recommended Date
- Estimated Cost
- Priority
- Status

---

# 12. Vendor / Service Provider Management

User dapat menyimpan vendor atau service provider.

### Fields

- Vendor ID
- Vendor Name
- Service Type
- Contact Person
- Phone
- Email
- Address
- Rating
- Notes

### Vendor relation

Vendor dapat digunakan oleh:

- Maintenance
- Repair
- Asset Purchase
- Part Purchase

---

# 13. Household Task Management

Aplikasi harus dapat mengelola pekerjaan rumah.

Contoh:

- Cleaning
- Laundry
- Gardening
- Refill gas
- Refill water
- Take out trash
- Change bedsheet
- Deep cleaning
- Pest control

### Task fields

- Task ID
- Task Name
- Category
- Location
- Assigned To
- Priority
- Due Date
- Frequency
- Status
- Estimated Duration
- Notes

### Task status

- Todo
- In Progress
- Done
- Skipped
- Cancelled

---

# 14. Recurring Household Tasks

Task dapat dibuat berulang.

### Frequency

- Daily
- Weekly
- Biweekly
- Monthly
- Quarterly
- Yearly
- Custom

Sistem harus dapat membuat next occurrence secara otomatis berdasarkan recurrence rule.

---

# 15. Important Dates & Reminders

Aplikasi harus mempunyai modul untuk hari atau tanggal penting.

Contoh:

- Birthday
- Anniversary
- Warranty Expiry
- Insurance Expiry
- Contract Expiry
- Property Tax
- Vehicle Tax
- Renewal
- Service Due Date
- Important Family Event

### Fields

- Reminder ID
- Title
- Category
- Date
- Time
- Recurrence
- Reminder Before
- Related Asset
- Related Person
- Notes
- Status

### Reminder configuration

User dapat memilih pengingat:

- 1 day before
- 3 days before
- 7 days before
- 14 days before
- 30 days before
- Custom

---

# 16. Notification & Attention Center

Sistem harus menyediakan centralized notification center.

Kategori:

- Maintenance Due
- Maintenance Overdue
- Part Replacement
- Budget Alert
- Payment Due
- Warranty Expiring
- Important Date
- Household Task
- Low Stock Part

### Priority

- Critical
- High
- Medium
- Low

---

# 17. Search & Filter

Sistem harus mendukung pencarian dan filtering.

### Search

User dapat mencari:

- Asset
- Part
- Vendor
- Expense
- Maintenance
- Task
- Reminder

### Filter

Contoh:

- Category
- Status
- Date
- Location
- Priority
- Vendor
- Asset
- Cost range

---

# 18. Relationship / Data Model

Karena database menggunakan Google Sheets, struktur data harus tetap mengikuti relational model.

Relasi utama:

```text
Household
   │
   ├── Assets
   │      ├── Asset Parts
   │      ├── Maintenance
   │      │      └── Maintenance Parts
   │      └── Lifecycle History
   │
   ├── Budget
   │      └── Expenses
   │
   ├── Vendors
   │
   ├── Household Tasks
   │
   └── Important Dates / Reminders
```

### Recommended Google Sheets tabs

```text
CONFIG
HOUSEHOLDS
USERS
ASSETS
ASSET_PARTS
ASSET_LIFECYCLE
MAINTENANCE_SCHEDULE
MAINTENANCE_RECORDS
MAINTENANCE_PARTS
VENDORS
BUDGETS
INCOMES
EXPENSES
RECURRING_EXPENSES
HOUSEHOLD_TASKS
TASK_RECURRENCES
IMPORTANT_DATES
REMINDERS
NOTIFICATIONS
ATTACHMENTS
AUDIT_LOG
```

---

# 19. ID Convention

Setiap entity harus mempunyai unique ID.

Contoh:

```text
AST-000001
PART-000001
MNT-000001
EXP-000001
INC-000001
TASK-000001
REM-000001
VND-000001
BUD-000001
```

Google Sheets tidak boleh menjadi sumber unique ID hanya berdasarkan row number, karena row dapat berubah.

---

# 20. Database Principles

Google Sheets digunakan sebagai database layer, tetapi desain harus tetap database-oriented.

### Rules

1. Setiap row merepresentasikan satu record.
2. Setiap table memiliki Primary Key.
3. Relationship menggunakan ID, bukan nama.
4. Jangan menggunakan merged cells pada database sheets.
5. Header harus konsisten.
6. Jangan menyimpan calculated value sebagai source of truth jika dapat dihitung dari transaction data.
7. Timestamp harus disimpan untuk record penting.
8. Created By dan Updated By sebaiknya tersedia pada entity utama.
9. Status menggunakan predefined values.
10. Reference data dipisahkan ke CONFIG/master data.

---

# 21. Master Data

CONFIG sheet digunakan untuk data referensi.

Contoh:

```text
ASSET_CATEGORY
MAINTENANCE_TYPE
EXPENSE_CATEGORY
TASK_CATEGORY
REMINDER_CATEGORY
PAYMENT_METHOD
STATUS
PRIORITY
LOCATION
FREQUENCY
```

Tujuannya agar dropdown dan business logic tidak hard-coded di frontend.

---

# 22. Audit Trail

Perubahan data penting harus dapat dilacak.

### Fields

- Audit ID
- Timestamp
- User
- Entity
- Entity ID
- Action
- Old Value
- New Value

Action:

- CREATE
- UPDATE
- DELETE
- STATUS_CHANGE

---

# 23. Attachment Management

Dokumen atau foto tidak disimpan langsung di Google Sheets.

Google Sheets hanya menyimpan reference.

Contoh:

```text
Asset Manual → Google Drive URL
Warranty Card → Google Drive URL
Receipt → Google Drive URL
Maintenance Photo → Google Drive URL
Invoice → Google Drive URL
```

---

# 24. UI / Layout Structure

## Main Navigation

```text
Dashboard

Finance
 ├── Budget
 ├── Income
 ├── Expenses
 └── Recurring Expenses

Assets
 ├── All Assets
 ├── Asset Details
 ├── Parts
 └── Lifecycle

Maintenance
 ├── Schedule
 ├── Upcoming
 ├── Overdue
 ├── History
 └── Suggestions

Home Tasks
 ├── Today
 ├── Upcoming
 ├── Recurring
 └── History

Important Dates
 ├── Calendar
 ├── Upcoming
 └── Reminders

Vendors

Reports
 ├── Financial
 ├── Asset
 └── Maintenance

Settings
```

---

# 25. Asset Detail Page

Asset detail menjadi salah satu halaman utama aplikasi.

### Header

```text
AC Living Room
Daikin FTKC35

Status: Active
Condition: Good
Location: Living Room
```

### Tabs

```text
Overview
Maintenance
Parts
Expenses
Lifecycle
Documents
```

### Overview

Menampilkan:

- Purchase information
- Warranty
- Current condition
- Age
- Expected lifetime
- Next maintenance
- Total maintenance cost

### Maintenance

Menampilkan:

- Upcoming
- Overdue
- History

### Parts

Menampilkan:

- Current parts
- Replacement schedule
- Condition
- Stock

### Expenses

Menampilkan seluruh expense yang berhubungan dengan asset.

---

# 26. Maintenance Calendar

Calendar view harus dapat menampilkan:

- Maintenance
- Part replacement
- Household tasks
- Important dates
- Warranty expiry

User dapat melakukan filter berdasarkan tipe event.

---

# 27. Reporting

Minimal report yang tersedia:

### Finance

- Monthly expense
- Expense by category
- Budget vs actual
- Recurring expense
- Expense trend

### Asset

- Asset inventory
- Asset value
- Asset age
- Asset condition
- Asset lifecycle

### Maintenance

- Maintenance cost
- Maintenance frequency
- Cost by asset
- Overdue maintenance
- Upcoming maintenance
- Replacement forecast

---

# 28. Business Rules

## Maintenance

```text
Next Maintenance Date
= Last Maintenance Date + Maintenance Interval
```

Namun manual override harus diperbolehkan.

## Part Replacement

```text
Next Replacement Date
= Last Replacement Date + Expected Lifetime
```

Recommendation dapat dinaikkan menjadi `Due` apabila current date >= next replacement date.

## Budget

```text
Remaining Budget
= Budget Amount - Actual Expense
```

## Maintenance overdue

```text
Today > Next Maintenance Date
AND Status != Completed
→ Overdue
```

---

# 29. MVP Scope

MVP fokus pada fungsi yang paling penting:

### Phase 1

- Dashboard
- Asset Registry
- Asset Detail
- Budget
- Expense
- Maintenance Schedule
- Maintenance History
- Important Dates
- Household Tasks

### Phase 2

- Part Management
- Replacement Recommendation
- Vendor Management
- Recurring Expense
- Recurring Tasks
- Notifications
- Reports

### Phase 3

- Advanced recommendation engine
- Maintenance cost forecasting
- Asset lifetime prediction
- Inventory / spare part stock
- Automation
- External notification integration

---

# 30. Non-Functional Requirements

### Performance

- Dashboard harus dapat dimuat dengan data rumah tangga normal tanpa terasa berat.
- Query/filter harus menggunakan ID dan indexed/helper structure bila diperlukan.
- Perhitungan berat sebaiknya tidak dilakukan berulang-ulang di frontend.

### Reliability

- Database Google Sheets menjadi source of truth.
- Perubahan data tidak boleh menghasilkan duplicate ID.
- Error saat write harus ditangani dengan jelas.

### Scalability

Arsitektur harus memungkinkan migrasi dari Google Sheets ke:

- PostgreSQL
- Supabase
- Firebase
- MySQL
- REST API / backend database lainnya

tanpa perlu mengubah domain model secara fundamental.

---

# 31. Future Architecture Direction

Walaupun MVP menggunakan Google Sheets, aplikasi sebaiknya mempunyai architecture:

```text
Frontend
   ↓
Application / Service Layer
   ↓
Data Access Layer
   ↓
Google Sheets
```

Bukan:

```text
Frontend
   ↓
Direct Google Sheets manipulation everywhere
```

Dengan demikian business logic seperti:

- budget calculation
- maintenance calculation
- recommendation
- notification
- recurring event generation

tetap berada di service/application layer dan tidak bergantung langsung pada struktur UI.

---

# 32. Success Criteria

Aplikasi dianggap berhasil apabila user dapat:

1. Melihat kondisi rumah dari satu dashboard.
2. Mengetahui pengeluaran dan budget saat ini.
3. Melihat seluruh aset beserta kondisinya.
4. Mengetahui maintenance yang sudah, akan, dan terlambat dilakukan.
5. Mengetahui part yang perlu diganti.
6. Mendapatkan suggestion maintenance berikutnya.
7. Mengelola pekerjaan rumah.
8. Tidak melewatkan hari penting atau warranty/service deadline.
9. Melihat histori biaya dan aktivitas setiap aset.
10. Menambah data melalui UI tanpa perlu mengedit database sheet secara manual.