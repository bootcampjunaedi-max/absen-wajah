/* face.js — Mesin wajah di peramban (face-api.js): deteksi, landmark 68 titik, skor kualitas, liveness aktif
   (kedip/toleh/senyum acak) + pasif (variasi alami mata & mulut), dan ekstraksi embedding 128 dimensi.
   Pencocokan 1:1 dilakukan di SERVER; peramban tidak pernah menerima template wajah. */
'use strict';
const Face = {
  BASE: 'vendor/face-api/',
  siap: false, _p: null, simulasi: !!CFG.DEMO,
  muat: function () {
    if (Face._p) return Face._p;
    Face._p = (async function () {
      if (Face.simulasi) { await new Promise(function (r) { setTimeout(r, 400); }); Face.siap = true; return; }
      await muatSkrip(Face.BASE + 'face-api.js');
      const fa = window.faceapi;
      try { await fa.tf.setBackend('webgl'); } catch (e) { /* jatuh ke backend lain */ }
      await fa.tf.ready();
      const m = Face.BASE + 'model/';
      await Promise.all([fa.nets.tinyFaceDetector.loadFromUri(m), fa.nets.faceLandmark68Net.loadFromUri(m), fa.nets.faceRecognitionNet.loadFromUri(m)]);
      try { const c = document.createElement('canvas'); c.width = c.height = 160; await fa.detectSingleFace(c, Face.opsi(160)).withFaceLandmarks().withFaceDescriptor(); } catch (e) { /* pemanasan */ }
      Face.siap = true;
    })().catch(function (e) { Face._p = null; throw new Error('Model wajah gagal dimuat: ' + e.message); });
    return Face._p;
  },
  /** Unduh model di latar saat HP menganggur agar tombol Absen terasa instan. */
  prefetch: function () { const f = function () { Face.muat().catch(function () { }); }; if ('requestIdleCallback' in window) requestIdleCallback(f, { timeout: 4000 }); else setTimeout(f, 1500); },
  opsi: function (size) { return new faceapi.TinyFaceDetectorOptions({ inputSize: size || 320, scoreThreshold: 0.45 }); },
  kamera: async function (video) {
    if (Face.simulasi) return { sim: true, getTracks: function () { return []; } };
    if (!window.isSecureContext) throw new Error('Kamera hanya berjalan di alamat https://.');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Peramban tidak mendukung kamera. Gunakan Chrome/Safari terbaru.');
    let s;
    try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }); }
    catch (e) {
      if (e.name === 'NotAllowedError') throw new Error('Izin kamera ditolak. Buka pengaturan peramban → Izin situs → Kamera → Izinkan, lalu muat ulang.');
      if (e.name === 'NotFoundError') throw new Error('Kamera depan tidak ditemukan.');
      if (e.name === 'NotReadableError') throw new Error('Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.');
      throw new Error('Kamera tidak dapat dibuka: ' + e.message);
    }
    video.srcObject = s; video.muted = true; video.setAttribute('playsinline', '');
    await video.play();
    return s;
  },
  stop: function (s) { try { (s && s.getTracks ? s.getTracks() : []).forEach(function (t) { t.stop(); }); } catch (e) { /* abaikan */ } },

  // ---------- geometri landmark ----------
  d: function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); },
  geometri: function (p) {
    const d = Face.d;
    const earL = (d(p[37], p[41]) + d(p[38], p[40])) / (2 * d(p[36], p[39]));
    const earR = (d(p[43], p[47]) + d(p[44], p[46])) / (2 * d(p[42], p[45]));
    const mata = d(p[36], p[45]);
    const d0 = d(p[30], p[0]), d16 = d(p[30], p[16]);
    return { ear: (earL + earR) / 2, yaw: (d0 - d16) / (d0 + d16), mulut: d(p[48], p[54]) / mata, mata: mata };
  },
  kualitas: function (video, box, skorDet) {
    try {
      const c = Face._kanvas || (Face._kanvas = document.createElement('canvas')); c.width = 64; c.height = 64;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(video, Math.max(0, box.x), Math.max(0, box.y), Math.max(8, box.width), Math.max(8, box.height), 0, 0, 64, 64);
      const px = x.getImageData(0, 0, 64, 64).data, g = new Float32Array(4096);
      let sum = 0;
      for (let i = 0; i < 4096; i++) { g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; sum += g[i]; }
      const terang = sum / 4096;
      let lap = 0, n = 0;
      for (let y = 1; y < 63; y++) for (let xx = 1; xx < 63; xx++) { const i = y * 64 + xx; const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - 64] - g[i + 64]; lap += v * v; n++; }
      const tajam = Math.min(1, Math.sqrt(lap / n) / 22);
      const sTerang = terang < 50 ? terang / 50 : terang > 215 ? Math.max(0, (255 - terang) / 40) : 1;
      return { skor: Math.round(100 * (0.45 * skorDet + 0.3 * sTerang + 0.25 * tajam)), terang: Math.round(terang), tajam: tajam, sTerang: sTerang };
    } catch (e) { return { skor: Math.round(skorDet * 100), terang: 128, tajam: 0.6, sTerang: 1 }; }
  },
  /** Satu putaran deteksi: jumlah wajah, kotak, landmark, geometri, kualitas. */
  deteksi: async function (video) {
    const fa = window.faceapi;
    const hasil = await fa.detectAllFaces(video, Face.opsi(320)).withFaceLandmarks();
    if (!hasil.length) return { n: 0 };
    hasil.sort(function (a, b) { return b.detection.box.area - a.detection.box.area; });
    const h = hasil[0], box = h.detection.box, vw = video.videoWidth || 640, vh = video.videoHeight || 480;
    const geo = Face.geometri(h.landmarks.positions);
    const q = Face.kualitas(video, box, h.detection.score);
    const cx = (box.x + box.width / 2) / vw, cy = (box.y + box.height / 2) / vh, ukuran = box.width / vw;
    return { n: hasil.length, skor: h.detection.score, box: box, geo: geo, q: q, cx: cx, cy: cy, ukuran: ukuran, lm: h.landmarks.positions };
  },
  descriptor: async function (video) {
    const fa = window.faceapi;
    const r = await fa.detectSingleFace(video, Face.opsi(416)).withFaceLandmarks().withFaceDescriptor();
    if (!r) return null;
    return { d: Array.from(r.descriptor, function (x) { return Math.round(x * 100000) / 100000; }), skor: r.detection.score };
  },
  foto: function (video, lebar, kualitas) {
    const w = lebar || 288, vw = video.videoWidth || 640, vh = video.videoHeight || 480;
    const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * vh / vw);
    c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
    let url = c.toDataURL('image/jpeg', kualitas || 0.6);
    if (url.length > 90000) url = c.toDataURL('image/jpeg', 0.45);
    return url;
  },
  posisi: function (r) {
    if (!r || !r.n) return { ok: false, pesan: 'Arahkan wajah ke kamera' };
    if (r.n > 1) return { ok: false, pesan: 'Hanya satu orang di depan kamera' };
    if (r.ukuran < 0.22) return { ok: false, pesan: 'Dekatkan wajah ke kamera' };
    if (r.ukuran > 0.75) return { ok: false, pesan: 'Jauhkan sedikit wajah Anda' };
    if (Math.abs(r.cx - 0.5) > 0.2 || r.cy < 0.22 || r.cy > 0.72) return { ok: false, pesan: 'Posisikan wajah di tengah bingkai' };
    if (r.q.sTerang < 0.6) return { ok: false, pesan: r.q.terang < 50 ? 'Terlalu gelap — cari cahaya' : 'Terlalu silau — hindari cahaya langsung' };
    return { ok: true, pesan: 'Posisi pas' };
  }
};

