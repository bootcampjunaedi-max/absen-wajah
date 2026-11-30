/* core.js — utilitas inti: DOM & template aman, penyimpanan lokal, waktu server, API (batch, dedupe, cache SWR),
   komponen UI (toast, modal, drawer, menu), router SPA, pemuat skrip malas, dan format angka/tanggal. */
'use strict';
const CFG = window.APP_CONFIG || {};
const App = window.App = { S: { token: null, boot: null, me: null, mode: null }, ev: {}, demo: !!CFG.DEMO };
App.on = function (n, fn) { (App.ev[n] = App.ev[n] || []).push(fn); };
App.emit = function (n, d) { (App.ev[n] || []).forEach(function (fn) { try { fn(d); } catch (e) { console.error(e); } }); };

// ---------------- DOM & template ----------------
const $ = function (s, r) { return (r || document).querySelector(s); };
const $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function Raw(s) { this.s = s; } Raw.prototype.toString = function () { return this.s; };
function raw(s) { return new Raw(String(s == null ? '' : s)); }
function _v(v) { if (v instanceof Raw) return v.s; if (Array.isArray(v)) return v.map(_v).join(''); if (v == null || v === false) return ''; return esc(v); }
function html(str) { let o = str[0]; for (let i = 1; i < str.length; i++) o += _v(arguments[i]) + str[i]; return new Raw(o); }
function ic(n, cls) { return raw('<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'); }
function setHTML(el, h) { el.innerHTML = h instanceof Raw ? h.s : String(h); return el; }
function inisial(nama) { return String(nama || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase(); }
function avatar(nama, foto, cls) { return foto && /^https:\/\//.test(foto) ? html`<span class="avatar ${cls || ''}"><img src="${foto}" alt="" loading="lazy" referrerpolicy="no-referrer"></span>` : html`<span class="avatar ${cls || ''}">${inisial(nama)}</span>`; }
function debounce(fn, ms) { let t; return function () { const a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms || 250); }; }

// ---------------- penyimpanan lokal (aman bila diblokir) ----------------
const Store = {
  get: function (k, d) { try { const v = localStorage.getItem('abs.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem('abs.' + k, JSON.stringify(v)); } catch (e) { /* penuh/diblokir */ } },
  del: function (k) { try { localStorage.removeItem('abs.' + k); } catch (e) { /* abaikan */ } },
  bersihkanCache: function () { try { Object.keys(localStorage).filter(function (k) { return k.indexOf('abs.c.') === 0; }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { /* abaikan */ } }
};

// ---------------- waktu (selalu mengikuti jam server) ----------------
const Waktu = {
  offset: Store.get('offset', 0),
  now: function () { return Date.now() + Waktu.offset; },
  tz: function () { return (App.S.boot && App.S.boot.zona) || 'Asia/Jakarta'; },
  label: function () { return (App.S.boot && App.S.boot.konfig && App.S.boot.konfig.LABEL_ZONA) || 'WIB'; },
  bagian: function (ts) {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone: Waktu.tz(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short' });
    const o = {}; f.formatToParts(new Date(ts)).forEach(function (p) { o[p.type] = p.value; }); return o;
  },
  jam: function (ts, detik) { if (!ts) return '--:--'; const p = Waktu.bagian(ts); return p.hour + ':' + p.minute + (detik ? ':' + p.second : ''); },
  tglKey: function (ts) { const p = Waktu.bagian(ts == null ? Waktu.now() : ts); return p.year + '-' + p.month + '-' + p.day; },
  hariIni: function () { return Waktu.tglKey(Waktu.now()); },
  HARI: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  BLN: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  BULAN: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
  dariKey: function (k) { const p = String(k).split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2], 5)); },
  tgl: function (k, opt) {
    if (!k) return '-';
    const d = typeof k === 'number' ? new Date(Waktu.tglKey(k) + 'T05:00:00Z') : Waktu.dariKey(String(k).slice(0, 10));
    const s = d.getUTCDate() + ' ' + Waktu.BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
    return opt === 'pendek' ? s : (opt === 'hari' ? Waktu.HARI[d.getUTCDay()] + ', ' + s : (opt === 'tanpaTahun' ? Waktu.HARI[d.getUTCDay()].slice(0, 3) + ', ' + d.getUTCDate() + ' ' + Waktu.BLN[d.getUTCMonth()] : Waktu.HARI[d.getUTCDay()] + ', ' + s));
  },
  tambahHari: function (k, n) { const d = Waktu.dariKey(k); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); },
  waktuIso: function (iso) { if (!iso) return '-'; const t = new Date(iso).getTime(); return Waktu.tgl(t, 'pendek') + ' ' + Waktu.jam(t); },
  durasi: function (menit) { menit = Math.max(0, Math.round(menit)); const j = Math.floor(menit / 60), m = menit % 60; return j ? j + 'j ' + m + 'm' : m + ' mnt'; },
  sapaan: function () { const h = Number(Waktu.bagian(Waktu.now()).hour); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; }
};
const NAMA_HARI_KERJA = { 1: 'Sen', 2: 'Sel', 3: 'Rab', 4: 'Kam', 5: 'Jum', 6: 'Sab', 7: 'Min' };
function angka(n, d) { return Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: d == null ? 1 : d }); }
function persen(n) { return angka(n, 1) + '%'; }

// ---------------- perangkat ----------------
const Perangkat = {
  id: function () {
    let id = Store.get('device');
    if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2)); Store.set('device', id); }
    return id;
  },
  label: function () {
    const ua = navigator.userAgent;
    const b = /Edg\/(\d+)/.exec(ua) ? 'Edge ' + /Edg\/(\d+)/.exec(ua)[1] : /Chrome\/(\d+)/.exec(ua) ? 'Chrome ' + /Chrome\/(\d+)/.exec(ua)[1] : /Firefox\/(\d+)/.exec(ua) ? 'Firefox ' + /Firefox\/(\d+)/.exec(ua)[1] : /Version\/(\d+).*Safari/.exec(ua) ? 'Safari ' + /Version\/(\d+)/.exec(ua)[1] : 'Browser';
    const o = /Android (\d+)/.exec(ua) ? 'Android ' + /Android (\d+)/.exec(ua)[1] : /iPhone OS (\d+)/.exec(ua) ? 'iOS ' + /iPhone OS (\d+)/.exec(ua)[1] : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Lainnya';
    return b + ' / ' + o;
  },
  info: function () { return { id: Perangkat.id(), label: Perangkat.label() }; }
};

