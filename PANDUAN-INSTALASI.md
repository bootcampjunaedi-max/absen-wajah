# 📋 Panduan Instalasi — Sistem Absensi Pegawai (Face + GPS)

Versi 1.0.0 · Backend: Google Apps Script (REST API) · Frontend: GitHub Pages · Database: Google Sheets

Waktu pengerjaan ±45–60 menit. Kerjakan di laptop/komputer. Yang Anda perlukan:

- Akun Google **pemilik aplikasi** (spreadsheet, folder Drive, dan email notifikasi akan memakai akun ini).
- Berkas `absensi-pegawai.zip` (frontend) dan 13 berkas backend (`appsscript.json` + 12 berkas `.gs`).
- Akun GitHub (gratis).

---

## Arsitektur singkat

```
HP / Laptop pegawai & admin
  └─ https://USERNAME.github.io/absensi-pegawai/   (GitHub Pages, statis)
        │  fetch POST (text/plain) + token sesi di body
        ▼
Google Apps Script Web App  …/exec  (REST API JSON)
  ├─ Google Sheets: Pegawai, FaceProfile, Unit, LokasiKerja, Jadwal, Absensi,
  │                 RekapHarian, Koreksi, Cuti_Izin, HariLibur, LogAudit, Konfigurasi, AppConfig
  ├─ Google Drive : Absensi/YYYY/MM (foto bukti), Enrollment, Lampiran, Laporan, Arsip
  └─ Gmail        : notifikasi ringkas (digest) & pengingat
```

| Lapis | Di peramban | Di server |
|---|---|---|
| 1. Wajah 1:1 | deteksi wajah, kualitas, embedding 128 angka | cocokkan dengan template terenkripsi |
| 2. GPS & geofence | posisi, akurasi, jitter | hitung ulang jarak Haversine & radius |
| 3. Liveness | tantangan acak (kedip/senyum wajib + toleh) & variasi gerak alami | ambang Valid / Mencurigakan / Ditolak |
| 4. Waktu & kecurangan | jam perangkat, ID perangkat | waktu server, lompatan lokasi, perangkat beda, replay data wajah, percobaan gagal berulang |

---

## TAHAP A — Backend (Google Apps Script)

### A1. Buat proyek
1. Masuk ke Google dengan akun pemilik aplikasi, buka <https://script.google.com/home/projects/create>.
2. Klik judul **Proyek tanpa judul** → ganti menjadi `Sistem Absensi Pegawai Backend`.

### A2. Tampilkan `appsscript.json`
⚙ **Setelan proyek** → centang **Tampilkan file manifes "appsscript.json" di editor** → kembali ke **Editor**.

### A3. Tempel 13 berkas backend
Urutan yang disarankan:

| No | Berkas | Isi |
|---|---|---|
| 1 | `appsscript.json` | Zona waktu Asia/Jakarta, izin akses, setelan Web App (sudah ada — cukup ganti isinya) |
| 2 | `Config.gs` | Skema sheet, peran, konfigurasi default, pintu Script Properties (**ganti nama `Kode.gs` menjadi `Config`**) |
| 3 | `Core.gs` | doGet/doPost, tabel rute + RBAC, batch, audit |
| 4 | `Db.gs` | Akses Sheets hemat kuota, cache ber-chunk, kunci |
| 5 | `Auth.gs` | Login, token sesi HMAC, akses darurat, lupa/ganti sandi |
| 6 | `Absensi.gs` | Geofence, jadwal & shift malam, submit absen, deteksi kecurangan |
| 7 | `Wajah.gs` | Registrasi wajah, enkripsi template, pencocokan, foto di Drive |
| 8 | `Master.gs` | Pegawai, unit, lokasi, jadwal, libur, konfigurasi, audit |
| 9 | `Pengajuan.gs` | Koreksi absensi & izin/sakit/cuti/dinas luar |
| 10 | `Laporan.gs` | Rekap harian, dashboard, log, laporan |
| 11 | `Notif.gs` | Antrean foto & email, pemicu terjadwal, arsip |
| 12 | `Migrasi.gs` | Impor data dari spreadsheet lama |
| 13 | `Setup.gs` | `setupAppEnvironment()` dan fungsi pemeliharaan |