/* ---------- Sesi liveness: tantangan aktif acak + skor pasif ---------- */
const TANTANGAN = {
  kedip: { teks: html`Silakan <em>KEDIPKAN MATA 2 KALI</em>`, ikon: 'eye' },
  kiri: { teks: html`Silakan <em>TOLEH KE KIRI</em> perlahan`, ikon: 'arrow-left' },
  kanan: { teks: html`Silakan <em>TOLEH KE KANAN</em> perlahan`, ikon: 'arrow-right' },
  senyum: { teks: html`Silakan <em>TERSENYUM</em> lebar`, ikon: 'smile' }
};
function SesiLiveness(jumlah) {
  // Minimal satu tantangan non-rigid (kedip/senyum) — foto yang dimiringkan tidak bisa melakukannya.
  const acak = function (a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  const wajib = acak(['kedip', 'senyum'])[0];
  const sisa = acak(Object.keys(TANTANGAN).filter(function (k) { return k !== wajib; }));
  this.daftar = acak([wajib].concat(sisa.slice(0, Math.max(0, Math.min(3, (jumlah || 2) - 1)))));
  this.idx = 0; this.lolos = []; this.kedip = 0; this._tutup = false;
  this.ears = []; this.mulut = []; this.yaw = []; this.q = []; this.base = null; this.mulai = Date.now(); this.baseMulut = null; this.tahan = 0;
}
SesiLiveness.prototype.sekarang = function () { return this.daftar[this.idx]; };
SesiLiveness.prototype.selesai = function () { return this.idx >= this.daftar.length; };
/** Masukkan satu frame deteksi; kembalikan true bila tantangan aktif baru saja lolos. */
SesiLiveness.prototype.frame = function (r) {
  if (!r || r.n !== 1) return false;
  const g = r.geo;
  this.ears.push(g.ear); this.mulut.push(g.mulut); this.yaw.push(g.yaw); this.q.push(r.q.skor);
  if (this.ears.length > 90) { this.ears.shift(); this.mulut.shift(); this.yaw.shift(); this.q.shift(); }
  if (!this.base && this.ears.length >= 5) { const s = this.ears.slice().sort(); this.base = s[Math.floor(s.length * 0.7)]; const m = this.mulut.slice().sort(); this.baseMulut = m[Math.floor(m.length / 2)]; }
  if (!this.base || this.selesai()) return false;
  // perbarui baseline perlahan saat mata terbuka & wajah frontal
  if (g.ear > this.base * 0.9 && Math.abs(g.yaw) < 0.1) this.base = this.base * 0.95 + g.ear * 0.05;
  const t = this.sekarang();
  let ok = false;
  if (t === 'kedip') {
    if (!this._tutup && g.ear < Math.min(0.23, this.base * 0.72)) this._tutup = true;
    else if (this._tutup && g.ear > this.base * 0.85) { this._tutup = false; this.kedip++; }
    ok = this.kedip >= 2;
  } else if (t === 'kiri') ok = g.yaw > 0.22;
  else if (t === 'kanan') ok = g.yaw < -0.22;
  else if (t === 'senyum') { this.tahan = g.mulut > this.baseMulut * 1.1 ? this.tahan + 1 : 0; ok = this.tahan >= 2; }
  if (ok) { this.lolos.push(t); this.idx++; this.kedip = 0; this.tahan = 0; return true; }
  return false;
};
SesiLiveness.prototype.progres = function () { return this.daftar.map(function (t, i) { return i < this.idx ? 'ok' : i === this.idx ? 'now' : ''; }, this); };
/** Skor 0–100: tantangan (60) + variasi gerak alami mata/mulut/kepala (20) + kualitas rata-rata (20). */
SesiLiveness.prototype.skor = function () {
  const sd = function (a) { if (a.length < 3) return 0; const m = a.reduce(function (x, y) { return x + y; }, 0) / a.length; return Math.sqrt(a.reduce(function (x, y) { return x + (y - m) * (y - m); }, 0) / a.length); };
  const tant = 60 * (this.lolos.length / this.daftar.length);
  const alami = Math.min(1, sd(this.ears) / 0.035) * 8 + Math.min(1, sd(this.mulut) / 0.03) * 6 + Math.min(1, sd(this.yaw) / 0.08) * 6;
  const kual = this.q.length ? this.q.reduce(function (x, y) { return x + y; }, 0) / this.q.length / 100 * 20 : 0;
  return Math.round(Math.min(100, tant + alami + kual) * 10) / 10;
};

/* ---------- Mode simulasi (hanya pratinjau demo, tidak dipakai di produksi) ---------- */
const FaceSim = {
  acak: function (seed) { let s = 0; for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; },
  vektor: function (seed, noise) {
    const r = FaceSim.acak(seed || 'x'), g = function () { let u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    return Array.from({ length: 128 }, function () { return Math.round((g() * 0.09 + (Math.random() - 0.5) * (noise || 0.02)) * 100000) / 100000; });
  }
};