// ---------------- API ----------------
const AKSI_TULIS = /\.(submit|gagal|enroll|ajukan|batal|simpan|import|status|reset|resetSandi|resetPerangkat|bukaKunci|undang|putus|hapus|review|antrean|arsip|rekap|login|darurat|lupa|gantiSandi|keluarSemua|rotasiDarurat)$|^migrasi\./;
const API = {
  sync: { ok: true, ms: 0, t: 0, gagal: 0 },
  _antre: [], _jadwal: null, _inflight: {}, _mem: {},
  url: function () { return String(CFG.GAS_URL || ''); },
  siap: function () { return App.demo || (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(API.url()) && !/GANTI|XXXX/.test(API.url())); },
  async kirim(body) {
    if (!API.siap()) throw new Error('Konfigurasi belum lengkap: isi GAS_URL di js/config.js dengan URL /exec Apps Script.');
    const t0 = Date.now();
    let res;
    try {
      if (App.demo && App.demoTransport) res = await App.demoTransport(body);
      else {
        const ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 45000);
        const r = await fetch(API.url(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal, redirect: 'follow' });
        clearTimeout(to);
        if (!r.ok) throw new Error('Server membalas ' + r.status + '. Pastikan deployment Web App aksesnya "Siapa saja".');
        const teks = await r.text();
        try { res = JSON.parse(teks); } catch (e) { throw new Error('Respons server bukan JSON. Periksa URL /exec & ulangi Deploy.'); }
      }
    } catch (e) {
      API.sync.ok = false; API.sync.gagal++; App.emit('sync', API.sync);
      if (e.name === 'AbortError') throw new Error('Server terlalu lama merespons. Periksa koneksi lalu coba lagi.');
      if (e instanceof TypeError) throw new Error(navigator.onLine === false ? 'Anda sedang offline. Periksa koneksi internet.' : 'Tidak dapat menghubungi server. Periksa koneksi atau URL backend.');
      throw e;
    }
    const lat = Date.now() - t0;
    if (res && res.st) { Waktu.offset = res.st - Date.now() + Math.round(lat / 2); Store.set('offset', Waktu.offset); }
    API.sync = { ok: true, ms: lat, t: Date.now(), gagal: 0, srv: res && res.ms };
    App.emit('sync', API.sync);
    return res;
  },
  /** Permintaan mentah: aksi baca dalam satu tick digabung jadi satu 'batch'. */
  req: function (action, data) {
    const body = { action: action, data: data || {}, token: App.S.token, origin: location.origin + location.pathname.replace(/index\.html$/, '') };
    if (AKSI_TULIS.test(action) || !App.S.token) return API.kirim(body).then(API._periksa);
    const key = action + '|' + JSON.stringify(data || {});
    if (API._inflight[key]) return API._inflight[key];
    const p = new Promise(function (ok, no) {
      API._antre.push({ action: action, data: data || {}, ok: ok, no: no });
      if (!API._jadwal) API._jadwal = setTimeout(API._flush, 0);
    }).then(API._periksa);
    API._inflight[key] = p;
    p.then(function () { delete API._inflight[key]; }, function () { delete API._inflight[key]; });
    return p;
  },
  _flush: function () {
    const q = API._antre.splice(0, API._antre.length); API._jadwal = null;
    for (let i = 0; i < q.length; i += 10) {
      const part = q.slice(i, i + 10);
      if (part.length === 1) { API.kirim({ action: part[0].action, data: part[0].data, token: App.S.token }).then(part[0].ok, part[0].no); continue; }
      API.kirim({ action: 'batch', data: { calls: part.map(function (c) { return { action: c.action, data: c.data }; }) }, token: App.S.token })
        .then(function (res) {
          if (!res.success) { part.forEach(function (c) { c.ok(res); }); return; }
          part.forEach(function (c, j) { c.ok(res.data.results[j]); });
        }, function (e) { part.forEach(function (c) { c.no(e); }); });
    }
  },
  _periksa: function (res) {
    if (res && res.code === 'AUTH' && App.S.token) { setTimeout(function () { App.keluar('Sesi Anda berakhir. Silakan masuk kembali.'); }, 0); }
    return res;
  },
  /** Ambil data dengan cache (memori + localStorage opsional). Mengembalikan data; melempar Error bila gagal. */
  get: async function (action, data, opts) {
    opts = opts || {};
    const key = API._kunci(action, data);
    const res = await API.req(action, data);
    if (!res || !res.success) throw new Error((res && res.message) || 'Gagal memuat data.');
    if (res.data && res.data.same) return API.peek(action, data);
    API._mem[key] = { t: Date.now(), d: res.data };
    if (opts.simpan) Store.set('c.' + key, { t: Date.now(), d: res.data });
    return res.data;
  },
  peek: function (action, data) {
    const key = API._kunci(action, data);
    if (API._mem[key]) return API._mem[key].d;
    const s = Store.get('c.' + key);
    if (s) { API._mem[key] = s; return s.d; }
    return undefined;
  },
  segar: function (action, data, ms) { const e = API._mem[API._kunci(action, data)]; return !!e && Date.now() - e.t < ms; },
  _kunci: function (action, data) { return ((App.S.me && App.S.me.employee_id) || '-') + ':' + action + ':' + JSON.stringify(data || {}); },
  buang: function (prefixes) {
    const pre = [].concat(prefixes || []);
    Object.keys(API._mem).forEach(function (k) { const a = k.split(':')[1]; if (!pre.length || pre.some(function (p) { return a.indexOf(p) === 0; })) delete API._mem[k]; });
    try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('abs.c.') === 0) { const a = k.slice(6).split(':')[1]; if (!pre.length || pre.some(function (p) { return a.indexOf(p) === 0; })) localStorage.removeItem(k); } }); } catch (e) { /* abaikan */ }
  },
  /** Aksi tulis: mengembalikan res; membuang cache terkait bila sukses. */
  post: async function (action, data, bust) {
    const res = await API.req(action, data);
    if (res && res.success && bust) API.buang(bust);
    return res;
  }
};