Untuk setiap berkas `.gs` selain yang pertama: klik **+** di samping **Berkas** → **Skrip** → ketik nama (tanpa `.gs`) → Enter → tempel isi (Ctrl+A, Ctrl+V) → **Ctrl+S**.

### A4. Jalankan `setupAppEnvironment` sekali
1. Buka `Setup.gs`, pilih fungsi **setupAppEnvironment** di toolbar → **▷ Jalankan**.
2. **Tinjau izin** → pilih akun → **Lanjutan** → **Buka … (tidak aman)** → **Izinkan** (wajar untuk aplikasi buatan sendiri).
3. Tunggu Log eksekusi menulis `✅ Setup selesai`.

Setup otomatis membuat: folder Drive `📁 Sistem Absensi Pegawai` (Absensi, Enrollment, Laporan, Lampiran, Arsip), spreadsheet database beserta semua sheet & header, konfigurasi default, unit "Kantor Pusat", jadwal "Shift Normal", **rahasia** di Script Properties, akun **Super Admin**, **akses darurat**, dan dua pemicu (`prosesAntrean` tiap 5 menit, `rekapMalam` ±01.00).

### A5. Catat dua kredensial dari log (hanya tampil sekali)

```
🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali, rotasi setelah login pertama)
   Nama pengguna : darurat
   Kata sandi    : ••••••••••••••••
👤 SUPER ADMIN (catat sekarang — sandi hanya tampil sekali, wajib diganti saat login pertama)
   Email      : email-akun-anda@…
   Kata sandi : ••••••••••••
```

Hilang? Jalankan `resetSandiSuperAdmin` (sandi Super Admin baru) atau `resetAksesDarurat` (sandi darurat baru) dari editor.

> ⚠️ Setup **aman dijalankan ulang** (idempoten): rahasia, data, dan akun yang sudah ada tidak ditimpa; kolom baru ditambahkan otomatis.

### A6. Deploy sebagai Aplikasi web
**Deploy** → **Deployment baru** → ⚙ **Aplikasi web** → Deskripsi `v1.0.0` · **Jalankan sebagai: Saya** · **Yang memiliki akses: Siapa saja** → **Deploy** → salin **URL Aplikasi web** (berakhiran `/exec`).

> Pilih **Siapa saja** (bukan "Siapa saja yang memiliki Akun Google"). Data tetap aman: setiap permintaan diperiksa token sesi dan peran di server.

### A7. Uji koneksi
Buka `URL_EXEC?action=ping` di browser. Berhasil bila tampil teks yang diawali `{"success":true`.

---

## TAHAP B — Frontend (GitHub Pages)

> Selalu lewat terminal. **Jangan** memakai "Add file → Upload files" di web GitHub karena struktur folder `css/`, `js/`, `vendor/` akan rusak.

### B1. Ekstrak ZIP & periksa folder
Ekstrak `absensi-pegawai.zip`. Folder hasil ekstrak **`absensi-pegawai`** itulah folder proyek — **jangan** masuk lebih dalam atau naik satu level. Isinya langsung: `index.html`, `README.md`, `PANDUAN-INSTALASI.md`, folder `css`, `js`, `vendor`.

### B2. Isi `js/config.js`
Buka dengan Notepad, ganti seluruh isinya:

```js
window.APP_CONFIG = {
  GAS_URL: 'https://script.google.com/macros/s/ID_DEPLOYMENT_ANDA/exec',
  NAMA_APLIKASI: 'Sistem Absensi Pegawai'
};
```

### B3. Pasang Git & set identitas (sekali seumur komputer)
- Windows: <https://git-scm.com/download/win> (Next sampai selesai) · Mac: `git --version` · Linux: `sudo apt install git`.

```bash
git config --global user.name "Nama Anda"
git config --global user.email "email-akun-github@contoh.com"
```

### B4. Buat repository
<https://github.com/new> → nama `absensi-pegawai` → **Public** (wajib untuk Pages gratis) → **jangan** centang README/.gitignore/license → **Create repository**.

### B5. Push dari folder yang benar
1. Buka folder `absensi-pegawai` di File Explorer → klik kolom alamat → ketik `powershell` → Enter.
2. Pastikan baris teratas `dir` menampilkan `index.html` (bukan folder `frontend`/`backend`). Bila tidak, berhenti dan masuk ke folder yang benar.
3. Jalankan satu per satu:

```bash
git init
git add .
git commit -m "Upload pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/absensi-pegawai.git
git push -u origin main
```

- `git add .` — ada **titik** di akhir.
- Saat diminta password, GitHub butuh **Personal Access Token**: <https://github.com/settings/tokens> → *Generate new token (classic)* → centang **repo** → salin `ghp_…` → tempel sebagai password. Layar memang kosong saat menempel; tekan Enter.
- Berhasil bila muncul `Writing objects: 100%` dan `* [new branch] main -> main`.

### B6. Aktifkan GitHub Pages
Repository → **Settings** → **Pages** → Source **Deploy from a branch** → Branch **main** / **(root)** → **Save** → centang **Enforce HTTPS** (wajib: kamera & GPS diblokir tanpa HTTPS). Tunggu 1–2 menit hingga muncul *Your site is live at https://USERNAME.github.io/absensi-pegawai/*.

### Memperbarui situs kemudian
```bash
git add .
git commit -m "Deskripsi perubahan"
git push
```
Tampilan lama? Tekan **Ctrl+Shift+R** atau buka jendela Incognito.

---

## TAHAP C — Masuk pertama & setelan awal

1. **Masuk** di alamat situs dengan email & sandi Super Admin dari langkah A5 → aplikasi langsung meminta **ganti sandi**.
2. **Pengaturan Sistem → Keamanan**: rotasi kredensial **akses darurat** (≥12 karakter). Halaman darurat tidak ditautkan di mana pun; alamatnya `…/#/darurat`.
3. **Pengaturan Sistem → Konfigurasi**: isi `NAMA_INSTANSI`, zona waktu (`Asia/Jakarta` WIB, `Asia/Makassar` WITA, `Asia/Jayapura` WIT) dan label zona. Ambang wajah/liveness biarkan default dulu.
4. **Lokasi & Geofence**: tambah lokasi kantor (klik peta atau **Gunakan lokasi saya** saat berada di kantor), atur radius (30–500 m) dan akurasi maks. Tab **Jadwal Shift** dan **Hari Libur** diisi sesuai kebijakan.
5. **Data Pegawai & Unit**: tambah unit kerja; daftarkan pegawai satu per satu (**Daftarkan Pegawai Baru**) atau massal (**Unduh Template → Import Excel**). Unduh daftar **sandi awal** setelah impor — hanya sekali.
6. **Uji coba**: seorang pegawai masuk dari HP → mengganti sandi → **Profil → Registrasi Wajah** (persetujuan, 5 sampel) → admin menyetujui di **Data Pegawai** (filter *Menunggu Validasi* → **Review & Setujui Sampel**) → pegawai menekan **ABSEN MASUK** di beranda.
7. (Opsional) Admin/pimpinan yang juga wajib absen: beri jadwal shift pada datanya, lalu pakai tombol **Mode Pegawai** di bilah atas.

Peran & hak akses (diperiksa di server):

| Fitur | Super Admin | Admin HR | Admin Unit | Pegawai | Pimpinan |
|---|:-:|:-:|:-:|:-:|:-:|
| Dashboard global / unit | ✓ | ✓ | unit sendiri | — | ✓ |
| Kelola pegawai | ✓ | ✓ | unit sendiri (peran pegawai) | — | — |
| Verifikasi wajah | ✓ | ✓ | unit sendiri | rekam mandiri | — |
| Absensi | Mode Pegawai* | Mode Pegawai* | Mode Pegawai* | ✓ | Mode Pegawai* |
| Koreksi & izin | putus | putus | putus (unit) | mengajukan; atasan memutus tim | — |
| Lokasi & jadwal | ✓ | ✓ | ubah lokasi unit; jadwal | — | — |
| Laporan | ✓ | ✓ | unit sendiri | riwayat sendiri | ✓ |
| Konfigurasi, keamanan, impor | ✓ | audit & rekap | — | — | — |

\*Hanya bila punya jadwal kerja dan `ADMIN_BOLEH_ABSEN = ya`.

---

## Rahasia & keamanan (Script Properties)

