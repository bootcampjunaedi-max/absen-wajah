/* geo.js — GPS real-time (watchPosition), jarak Haversine ke lokasi kerja, dan statistik jitter untuk deteksi lokasi palsu.
   Server tetap menghitung ulang jarak; perhitungan di sini hanya untuk umpan balik instan. */
'use strict';
const Geo = {
  watchId: null, samples: [], err: null, subs: [], simulasi: null,
  mulai: function () {
    if (Geo.watchId != null || Geo._simTimer) return;
    if (Geo.simulasi) { Geo._simTimer = setInterval(Geo._tickSim, 1500); Geo._tickSim(); return; }
    if (!('geolocation' in navigator)) { Geo.err = 'Perangkat/peramban tidak mendukung GPS.'; Geo._emit(); return; }
    if (!window.isSecureContext) { Geo.err = 'GPS hanya berjalan di alamat https://.'; Geo._emit(); return; }
    Geo.watchId = navigator.geolocation.watchPosition(function (p) {
      Geo.err = null;
      Geo.samples.push({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() });
      if (Geo.samples.length > 15) Geo.samples.shift();
      Geo._emit();
    }, function (e) {
      Geo.err = e.code === 1 ? 'Izin lokasi ditolak. Buka pengaturan peramban → Izin situs → Lokasi → Izinkan.' : e.code === 2 ? 'Sinyal GPS tidak tersedia. Aktifkan GPS/Lokasi di HP lalu coba di area terbuka.' : 'GPS terlalu lama merespons. Coba lagi.';
      Geo._emit();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 });
  },
  _tickSim: function () {
    const s = Geo.simulasi; const j = function () { return (Math.random() - 0.5) * 0.00008; };
    Geo.samples.push({ lat: s.lat + j(), lng: s.lng + j(), acc: 6 + Math.random() * 6, t: Date.now() });
    if (Geo.samples.length > 15) Geo.samples.shift();
    Geo.err = null; Geo._emit();
  },
  berhenti: function () {
    if (Geo.watchId != null) navigator.geolocation.clearWatch(Geo.watchId);
    if (Geo._simTimer) clearInterval(Geo._simTimer);
    Geo.watchId = null; Geo._simTimer = null;
  },
  on: function (fn) { Geo.subs.push(fn); if (Geo.samples.length || Geo.err) fn(Geo.status()); return function () { Geo.subs = Geo.subs.filter(function (x) { return x !== fn; }); }; },
  _emit: function () { const s = Geo.status(); Geo.subs.forEach(function (fn) { try { fn(s); } catch (e) { console.error(e); } }); },
  /** Posisi terbaik: akurasi terkecil dalam 20 detik terakhir. */
  terbaik: function () {
    const now = Date.now(), baru = Geo.samples.filter(function (s) { return now - s.t < 20000; });
    const list = baru.length ? baru : Geo.samples.slice(-1);
    return list.reduce(function (a, b) { return !a || b.acc < a.acc ? b : a; }, null);
  },
  jitter: function () {
    const s = Geo.samples.slice(-8);
    if (s.length < 2) return null;
    const mLat = s.reduce(function (a, x) { return a + x.lat; }, 0) / s.length, mLng = s.reduce(function (a, x) { return a + x.lng; }, 0) / s.length;
    const d = s.map(function (x) { return Geo.jarak(mLat, mLng, x.lat, x.lng); });
    return Math.sqrt(d.reduce(function (a, x) { return a + x * x; }, 0) / d.length);
  },
  status: function () { return { pos: Geo.terbaik(), err: Geo.err, n: Geo.samples.length, jitter: Geo.jitter() }; },
  jarak: function (la1, lo1, la2, lo2) {
    const R = 6371000, r = Math.PI / 180, a = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  },
  /** Bandingkan posisi dengan daftar lokasi kerja; kembalikan lokasi terdekat relatif radiusnya. */
  evaluasi: function (pos, lokasi) {
    if (!pos || !lokasi || !lokasi.length) return null;
    let best = null;
    lokasi.forEach(function (l) {
      const j = Geo.jarak(pos.lat, pos.lng, l.lat, l.lng), sisa = j - l.radius;
      if (!best || sisa < best.sisa) best = { lokasi: l, jarak: Math.round(j), sisa: sisa };
    });
    best.dalam = best.jarak <= best.lokasi.radius;
    best.akurasiOk = pos.acc <= (best.lokasi.akurasi || 50);
    best.ok = best.dalam && best.akurasiOk;
    return best;
  },
  payload: function () {
    const p = Geo.terbaik(), j = Geo.jitter();
    return p ? { lat: p.lat, lng: p.lng, akurasi: Math.round(p.acc * 10) / 10, gps: { n: Geo.samples.length, jitter: j == null ? null : Math.round(j * 100) / 100 } } : null;
  }
};
