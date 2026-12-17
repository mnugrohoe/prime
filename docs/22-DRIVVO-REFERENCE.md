# 22. DRIVVO REFERENCE: QA report of the refuelling app's web version

**Status:** Reference only (owner, 2026-12-17: "masukkan ini as referensi"). Not a plan: what to build is decided in [8 IMPLEMENTATION](08-IMPLEMENTATION.md).
**Related:** [2 DESIGN](02-DESIGN.md) §3.14 · [DESIGN](../DESIGN.md) §9 (Fuel history)

The owner's report, in Indonesian as written. This repository is public, so the account holder, the plate number and the household's own figures are left out.

## Laporan QA Drivvo Web

- **Tanggal uji:** 17 Des 2026, sekitar pukul 09.00 WIB
- **Situs:** web.drivvo.com
- **Akun:** paket **FREE**
- **Kendaraan:** satu motor 125cc
- **Browser:** Chrome headless, 1366×900 (desktop). Layout mobile dicek sekilas.
- **Cakupan:** semua menu dan tab dibuka. Data uji dibuat lalu dihapus lagi. Tidak ada langganan, upgrade, atau tombol berbayar yang diklik.

---

## 1. Ringkasan

- **Inti aplikasi:** pencatat kendaraan. Isinya bensin, pengeluaran, servis, pemasukan, rute, pembacaan odometer, checklist dan pengingat. Ada laporan dan grafik yang cukup lengkap.
- **Paket Free cukup untuk 1 kendaraan dan 1 user.** Yang dikunci di paket Free:
  - Export
  - Lampiran file
  - Tambah user/driver
  - Form checklist
  - "Actual tank range"
  - Bebas iklan
- **Uji create, edit dan delete pada isi bensin dan pengeluaran berhasil.** Statistik kembali persis seperti sebelum uji (lihat bagian 4).
- **Temuan utama:** 13 temuan, 3 di antaranya serius (lihat bagian 5).

---

## 2. Peta fitur

### 2.1 Navigasi

| Area | Isi |
|---|---|
| Sidebar desktop | History, Reports, Add new (+), Vehicles, Users (Drivers and managers), More (Settings). Bisa dilebarkan supaya label tampil. |
| Top bar | Pemilih kendaraan, badge paket (FREE), avatar |
| Mobile | Bottom nav: History, Reports, +, Reminders, More |
| Tur awal | 5 langkah: menu +, pilih kendaraan, laporan, tambah kendaraan, daftar driver/manager |

### 2.2 History (`/history`)

**Timeline per bulan.** Kartu bulan berisi:
- Total biaya, km tempuh dan km/L rata-rata.
- Perbandingan efisiensi dengan bulan sebelumnya.
- "Actual tank range" dan "Best/worst gas mileage" (terkunci, berbayar).

**Baris catatan.** Berisi jenis BBM/kategori, biaya, odometer, km/L, liter dan tanggal.
- Klik baris membuka detail dengan tombol **Hapus**, **Edit** dan **Download**.

**Kartu "Between fill-ups".** Muncul di bawah isi bensin terakhir. Berisi km/L dibanding 5 isi terakhir, km tempuh dan biaya per km.

**Ikon di header.** Ada tombol cari dan tombol download/export.

**Panel Reminders (kanan).**
- Pengingat aktif: satu tanggal yang sudah lewat dan satu prediksi "Next refueling" (km dan tanggal).
- Saran pengingat, masing-masing dengan tombol "Set up": Oil Change, Scheduled Maintenance, Tires Rotation, Insurance, Taxes, Licensing.

**Promosi.** Kartu promosi paket dan iklan dengan tombol "Remove ads".

### 2.3 Add new (+)