// ---------------- UI: toast, modal, drawer, menu ----------------
const UI = {
  toast: function (msg, tipe, ms) {
    let box = $('#toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'toast ' + (tipe || 'ok');
    el.setAttribute('role', 'status');
    setHTML(el, html`${ic(tipe === 'bad' ? 'circle-x' : tipe === 'warn' ? 'triangle-alert' : tipe === 'info' ? 'info' : 'circle-check')}<div>${msg}</div>`);
    box.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(function () { el.remove(); }, 320); }, ms || (tipe === 'bad' ? 5200 : 3200));
  },
  hasil: function (res, okMsg) { if (res && res.success) UI.toast(okMsg || res.message || 'Berhasil.', 'ok'); else UI.toast((res && res.message) || 'Gagal.', 'bad'); return res && res.success; },
  modal: function (o) {
    return new Promise(function (resolve) {
      const ov = document.createElement('div'); ov.className = 'overlay';
      setHTML(ov, html`<div class="modal ${o.size || ''}" role="dialog" aria-modal="true" aria-label="${o.title || ''}">
        <div class="modal-h">${o.icon ? html`<span class="ic-bulat ${o.iconCls || ''}">${ic(o.icon)}</span>` : ''}<h3>${o.title || ''}</h3><button class="btn-ico" data-x aria-label="Tutup">${ic('x')}</button></div>
        <div class="modal-b">${o.body instanceof Raw ? o.body : raw(o.body || '')}</div>
        ${o.actions && o.actions.length ? html`<div class="modal-f">${o.actions.map(function (a, i) { return html`<button class="btn ${a.cls || 'ghost'}" data-i="${i}" type="button">${a.ic ? ic(a.ic) : ''}${a.label}</button>`; })}</div>` : ''}
      </div>`);
      document.body.appendChild(ov);
      const tutup = function (v) { ov.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = function (e) { if (e.key === 'Escape' && o.dismiss !== false) tutup(null); };
      document.addEventListener('keydown', onKey);
      ov.addEventListener('click', async function (e) {
        if (e.target === ov && o.dismiss !== false) return tutup(null);
        if (e.target.closest('[data-x]')) return tutup(null);
        const b = e.target.closest('[data-i]');
        if (!b) return;
        const a = o.actions[Number(b.dataset.i)];
        if (a.run) {
          const lama = b.innerHTML; b.disabled = true; setHTML(b, html`${ic('refresh-cw', 'spin')}Memproses…`);
          try { const r = await a.run(ov.querySelector('.modal')); if (r !== false) tutup(r === undefined ? a.val : r); else { b.disabled = false; b.innerHTML = lama; } }
          catch (err) { b.disabled = false; b.innerHTML = lama; UI.toast(err.message, 'bad'); }
        } else tutup(a.val);
      });
      if (o.onOpen) o.onOpen(ov.querySelector('.modal'), tutup);
      const f = ov.querySelector('input,select,textarea'); if (f && o.fokus !== false) setTimeout(function () { f.focus(); }, 60);
    });
  },
  konfirmasi: function (judul, teks, okLabel, cls) {
    return UI.modal({ title: judul, size: 'sm', body: html`<p class="muted">${teks}</p>`, actions: [{ label: 'Batal', val: false }, { label: okLabel || 'Ya, lanjutkan', cls: cls || 'primary', val: true }] });
  },
  drawer: function (o) {
    const w = document.createElement('div'); w.className = 'drawer-wrap';
    setHTML(w, html`<aside class="drawer" role="dialog" aria-modal="true"><div class="modal-h"><h3>${o.title || ''}</h3><button class="btn-ico" data-x aria-label="Tutup">${ic('x')}</button></div><div class="modal-b" style="flex:1">${o.body || ''}</div>${o.foot ? html`<div class="modal-f">${o.foot}</div>` : ''}</aside>`);
    document.body.appendChild(w);
    const tutup = function () { w.remove(); document.removeEventListener('keydown', onKey); if (o.onClose) o.onClose(); };
    const onKey = function (e) { if (e.key === 'Escape') tutup(); };
    document.addEventListener('keydown', onKey);
    w.addEventListener('click', function (e) { if (e.target === w || e.target.closest('[data-x]')) tutup(); });
    const el = w.querySelector('.drawer');
    if (o.onOpen) o.onOpen(el, tutup);
    return { el: el, tutup: tutup };
  },
  menu: function (anchor, items) {
    $$('.menu-pop').forEach(function (m) { m.remove(); });
    const m = document.createElement('div'); m.className = 'menu-pop'; m.setAttribute('role', 'menu');
    setHTML(m, html`${items.filter(Boolean).map(function (it, i) { return html`<button type="button" class="${it.cls || ''}" data-i="${i}">${ic(it.ic || 'chevron-right')}${it.label}</button>`; })}`);
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const left = Math.min(window.innerWidth - m.offsetWidth - 8, Math.max(8, r.right - m.offsetWidth));
    const top = r.bottom + m.offsetHeight + 8 > window.innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6;
    m.style.left = left + 'px'; m.style.top = Math.max(8, top) + 'px';
    const list = items.filter(Boolean);
    const tutup = function (e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', tutup, true); } };
    setTimeout(function () { document.addEventListener('mousedown', tutup, true); }, 0);
    m.addEventListener('click', function (e) { const b = e.target.closest('[data-i]'); if (!b) return; m.remove(); document.removeEventListener('mousedown', tutup, true); list[Number(b.dataset.i)].act(); });
  },
  async tombol(btn, fn) {
    if (btn.disabled) return;
    const lama = btn.innerHTML; btn.disabled = true;
    setHTML(btn, html`${ic('refresh-cw', 'spin')}<span>Memproses…</span>`);
    try { return await fn(); } catch (e) { UI.toast(e.message, 'bad'); } finally { btn.disabled = false; btn.innerHTML = lama; }
  },
  formData: function (root) {
    const o = {};
    $$('[name]', root).forEach(function (el) {
      if (el.type === 'checkbox') { if (el.dataset.multi) { o[el.name] = o[el.name] || []; if (el.checked) o[el.name].push(el.value); } else o[el.name] = el.checked; }
      else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
      else if (el.multiple) o[el.name] = Array.from(el.selectedOptions).map(function (x) { return x.value; });
      else o[el.name] = el.value.trim();
    });
    return o;
  },
  kosong: function (teks, ikon) { return html`<div class="empty">${ic(ikon || 'clipboard-list')}<div>${teks}</div></div>`; },
  skeleton: function (n, h) { return raw(Array.from({ length: n || 3 }).map(function () { return '<div class="skel" style="height:' + (h || 64) + 'px;margin-bottom:10px"></div>'; }).join('')); }
};

// ---------------- chip status ----------------
function chipStatus(s, extra) {
  const map = {
    'Valid': 'ok', 'Tepat Waktu': 'ok', 'Hadir': 'ok', 'Disetujui': 'ok', 'Verified': 'ok', 'Aktif': 'ok', 'Lembur': 'info', 'Dinas Luar': 'info',
    'Terlambat': 'warn', 'Pulang Lebih Awal': 'warn', 'Menunggu': 'warn', 'Pending Verification': 'orange', 'Mencurigakan': 'orange', 'Belum Hadir': '', 'Izin': 'info', 'Sakit': 'info', 'Cuti': 'info',
    'Ditolak': 'bad', 'Alpa': 'bad', 'Rejected': 'bad', 'Nonaktif': 'bad', 'Re-enrollment Required': 'info', 'Not Registered': 'bad', 'Libur': '', 'Dibatalkan': ''
  };
  const label = { 'Pending Verification': 'Menunggu Validasi', 'Verified': 'Terverifikasi', 'Rejected': 'Ditolak', 'Re-enrollment Required': 'Perlu Rekam Ulang', 'Not Registered': 'Belum Terdaftar' }[s] || s;
  return html`<span class="chip ${map[s] == null ? '' : map[s]}">${label}${extra ? ' ' + extra : ''}</span>`;
}
const LABEL_FACE = { 'Not Registered': 'Belum Terdaftar', 'Pending Verification': 'Menunggu Validasi', 'Verified': 'Terverifikasi', 'Rejected': 'Ditolak', 'Re-enrollment Required': 'Perlu Rekam Ulang' };

// ---------------- pemuat skrip/css malas ----------------
const _muat = {};
function muatSkrip(src) {
  if (_muat[src]) return _muat[src];
  _muat[src] = new Promise(function (ok, no) {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = ok; s.onerror = function () { delete _muat[src]; no(new Error('Gagal memuat ' + src.split('/').pop())); };
    document.head.appendChild(s);
  });
  return _muat[src];
}
function muatCss(href) {
  if (_muat[href]) return _muat[href];
  _muat[href] = new Promise(function (ok) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = ok; l.onerror = ok; document.head.appendChild(l); });
  return _muat[href];
}
const Lib = {
  chart: function () { return window.Chart ? Promise.resolve(window.Chart) : muatSkrip('vendor/chart.umd.min.js').then(function () { Chart.defaults.font.family = "'Nunito Sans', sans-serif"; Chart.defaults.color = '#64748b'; return Chart; }); },
  leaflet: function () { return window.L ? Promise.resolve(window.L) : Promise.all([muatCss('vendor/leaflet/leaflet.css'), muatSkrip('vendor/leaflet/leaflet.js')]).then(function () { L.Icon.Default.imagePath = 'vendor/leaflet/images/'; return L; }); },
  xlsx: function () { return window.XLSX ? Promise.resolve(window.XLSX) : muatSkrip('https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js').then(function () { return window.XLSX; }); },
  pdf: function () { return window.jspdf && window.jspdf.jsPDF.API.autoTable ? Promise.resolve(window.jspdf) : muatSkrip('vendor/jspdf.umd.min.js').then(function () { return muatSkrip('vendor/jspdf.plugin.autotable.min.js'); }).then(function () { return window.jspdf; }); }
};