| Dibuat otomatis oleh setup | Fungsi |
|---|---|
| `SESSION_SECRET` | Tanda tangan token sesi (HMAC-SHA256). Rotasi: jalankan `rotasiSecretSesi` (semua pengguna login ulang). |
| `PASS_PEPPER` | Pepper hash kata sandi. **Jangan diubah** (semua sandi menjadi tidak valid). |
| `EMBED_KEY` | Kunci enkripsi template wajah. **Jangan diubah** (semua pegawai harus rekam ulang). |
| `EMERGENCY_USER`, `EMERGENCY_SALT`, `EMERGENCY_PASS_HASH` | Akses darurat (hash, bukan sandi). |
| `SPREADSHEET_ID`, `ROOT_FOLDER_ID`, `FOLDER_*` | Lokasi database & folder (bukan rahasia; dicerminkan di sheet AppConfig sebagai catatan). |

- Tidak ada rahasia di kode, frontend, maupun sheet. Satu-satunya nilai di frontend adalah URL `/exec`.
- Sandi pegawai disimpan sebagai `hash + salt + pepper`; template wajah sebagai vektor angka terenkripsi.
- Foto bukti & lampiran disimpan di folder Drive privat dan hanya diambil lewat API sesuai peran.
- **Jangan** membagikan spreadsheet database dan jangan menambah editor proyek Apps Script sembarangan — editor dapat melihat Script Properties.
- Pegawai wajib memberi **persetujuan** pengolahan data biometrik sebelum registrasi (UU No. 27/2022 PDP). Susun kebijakan retensi foto (mis. hapus folder Absensi lebih tua dari 1 tahun).

---

## Kinerja & kuota (sudah diterapkan)

- **SPA tanpa reload**: pindah menu instan; data tampil dari cache terakhir lalu disegarkan di latar (SWR); permintaan baca dalam satu ketukan digabung menjadi satu `batch`.
- **Cache berlapis**: data master di `CacheService` ber-chunk + versi di Script Properties; indeks absensi harian di cache sehingga dashboard tidak membaca sheet besar.
- **Tulis batch & blok kontigu**, `LockService` hanya untuk bagian tulis; foto absensi valid dan email dikirim **di luar jalur respons** lewat antrean (pemicu 5 menit).
- **Polling hemat**: dashboard mengirim versi data; server membalas `same:true` bila tidak ada perubahan; polling berhenti saat tab tidak aktif.
- **Rekap harian** disimpan di `RekapHarian` agar laporan bulanan cepat; data `Absensi` mentah lebih tua dari `ARSIP_BULAN` dapat dipindah ke spreadsheet arsip (otomatis tiap tanggal 1).
- Kuota penting akun Google gratis: email ±100 penerima/hari (Workspace ±1.500), total waktu pemicu 90 menit/hari (Workspace 6 jam). Matikan `PENGINGAT_AKTIF` bila kuota email terbatas.

---

## Penyetelan setelah uji coba (Tahap 8 PRD)

| Parameter | Default | Kapan diubah |
|---|---|---|
| `MATCH_THRESHOLD` | 85 % | Banyak penolakan wajah asli → turunkan ke 82; ada kecocokan orang lain → naikkan ke 88–90. |
| `LIVENESS_THRESHOLD` / `LIVENESS_MIN` | 80 / 50 | Banyak "Mencurigakan" pada pegawai jujur → turunkan sedikit threshold. |
| `QUALITY_MIN` | 60 | Ruangan gelap → perbaiki pencahayaan lebih dulu, baru turunkan. |
| Radius lokasi | 100 m | Gedung bertingkat/sinyal lemah → 120–200 m. |
| `AKURASI_MAKS` / akurasi lokasi | 50 m | Banyak "sinyal kurang akurat" di dalam gedung → 80–100 m. |
| `JUMLAH_TANTANGAN` | 2 | Risiko tinggi → 3. Selalu ada minimal satu tantangan kedip/senyum. |

Catat tingkat *false accept* & *false reject* selama uji coba terbatas (10–20 pegawai, berbagai cahaya dan HP) sebelum rollout.

---

## Impor data dari aplikasi lama & cutover