| Form | Field utama | Catatan |
|---|---|---|
| **Refueling** (`/refueling/create`) | Kendaraan, tanggal, jam, odometer, BBM, harga/L, total, liter, toggle tangki penuh, "+ Fuel" (campur 2 BBM), SPBU, driver, alasan, metode bayar, diskon, toggle "Missed previous refueling", lampiran (berbayar), catatan | Harga/L otomatis terisi harga terakhir. Field ketiga (liter atau total) dihitung otomatis. "Last odometer" tampil di bawah field odometer. |
| **Expense** | Odometer, judul, jenis pengeluaran (bisa banyak jenis, nilai per jenis), diskon, cicilan, tempat, driver, alasan, metode bayar, lampiran, catatan | Jenis: Financing, Fine, Parking, Payment, Registration, Reimbursement, Tax, Tolls. Bisa tambah jenis baru. |
| **Income** | Formnya tidak dibuka | Jenis di master data: Freight, Refund, Ride, Transport application, Vehicle sale. "Unlimited income" hanya di paket berbayar. |
| **Service** | Odometer, judul, jenis servis (banyak item), diskon, cicilan, tempat (wajib), driver, metode bayar, lampiran, catatan | 28 jenis servis |
| **Route** | Asal, tanggal/jam berangkat, odometer awal (ada tombol pakai odometer terakhir), "+ Add stop", tujuan, tanggal/jam tiba, odometer akhir, tarif per km, total, toggle "freight trip", More details (driver, alasan, lampiran, catatan) | Tanpa odometer akhir, rute tersimpan sebagai "in progress" |
| **Reading** | Pembacaan odometer saja | Formnya tidak dibuka |
| **Checklist** | Form inspeksi | Butuh paket fleet |
| **Reminder** | Kendaraan, pilih Expense atau Service, lalu jenisnya (form bertahap) | |

### 2.4 Reports (`/reports/*`)

**Filter.** Kendaraan, rentang tanggal dan jumlah record. Ada toggle **Charts/Data** dan tombol export/print.

| Tab | Isi |
|---|---|
| **General** | Balance, Cost (total, per hari, per km), Income, Distance, donut komposisi biaya, grafik bulanan dan grafik odometer |
| **Refueling** | Lihat rincian di bawah tabel |
| **Expense / Income** | Tidak dibuka (data kamu Rp 0) |
| **Service** | Total (per hari, per km), grafik bulanan dan donut per jenis servis |
| **Route** | Jumlah rute, jarak, waktu, nilai (data kamu 0) |
| **Reading / Checklist** | Tidak dibuka |
| **Reminder** | Tabel pengingat: kendaraan, jenis, tanggal, odometer |

**Isi tab Refueling:**
- **Biaya:** total.
- **Volume:** total dan rata-rata per isi.
- **Harga per liter:** rata-rata, min, maks.
- **Efisiensi:** rata-rata, min, maks (km/L).
- **Rutinitas isi bensin:** jarak antar isi, tiap berapa hari, jangkauan, proyeksi biaya per bulan.
- **Tangki penuh:** berapa isi dari semua.
- **Per BBM:** grafik per BBM dan statistik per tangki dan per BBM.
- **Per SPBU:** tabel SPBU dengan selisih harga terhadap rata-rata dan insight hemat.
- **Grafik lain:** donut per BBM dan per SPBU, grafik harga BBM.

### 2.5 Vehicles (`/vehicles`)

- **Tabel kendaraan:** tipe, nama, merek, model, status. Ada cari, tambah, export per kendaraan, edit dan hapus.
- **Form kendaraan:**
  - Aktif/nonaktif, tipe, merek, model, tahun, nama.
  - Jenis BBM dan kapasitas tangki. Opsi 2 tangki.
  - Satuan km, mil atau jam.
  - Plat, VIN, nomor registrasi, harga beli/jual, batas kecepatan, catatan.

### 2.6 Users (`/users`)

- **Tabel user:** nama, email, HP, profil, masa berlaku SIM, kendaraan, aktif.
- **Tambah user** langsung memunculkan paywall: paket Free maksimal 1 user.

### 2.7 More / Settings

