# Sistem Absensi Pegawai (Face + GPS)

Aplikasi web absensi pegawai dengan empat lapis validasi: **verifikasi wajah 1:1**, **GPS & geofence**, **liveness (kedip/toleh/senyum acak)**, dan **waktu server + deteksi kecurangan**. Frontend statis ini di-hosting di **GitHub Pages**; backend berupa **REST API Google Apps Script** dengan database Google Sheets.

```
Folder ini (= root repository GitHub)
├── index.html            ← halaman aplikasi (SPA)
├── css/style.css         ← desain "Vibrant Pulse HR"
├── js/config.js          ← SATU-SATUNYA yang perlu Anda isi: URL /exec Apps Script
├── js/core.js            ← API (batch, cache SWR), UI, router
├── js/face.js            ← mesin wajah & liveness di peramban (face-api.js)
├── js/geo.js             ← GPS & geofence
├── js/pegawai.js         ← aplikasi HP pegawai
├── js/admin.js           ← portal admin & eksekutif
├── js/export.js          ← unduh Excel / PDF
└── vendor/               ← face-api.js + model wajah, Chart.js, Leaflet, jsPDF
```

Berkas backend (`*.gs`, `appsscript.json`) **tidak** ada di sini — ditempel ke editor Apps Script.

## Langkah singkat

1. Pasang backend di Apps Script, jalankan `setupAppEnvironment()`, deploy sebagai Aplikasi web (akses **Siapa saja**), salin URL `/exec`.
2. Isi `GAS_URL` di `js/config.js`.
3. Dari folder ini: `git init` → `git add .` → `git commit -m "Upload pertama"` → `git branch -M main` → `git remote add origin …` → `git push -u origin main`.
4. GitHub → Settings → Pages → Deploy from a branch → `main` / `(root)` → centang **Enforce HTTPS** (wajib untuk kamera & GPS).

Panduan lengkap langkah demi langkah: **PANDUAN-INSTALASI.md**.

## Memperbarui situs

```bash
git add .
git commit -m "Deskripsi perubahan"
git push
```

Lisensi pustaka pihak ketiga: face-api.js (MIT), Chart.js (MIT), Leaflet (BSD-2), jsPDF (MIT), ikon Lucide (ISC). SheetJS dimuat dari CDN resminya saat mengekspor/mengimpor Excel.