**Pengaturan Sistem → Impor Data**:
1. Tempel URL/ID spreadsheet lama (harus milik atau dibagikan ke akun pemilik app ini). Sumber hanya **dibaca**.
2. Centang sheet yang diimpor. Header dicocokkan berdasarkan **nama** (mendukung alias seperti "Nama Lengkap", "E-mail", "NIP", "No HP", "Unit Kerja"); unit baru dibuat otomatis dari nama unit.
3. **Pindai (Dry-run)** → periksa angka ditambah/diperbarui/dilewati & peringatan → **Jalankan Import** → unduh **sandi awal** pegawai baru.
4. Tepat sebelum pindah: **Jalankan Import sekali lagi** (delta sync — data yang sama tidak dobel).

Batasan: kata sandi & template wajah tidak ikut pindah karena dienkripsi kunci app lama → pegawai memakai sandi awal & merekam wajah ulang. Akun Super Admin lama tidak diimpor.

---

## Memperbarui backend

Setelah mengubah kode `.gs`: **Deploy → Kelola deployment → ✏️ → Versi: Versi baru → Deploy**. URL `/exec` tetap sama, frontend tidak perlu diubah. Bila ada kolom baru, jalankan ulang `setupAppEnvironment()` (aman).

---

## Pemecahan masalah

| Gejala | Penyebab & solusi |
|---|---|
| "Konfigurasi belum lengkap" di layar masuk | `js/config.js` masih contoh → isi URL `/exec`, lalu `git add .` → `git commit` → `git push`. |
| "Tidak dapat menghubungi server" | URL salah/tidak berakhiran `/exec`, atau akses deployment bukan **Siapa saja**. Uji `URL?action=ping`. |
| Situs 404 di GitHub Pages | `git init` dijalankan di folder yang salah; di repo harus terlihat `index.html` di root. Push ulang dari folder `absensi-pegawai` dengan `git push -u origin main --force`. |
| Tampilan tanpa gaya (CSS/JS 404) | File diunggah lewat web GitHub → ulangi lewat terminal agar folder `css/`, `js/`, `vendor/` utuh. |
| Kamera/GPS tidak mau aktif | Situs harus **https** (centang Enforce HTTPS). Izinkan Kamera & Lokasi di pengaturan situs peramban. iPhone: pakai Safari terbaru. |
| "Di luar area kerja" padahal di kantor | Periksa koordinat lokasi, perbesar radius atau akurasi maks, minta pegawai keluar ke area terbuka sebentar. |
| "Verifikasi wajah gagal" berulang | Pencahayaan dari depan, lepas masker/kacamata gelap. Bila tetap gagal, admin: **⋮ → Minta rekam ulang wajah**. |
| "Absensi terkunci" | Batas percobaan gagal habis → admin: **⋮ → Buka kunci absensi** atau tunggu `KUNCI_MENIT`. |
| Pegawai ganti HP → absen "Mencurigakan" | Admin: **⋮ → Reset perangkat terdaftar**. |
| Email notifikasi tidak terkirim | Kuota email harian habis atau pemicu belum terpasang → **Pengaturan → Status Sistem**. |
| "…is not defined" saat Jalankan | Ada berkas `.gs` yang belum ditempel/disimpan atau nama berbeda. |
| Lupa sandi Super Admin | Halaman masuk → **Lupa Kata Sandi?** (kode via email), atau jalankan `resetSandiSuperAdmin` di editor. |
| Muat pertama terasa lambat | Apps Script "bangun" dari dingin (±2–4 detik) dan model wajah (±7 MB) diunduh sekali; berikutnya instan dari cache. |

---

## Batasan yang perlu diketahui

- **Liveness di sisi peramban tidak menjamin 100% anti-spoofing.** Sistem menggabungkannya dengan tantangan acak (selalu termasuk kedip/senyum), deteksi kecurangan, foto bukti, dan tinjauan admin. Untuk risiko tinggi, pertimbangkan layanan liveness berbayar atau aplikasi native.
- Ambang wajah & liveness adalah titik awal dan **wajib dikalibrasi** di perangkat dan pencahayaan nyata.
- Penanda *mock location* Android tidak tersedia di peramban; sistem memakai sinyal tidak langsung (akurasi tidak wajar, koordinat statis sempurna, lompatan lokasi, perangkat berbeda).
- Ekspor/impor Excel memuat SheetJS dari `cdn.sheetjs.com`; bila jaringan memblokirnya, ekspor otomatis jatuh ke CSV.