| Menu | Isi |
|---|---|
| Drivvo plans | Lihat bagian 3 |
| Settings (General) | Satuan BBM cair/gas, satuan efisiensi, kapan efisiensi ditampilkan, jarak pengingat (500 km / 30 hari), bahasa, format tanggal, mata uang, desimal |
| My account / Contact / Translation | Profil akun, kontak support, bantu terjemahan |
| Files and storage | 0 dari 250 MB, dirinci per jenis catatan |
| Fuel | 15 jenis BBM, termasuk BP 92, Pertamax, Pertalite, Shell Super/V-Power, CNG, LPG dan Listrik |
| Gas stations | 11 SPBU dengan alamat Google |
| Places | 3 tempat (bengkel dan SPBU) |
| Types of service / expense / income | 28 / 8 / 5 jenis. Bisa tambah, edit, hapus. |
| Reasons | Trip, Work |
| Payment methods | Credit card, Debit card, Money |
| Profiles | Administrator, Driver, Manager, plus profil kustom |
| Forms | Form checklist, khusus paket fleet |

---

## 3. Paket dan batasan

| | Free (sekarang) | PRO | Individual |
|---|---|---|---|
| Harga | Rp 0 | Rp 125.000/tahun (≈Rp 10.417/bln) atau Rp 12.500/bln | Rp 400.000/tahun (≈Rp 33.333/bln) |
| Kendaraan | 1 (yang terlihat) | 10 | 5 |
| User/driver | 1 | 2 driver dan penugasan | tidak disebut |
| Penyimpanan | 250 MB* | 250 MB | 100 MB |
| Export CSV/Excel | ✗ | ✓ | ✓ |
| Iklan | Ada | Tidak | Tidak |
| Lampiran file | ✗ | ✓ | ✓ |
| Income tanpa batas | ✗ | ✓ | ✓ |
| Tank range, best/worst | Terkunci | ✓ | ✓ |
| Rekam perjalanan | ✗ | ✓ | ✓ |

\* Halaman Files menampilkan kuota 250 MB, tapi lampiran terkunci di paket Free.

---

## 4. Hasil uji (create, edit, delete)

| # | Skenario | Hasil |
|---|---|---|
| 1 | Simpan form isi bensin kosong | ✅ Pesan error muncul di Odometer, Total cost dan Liters |
| 2 | Odometer 100 (lebih kecil dari terakhir) | ✅ Ditolak dengan dialog jelas berisi timeline odometer, tombol "Fix the odometer" dan tombol ke catatan sebelumnya |
| 3 | Isi total Rp 1.000 dengan harga Rp 16.130 | ✅ Liter terhitung otomatis 0,06 saat pindah field |
| 4 | **Buat** isi bensin uji (Rp 1.000, catatan "QA TEST") | ✅ Tersimpan dan muncul di History. Statistik bulan Desember dan prediksi ikut berubah. |
| 5 | **Edit** total jadi Rp 2.000 | ✅ Tersimpan. Liter dihitung ulang jadi 0,12 saat disimpan, efisiensi jadi 8,07 km/L. |
| 6 | **Hapus** isi bensin uji | ✅ Ada dialog konfirmasi. Jumlah catatan, total bulan dan prediksi kembali seperti semula. |
| 7 | **Buat** pengeluaran Parkir dengan nilai kosong (Rp 0) | ⚠️ Diterima tanpa peringatan (temuan B6) |
| 8 | **Hapus** pengeluaran uji | ✅ Data kembali seperti semula  |

Semua data uji sudah dihapus. Kondisi akhir sama dengan sebelum uji.

---

## 5. Temuan dan bug

**Tingkat:** 🔴 tinggi, 🟠 sedang, 🟡 rendah/kosmetik

### Data dan perhitungan

| ID | Tingkat | Temuan |
|---|---|---|
| B1 | 🔴 | **Prediksi "Next refueling" dihitung dari isi bensin terakhir saja.** Setelah isi uji 0,06 L, prediksi turun dari ratusan km lagi ke beberapa km lagi. Satu isi kecil, misalnya eceran Rp 10.000, membuat pengingat jadi tidak masuk akal. |
| B2 | 🟠 | **Laporan Refueling, Shell Super: efisiensi terendah "0,00 km/L" dan biaya/km terendah "Rp 0".** Ini hasil hitung nol yang ditampilkan sebagai nilai valid. |
| B3 | 🟠 | **Efisiensi min dan maks tidak masuk akal untuk motor 125cc.** Berasal dari catatan yang salah (isi parsial atau odometer). Tidak ada penanda outlier, dan angka ini ikut memengaruhi rata-rata. |
| B4 | 🟠 | **Insight "Selalu isi di satu SPBU lebih hemat" membandingkan BBM yang berbeda kelas.** Harga itu berasal dari catatan BBM lain atau harga lama. Klaim hematnya menyesatkan. |
| B5 | 🟡 | **Volume di laporan beda 0,04 L dari jumlah daftar** (selisih pembulatan). |
| B6 | 🟠 | **Pengeluaran Rp 0 bisa disimpan tanpa peringatan.** Jenis bisa dipilih tanpa nilai. Catatan "Registration Rp 0" yang ada di History kemungkinan dari sini. |
| B7 | 🟡 | **Pengeluaran ikut menggeser odometer dan "km tempuh".** Wajar, tapi tidak dijelaskan ke pengguna. |