// ---------------- berkas: kompres gambar & baca berkas ----------------
function bacaDataUrl(file) { return new Promise(function (ok, no) { const r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { no(new Error('Berkas tidak bisa dibaca.')); }; r.readAsDataURL(file); }); }
async function siapkanLampiran(file) {
  if (!file) return '';
  if (file.type === 'application/pdf') { if (file.size > 2.4 * 1024 * 1024) throw new Error('PDF maksimal 2,4 MB.'); return bacaDataUrl(file); }
  if (!/^image\//.test(file.type)) throw new Error('Lampiran harus gambar (JPG/PNG) atau PDF.');
  const url = await bacaDataUrl(file);
  const img = await new Promise(function (ok, no) { const i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { no(new Error('Gambar tidak valid.')); }; i.src = url; });
  const sk = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * sk); c.height = Math.round(img.height * sk);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

// ---------------- router SPA (hash) ----------------
const Router = {
  views: {}, cur: null, sections: {},
  def: function (nama, view) { Router.views[nama] = view; },
  parse: function () { const h = location.hash.replace(/^#\/?/, ''); const p = h.split('?'); const q = {}; new URLSearchParams(p[1] || '').forEach(function (v, k) { q[k] = v; }); return { nama: p[0] || '', q: q }; },
  go: function (nama, q) { const s = '#/' + nama + (q ? '?' + new URLSearchParams(q).toString() : ''); if (location.hash === s) Router.render(); else location.hash = s; },
  render: function () {
    const host = $('#view'); if (!host) return;
    let r = Router.parse();
    const daftar = App.navSaatIni ? App.navSaatIni() : [];
    if (!Router.views[r.nama] || (Router.views[r.nama].izin && !Router.views[r.nama].izin())) r = { nama: daftar[0] || '', q: {} };
    const v = Router.views[r.nama]; if (!v) return;
    Object.keys(Router.sections).forEach(function (k) { Router.sections[k].hidden = k !== r.nama; });
    let sec = Router.sections[r.nama];
    const baru = !sec;
    if (baru) { sec = document.createElement('section'); sec.className = 'view'; sec.dataset.view = r.nama; host.appendChild(sec); Router.sections[r.nama] = sec; }
    const sebelum = Router.cur; Router.cur = r.nama;
    if (sebelum && sebelum !== r.nama && Router.views[sebelum] && Router.views[sebelum].keluar) Router.views[sebelum].keluar();
    App.emit('route', r);
    try { v.tampil(sec, r.q, baru); } catch (e) { console.error(e); setHTML(sec, UI.kosong('Terjadi kesalahan saat menampilkan halaman: ' + e.message, 'circle-alert')); }
    if (!v.tetapScroll) window.scrollTo(0, 0);
  },
  reset: function () { Object.keys(Router.sections).forEach(function (k) { Router.sections[k].remove(); }); Router.sections = {}; Router.cur = null; }
};
window.addEventListener('hashchange', function () { Router.render(); });