### UI, UX dan terjemahan

| ID | Tingkat | Temuan |
|---|---|---|
| B8 | 🔴 | **Paywall hanya berupa efek blur.** Nilai "Actual tank range" dan "Best and worst gas mileage" ada utuh di halaman, hanya disamarkan secara visual. Fitur berbayar bisa dibaca lewat inspect/pembaca layar. Ini masalah bisnis/keamanan untuk Drivvo, bukan untuk kamu. |
| B9 | 🟠 | **Laporan Reminder menulis kolom "Odometer (mi)"** padahal kendaraan memakai km. |
| B10 | 🟠 | **Tombol "Pagar com PIX" di halaman paket masih bahasa Portugis.** PIX juga metode bayar khusus Brasil, jadi tidak relevan untuk akun IDR. |
| B11 | 🟡 | **Label paket membingungkan.** PRO diberi label "Recommended" dan lebih murah serta lebih lengkap daripada Individual yang diberi label "Most popular". |
| B12 | 🟡 | **Menekan Escape di paywall Forms langsung pindah ke /history,** padahal yang diharapkan hanya dialog yang tertutup. |
| B13 | 🟡 | **Grammar dan konteks.** "1 records" di laporan Reminder. Form edit menulis "Last odometer", yaitu catatan itu sendiri, bukan catatan sebelumnya. |

### Catatan non-bug

- **Jam default form memakai zona waktu perangkat.** Saat uji tampil 02:02 karena browser uji memakai UTC. Di HP kamu (WIB) seharusnya benar.
- **Gas station dan Driver tidak bertanda "(Optional)",** tapi form tetap bisa disimpan tanpa keduanya. Labelnya tidak konsisten.
- **Validasi odometer bagus.** Dialognya jelas dan langsung menunjuk catatan yang bentrok.

---

## 6. Yang belum diuji

- Form Income, Reading dan Checklist, serta laporan Expense, Income, Reading dan Checklist.
- Lanjutan form Reminder dan tombol "Set up" di saran pengingat.
- Halaman My account, Contact dan Translation.
- Pemilih kendaraan, kolom cari dan tombol export (export berbayar).
- Tampilan mobile hanya dicek sekilas.

---

## 7. Konfirmasi data uji

- Isi bensin uji dan pengeluaran uji sudah dihapus; History, total bulan dan prediksi kembali seperti sebelum uji.
- Tidak ada master data, kendaraan atau pengaturan yang diubah.

---

## 8. Relevansi untuk Prime

Fitur Drivvo yang mungkin layak ditiru di modul BBM Prime:

1. **Validasi odometer** dengan dialog yang menunjuk catatan yang bentrok.
2. **Auto-hitung field ketiga** (harga, total, liter) dan harga terakhir terisi otomatis.
3. **Kartu "Between fill-ups"** dan perbandingan efisiensi bulanan.
4. **Rutinitas isi bensin:** jarak, frekuensi, jangkauan dan proyeksi biaya bulanan.
5. **Pengingat servis berbasis km atau tanggal,** dengan saran dari riwayat servis.

Supaya tidak ikut mengulang bug Drivvo:
- Prediksi isi bensin sebaiknya memakai rata-rata beberapa isi.
- Outlier efisiensi sebaiknya ditandai.
- Insight hemat SPBU hanya membandingkan BBM yang sama.
