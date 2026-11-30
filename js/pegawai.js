/* pegawai.js — Aplikasi HP pegawai: Beranda (status & tombol absen), alur Absen (GPS → wajah & liveness),
   Riwayat, Jadwal, Koreksi/Izin, Profil, dan Registrasi Wajah. Semua tampilan memakai cache SWR: tampil instan
   dari data terakhir, lalu disegarkan di latar. */
'use strict';
const Pegawai = {};
const MOTIVASI = ['Semangat beraktivitas dan jaga ritme kerja produktifmu hari ini.', 'Langkah kecil yang konsisten membawa hasil besar.', 'Terima kasih sudah hadir dan berkontribusi hari ini.', 'Jangan lupa istirahat sejenak dan minum air putih.', 'Kerja hebat dimulai dari datang tepat waktu.'];
function namaDepan(n) { return String(n || '').split(/\s+/).slice(0, 2).join(' '); }

// ------------------------------------------------------------------ shell
Pegawai.shell = function () {
  const me = App.S.me, b = App.S.boot;
  setHTML($('#app'), html`<div class="m-shell">
    <header class="m-top">
      <button class="btn-ico hide" id="mBack" aria-label="Kembali">${ic('arrow-left', 's24')}</button>
      <span class="m-logo" id="mLogo">${ic('scan-face')}</span>
      <div class="m-title"><b class="ellipsis">${CFG.NAMA_APLIKASI || 'Sistem Absensi'}</b><span id="mSub">Beranda</span></div>
      <button class="btn-ico" id="mBell" aria-label="Notifikasi">${ic('bell')}<span class="badge dot-abs hide" id="mBellN"></span></button>
      <a href="#/profil" aria-label="Profil">${avatar(me.nama, me.foto_profil, 'sm')}</a>
    </header>
    <main class="m-main" id="view"></main>
    <nav class="bottom-nav" id="bnav" aria-label="Navigasi utama">
      ${[['beranda', 'house', 'Beranda'], ['riwayat', 'history', 'Riwayat'], ['jadwal', 'calendar-days', 'Jadwal'], ['koreksi', 'file-pen-line', 'Koreksi'], ['profil', 'circle-user-round', 'Profil']].map(function (x) {
        return html`<a href="#/${x[0]}" data-nav="${x[0]}"><span class="pill">${ic(x[1], 's24')}</span>${x[2]}${x[0] === 'koreksi' ? html`<span class="badge hide" id="nKor"></span>` : ''}</a>`;
      })}
    </nav></div>`);
  $('#mBack').onclick = function () { history.length > 1 ? history.back() : Router.go('beranda'); };
  $('#mBell').onclick = Pegawai.notifikasi;
  Router.views = {};
  ['beranda', 'absen', 'riwayat', 'jadwal', 'koreksi', 'profil', 'wajah'].forEach(function (n) { Router.def(n, Pegawai.V[n]); });
  App.navSaatIni = function () { return ['beranda']; };
  App.on('route', Pegawai._onRoute);
};
Pegawai._onRoute = function (r) {
  if (App.S.mode !== 'pegawai') return;
  const v = Router.views[r.nama] || {};
  $$('#bnav a').forEach(function (a) { a.classList.toggle('on', a.dataset.nav === r.nama || (r.nama === 'wajah' && a.dataset.nav === 'profil')); });
  const sub = !!v.sub;
  $('#mBack').classList.toggle('hide', !sub); $('#mLogo').classList.toggle('hide', sub);
  $('#bnav').classList.toggle('hide', !!v.tanpaNav);
  $('#mSub').textContent = v.judul || '';
};
Pegawai.notifikasi = function () {
  const d = API.peek('pegawai.beranda', {}) || {};
  const items = [];
  if (d.face && d.face.status !== 'Verified') items.push(html`<div class="list-item"><span class="ic-bulat warn">${ic('scan-face')}</span><div class="grow"><div class="t">Registrasi wajah: ${LABEL_FACE[d.face.status] || d.face.status}</div><div class="s">${d.face.catatan || 'Lengkapi agar dapat absen.'}</div></div></div>`);
  if (d.timMenunggu) items.push(html`<div class="list-item"><span class="ic-bulat">${ic('users')}</span><div class="grow"><div class="t">${d.timMenunggu} pengajuan tim menunggu</div><div class="s">Buka menu Koreksi → Persetujuan Tim</div></div></div>`);
  if (d.kunci) items.push(html`<div class="list-item"><span class="ic-bulat bad">${ic('lock')}</span><div class="grow"><div class="t">Absensi terkunci sementara</div><div class="s">Hingga ${Waktu.jam(d.kunci)} ${Waktu.label()}</div></div></div>`);
  if (d.izin) items.push(html`<div class="list-item"><span class="ic-bulat">${ic('tree-palm')}</span><div class="grow"><div class="t">${d.izin.jenis} aktif</div><div class="s">${Waktu.tgl(d.izin.mulai, 'pendek')} – ${Waktu.tgl(d.izin.selesai, 'pendek')}</div></div></div>`);
  UI.modal({ title: 'Notifikasi', size: 'sm', body: items.length ? html`${items}` : UI.kosong('Tidak ada notifikasi baru.', 'bell') });
};

Pegawai.V = {};

// ------------------------------------------------------------------ BERANDA
Pegawai.V.beranda = {
  judul: 'Beranda',
  tampil: function (sec) {
    const self = this, cache = API.peek('pegawai.beranda', {});
    if (cache) self.render(sec, cache); else setHTML(sec, UI.skeleton(4, 110));
    API.get('pegawai.beranda', {}, { simpan: true }).then(function (d) { self.render(sec, d); }).catch(function (e) { if (!cache) setHTML(sec, html`<div class="card">${UI.kosong(e.message, 'wifi-off')}<button class="btn primary block" data-act="ulang">${ic('refresh-cw')}Coba lagi</button></div>`); else UI.toast(e.message, 'warn'); });
    sec.onclick = function (e) { const a = e.target.closest('[data-act]'); if (a) self.aksi(a.dataset.act, a, sec); };
    Geo.mulai();
    if (self._unsub) self._unsub();
    self._unsub = Geo.on(function () { self.gps(sec); });
    clearInterval(self._jam); self._jam = setInterval(function () { self.tick(sec); }, 1000);
  },
  keluar: function () { clearInterval(this._jam); if (this._unsub) this._unsub(); this._unsub = null; if (Router.cur !== 'absen') Geo.berhenti(); },
  aksi: function (act, el, sec) {
    const d = this.data || {};
    if (act === 'ulang') return Router.render();
    if (act === 'riwayat') return Router.go('riwayat');
    if (act === 'wajah') return Router.go('wajah');
    if (act === 'absen') {
      const a = d.hari && d.hari.aksi;
      if (!d.face || d.face.status !== 'Verified') return Router.go('wajah');
      if (d.kunci && d.kunci > Waktu.now()) return UI.toast('Absensi terkunci hingga ' + Waktu.jam(d.kunci) + '. Hubungi admin bila perlu.', 'warn');
      if (a === 'izin') return UI.toast('Anda sedang ' + d.izin.jenis + ' hari ini.', 'info');
      if (a === 'tanpa_jadwal') return UI.toast('Jadwal kerja belum diatur. Hubungi admin.', 'warn');
      return Router.go('absen', { tipe: a === 'pulang' ? 'pulang' : 'masuk' });
    }
    if (act === 'pulang-lagi') return Router.go('absen', { tipe: 'pulang' });
  },
  render: function (sec, d) {
    this.data = d;
    const me = App.S.me, sh = d.shift, h = d.hari || {};
    const nKor = $('#nKor'); if (nKor) { nKor.textContent = d.timMenunggu || ''; nKor.classList.toggle('hide', !d.timMenunggu); }
    const bell = $('#mBellN'); const nb = (d.face && d.face.status !== 'Verified' ? 1 : 0) + (d.timMenunggu ? 1 : 0) + (d.kunci ? 1 : 0);
    if (bell) { bell.textContent = nb; bell.classList.toggle('hide', !nb); }
    if (d.face && d.face.status === 'Verified') Face.prefetch();
    const z = Waktu.label();
    const chipShift = !sh ? html`<span class="chip bad">Belum diatur</span>` : sh.libur ? html`<span class="chip">${sh.libur}</span>` : !sh.hariKerja ? html`<span class="chip">Libur</span>` : html`<span class="chip ok"><span class="dot"></span>Aktif</span>`;
    const masukChip = h.masuk ? (h.masuk.sj === 'Terlambat' ? html`<span class="chip warn">${ic('alarm-clock', 's14')}Terlambat ${h.masuk.sm} mnt</span>` : html`<span class="chip ok" style="background:#fff">${ic('circle-check', 's14')}${h.masuk.sj || 'Tercatat'}</span>`) : html`<span class="chip">Belum absen</span>`;
    setHTML(sec, html`
      <div class="hero-greet">
        <div class="row wrap gap-6">
          <span class="chip info">${ic('id-card', 's14')}${[me.jabatan, me.divisi].filter(Boolean).join(' • ') || 'Pegawai'}</span>
          <span class="chip outline">${ic('calendar-days', 's14')}${Waktu.tgl(Waktu.hariIni(), 'hari')}</span>
        </div>
        <h2>${Waktu.sapaan()}, ${namaDepan(me.nama)}!</h2>
        <p>${ic('sun', 's24')}<span>${MOTIVASI[Number(Waktu.hariIni().slice(8)) % MOTIVASI.length]}</span></p>
      </div>
      <div class="gps-pill" id="gpsPill"><span class="pulse-dot warn"></span><span class="txt">Mencari sinyal GPS…</span></div>
      <div class="card punch">
        <div class="shift-row">
          <span class="ic-bulat">${ic('clock')}</span>
          <div class="grow"><div class="small muted">Jadwal Shift</div><div class="semi" style="color:var(--ink)">${sh ? sh.jadwal.nama + ' (' + sh.jadwal.masuk + ' - ' + sh.jadwal.pulang + ' ' + z + ')' : 'Belum ada jadwal'}</div></div>
          ${chipShift}
        </div>
        <div class="tiles">
          <div class="tile"><div class="lbl2">${ic('log-in', 's16')}Jam Masuk</div><div class="big">${h.masuk ? Waktu.jam(h.masuk.ts) : '--:--'} <small>${z}</small></div>${masukChip}</div>
          <div class="tile"><div class="lbl2" style="color:var(--orange-ink)">${ic('log-out', 's16')}Jam Pulang</div><div class="big">${h.pulang ? Waktu.jam(h.pulang.ts) : '--:--'} <small>${z}</small></div><div class="small muted" id="sisaKerja">${h.pulang ? (h.pulang.sj || 'Tercatat') : ''}</div></div>
        </div>
        <div class="absen-btn-wrap">${this.tombol(d)}</div>
        <div class="server-clock">${ic('clock-3', 's16')}<b id="jamServer">${Waktu.jam(Waktu.now(), true)}</b> ${z} <span class="muted">•</span> <span class="small">Waktu Server Presisi</span></div>
        ${h.ditolak ? html`<p class="center small mt-8" style="color:var(--red-ink)">${h.ditolak} percobaan ditolak hari ini${d.gagal ? ' · sisa ' + Math.max(0, (App.S.boot.konfig.RETRY_LIMIT || 5) - d.gagal) + ' percobaan' : ''}</p>` : ''}
      </div>
      ${this.kartuWajah(d)}
      ${d.izin ? html`<div class="card tint mt-12 row"><span class="ic-bulat">${ic(d.izin.jenis === 'Dinas Luar' ? 'plane' : 'tree-palm')}</span><div class="grow"><b>${d.izin.jenis}</b><div class="small muted">${Waktu.tgl(d.izin.mulai, 'pendek')} – ${Waktu.tgl(d.izin.selesai, 'pendek')}${d.izin.jenis === 'Dinas Luar' ? ' · absen dapat dilakukan di luar geofence' : ''}</div></div></div>` : ''}
      <div class="sec-title"><h3>${ic('history', 's24')}Riwayat Kehadiran Terbaru</h3><a href="#/riwayat" class="semi row gap-4">Lihat Semua ${ic('chevron-right', 's16')}</a></div>
      <div class="card" style="padding:10px">${(d.riwayat || []).length ? html`${d.riwayat.slice(0, 5).map(Pegawai.itemRiwayat)}` : UI.kosong('Belum ada riwayat kehadiran.', 'calendar-days')}</div>`);
    this.gps(sec); this.tick(sec);
  },
  tombol: function (d) {
    const h = d.hari || {}, f = d.face || {};
    const b = function (cls, ikon, t1, t2, act) { return html`<button class="absen-btn ${cls}" data-act="${act || 'absen'}" id="btnAbsen">${raw('<span class="face">' + ic(ikon, 's28').s + '</span>')}<span class="t1">${raw(t1)}</span><span class="t2">${t2}</span></button>`; };
    if (f.status !== 'Verified') return f.status === 'Pending Verification' ? b('mati', 'hourglass', 'MENUNGGU<br>VALIDASI', 'Wajah sedang ditinjau', 'wajah') : b('', 'scan-face', 'REKAM<br>WAJAH', 'Wajib sebelum absen', 'wajah');
    if (d.kunci && d.kunci > Waktu.now()) return b('mati', 'lock', 'TERKUNCI', 'Hingga ' + Waktu.jam(d.kunci));
    if (h.aksi === 'tanpa_jadwal') return b('mati', 'calendar-x', 'TANPA<br>JADWAL', 'Hubungi admin');
    if (h.aksi === 'izin') return b('mati', 'tree-palm', String(d.izin.jenis).toUpperCase(), 'Selamat beristirahat');
    if (h.pulang) return html`${b('selesai', 'circle-check', 'SELESAI', 'Absen hari ini lengkap', 'noop')}<button class="btn xs ghost mt-12" data-act="pulang-lagi">${ic('refresh-cw', 's14')}Perbarui jam pulang</button>`;
    if (h.aksi === 'pulang') return b('pulang', 'scan-face', 'ABSEN<br>PULANG', 'Verifikasi Wajah');
    return b('', 'scan-face', 'ABSEN<br>MASUK', 'Verifikasi Wajah');
  },
  kartuWajah: function (d) {
    const f = d.face || {}, ok = f.status === 'Verified';
    return html`<div class="face-card" data-act="wajah" role="button" tabindex="0" style="cursor:pointer">
      <span class="ic-bulat ${ok ? 'ok' : 'warn'}" style="background:#d4e6e1">${ic(ok ? 'shield-check' : 'scan-face')}</span>
      <div class="grow"><div class="semi" style="color:var(--ink);font-size:16px">${ok ? 'Wajah Terverifikasi' : 'Registrasi Wajah: ' + (LABEL_FACE[f.status] || 'Belum')}</div><div class="small muted">${ok ? 'Biometrik 1:1 Template Aktif' : (f.catatan || 'Ketuk untuk merekam wajah Anda')}</div></div>
      ${ok ? html`<span class="chip solid-ok">${ic('check', 's14')}Siap</span>` : html`<span class="chip orange">${ic('chevron-right', 's14')}Buka</span>`}</div>`;
  },
  gps: function (sec) {
    const el = $('#gpsPill', sec); if (!el) return;
    const st = Geo.status(), d = this.data || {}, lok = d.lokasi || [];
    const dl = d.izin && d.izin.jenis === 'Dinas Luar';
    if (st.err) return setHTML(el, html`<span class="pulse-dot bad"></span><span class="txt"><b>GPS bermasalah</b> • ${st.err}</span>`);
    if (!st.pos) return setHTML(el, html`<span class="pulse-dot warn"></span><span class="txt">Mencari sinyal GPS…</span>`);
    const ev = Geo.evaluasi(st.pos, lok);
    if (!ev) return setHTML(el, html`<span class="pulse-dot warn"></span><span class="txt">Lokasi kerja belum diatur</span><span class="chip info">${ic('locate-fixed', 's14')}±${Math.round(st.pos.acc)} m</span>`);
    const cls = ev.ok || dl ? '' : 'bad';
    setHTML(el, html`<span class="pulse-dot ${cls}"></span><span class="txt ellipsis"><b>${ev.dalam ? 'Di area kerja' : dl ? 'Dinas luar' : 'Di luar area'}</b> • ${angka(ev.jarak, 0)} m dari ${ev.lokasi.nama}</span><span class="chip ${ev.akurasiOk ? 'info' : 'warn'}">${ic('locate-fixed', 's14')}±${Math.round(st.pos.acc)} m</span>`);
  },
  tick: function (sec) {
    const j = $('#jamServer', sec); if (j) j.textContent = Waktu.jam(Waktu.now(), true);
    const d = this.data || {}, s = $('#sisaKerja', sec);
    if (s && d.shift && d.hari && d.hari.masuk && !d.hari.pulang) {
      const sisa = (d.shift.selesai - Waktu.now()) / 60000;
      s.textContent = sisa > 0 ? 'Selesai dlm ' + Waktu.durasi(sisa) : 'Waktunya pulang';
    }
  }
};
Pegawai.itemRiwayat = function (r) {
  const hadir = ['Hadir', 'Terlambat', 'Dinas Luar'].indexOf(r.status) > -1;
  const cls = r.status === 'Hadir' ? 'ok' : r.status === 'Terlambat' ? 'warn' : r.status === 'Alpa' ? 'bad' : 'grey';
  const ikon = r.status === 'Terlambat' ? 'alarm-clock' : hadir ? 'user-check' : r.status === 'Alpa' ? 'user-x' : r.status === 'Libur' ? 'sun' : ['Izin', 'Sakit', 'Cuti'].indexOf(r.status) > -1 ? 'tree-palm' : 'clock';
  const chip = r.status === 'Hadir' ? html`<span class="chip ok">Tepat Waktu</span>` : r.status === 'Terlambat' ? html`<span class="chip orange">Terlambat ${r.terlambat} mnt</span>` : chipStatus(r.status);
  return html`<div class="list-item">
    <span class="ic-bulat ${cls}" style="${cls === 'ok' ? 'background:#6bfe9c33' : ''}">${ic(ikon)}</span>
    <div class="grow"><div class="t">${Waktu.tgl(r.tanggal, 'hari')}</div>
      <div class="s"><span class="num">${r.masuk || '--:--'} - ${r.pulang || '--:--'}</span>${r.lokasi ? html`<span>•</span><span class="row gap-4" style="color:var(--primary-2)">${ic('map-pin', 's14')}${r.lokasi}</span>` : ''}</div>
      ${r.catatan ? html`<div class="xs muted">${r.catatan}</div>` : ''}</div>
    <div class="r">${chip}<span class="xs muted">${r.curiga ? 'Ditinjau' : hadir ? 'Valid Biometrik' : ''}</span></div></div>`;
};

// ------------------------------------------------------------------ ABSEN (GPS → wajah & liveness)
Pegawai.V.absen = {
  judul: 'Presensi Kehadiran', sub: true, tanpaNav: true,
  tampil: function (sec, q) {
    this.tipe = q.tipe === 'pulang' ? 'pulang' : 'masuk';
    this.judul = 'Presensi ' + (this.tipe === 'pulang' ? 'Pulang' : 'Masuk');
    $('#mSub').textContent = this.judul;
    this.bersih();
    this.sec = sec; this.aktif = true;
    const d = API.peek('pegawai.beranda', {});
    if (!d) { Router.go('beranda'); return; }
    this.d = d;
    Geo.mulai();
    Face.muat().catch(function () { });
    this.langkah1();
  },
  keluar: function () { this.bersih(); Geo.berhenti(); },
  bersih: function () { this.aktif = false; Face.stop(this.stream); this.stream = null; clearTimeout(this._t); if (this._unsub) this._unsub(); this._unsub = null; },
  langkah1: function () {
    const self = this, sec = this.sec, dl = this.d.izin && this.d.izin.jenis === 'Dinas Luar';
    setHTML(sec, html`<div class="step-bar"><span class="pulse-dot warn" style="background:var(--primary-2)"></span><span class="grow">Langkah 1 dari 2: Validasi Lokasi GPS</span><span class="chip outline">Aktif</span></div>
      <div class="card mt-12 center" id="gpsBox" style="padding:26px 16px"><div class="ic-bulat" style="width:72px;height:72px;margin:0 auto 12px">${ic('satellite-dish', 's28')}</div><h3>Memeriksa lokasi Anda…</h3><p class="muted">Pastikan GPS aktif dan Anda berada di area kantor.</p></div>`);
    let selesai = false;
    this._unsub = Geo.on(function (st) {
      if (!self.aktif || selesai) return;
      const box = $('#gpsBox', sec); if (!box) return;
      if (st.err) return setHTML(box, html`<div class="ic-bulat bad" style="width:72px;height:72px;margin:0 auto 12px">${ic('map-pinned', 's28')}</div><h3>GPS belum siap</h3><p class="muted">${st.err}</p><button class="btn primary block mt-12" data-ulang>${ic('refresh-cw')}Coba lagi</button>`);
      if (!st.pos) return;
      const ev = Geo.evaluasi(st.pos, self.d.lokasi || []);
      if (!ev) return setHTML(box, html`<div class="ic-bulat warn" style="width:72px;height:72px;margin:0 auto 12px">${ic('map-pin', 's28')}</div><h3>Lokasi kerja belum diatur</h3><p class="muted">Hubungi admin untuk menetapkan lokasi kerja Anda.</p>`);
      if (ev.ok || (dl && ev.akurasiOk)) {
        selesai = true;
        setHTML(box, html`<div class="ic-bulat ok" style="width:72px;height:72px;margin:0 auto 12px">${ic('map-pin', 's28')}</div><h3>${ev.dalam ? 'Lokasi sah' : 'Dinas luar — lokasi tercatat'}</h3><p class="muted">${angka(ev.jarak, 0)} m dari ${ev.lokasi.nama} (radius ${ev.lokasi.radius} m) · akurasi ±${Math.round(st.pos.acc)} m</p>`);
        self.ev = ev;
        self._t = setTimeout(function () { if (self.aktif) self.langkah2(); }, 650);
      } else {
        const pesan = !ev.akurasiOk ? 'Sinyal GPS kurang akurat (±' + Math.round(st.pos.acc) + ' m, batas ' + (ev.lokasi.akurasi || 50) + ' m). Pindah ke area terbuka atau dekat jendela.' : 'Anda berada ' + angka(ev.jarak, 0) + ' m dari ' + ev.lokasi.nama + ' (radius ' + ev.lokasi.radius + ' m).';
        setHTML(box, html`<div class="ic-bulat ${ev.akurasiOk ? 'bad' : 'warn'}" style="width:72px;height:72px;margin:0 auto 12px">${ic(ev.akurasiOk ? 'map-pinned' : 'locate-fixed', 's28')}</div><h3>${ev.akurasiOk ? 'Di luar area kerja' : 'Menunggu akurasi GPS'}</h3><p class="muted">${pesan}</p><p class="xs muted">Halaman ini terus memperbarui posisi Anda secara otomatis.</p><a class="btn ghost block mt-12" href="#/beranda">Kembali</a>`);
      }
    });
    sec.onclick = function (e) { if (e.target.closest('[data-ulang]')) { Geo.berhenti(); Geo.samples = []; Geo.err = null; Geo.mulai(); } };
  },
  langkah2: async function () {
    const self = this, sec = this.sec, kfg = App.S.boot.konfig || {};
    if (this._unsub) { this._unsub(); this._unsub = null; }
    const ev = this.ev;
    setHTML(sec, html`<div class="step-bar"><span class="pulse-dot" style="background:var(--primary-2)"></span><span class="grow">Langkah 2 dari 2: Verifikasi Wajah &amp; Liveness</span><span class="chip outline">Aktif</span></div>
      <div class="card tint mt-8 row" style="padding:12px"><span class="ic-bulat warn" style="background:#ffe4c9">${ic('smile')}</span><span class="grow">Posisikan wajah Anda di dalam bingkai oval dan ikuti instruksi ceria kami!</span></div>
      <div class="cam-wrap" id="cam">
        ${Face.simulasi ? html`<div class="sim">${ic('scan-face', 's40')}<div class="scanline"></div></div>` : html`<video id="vid" playsinline muted></video>`}
        <div class="oval" id="oval"></div>
        <div class="cam-top"><span class="cam-pill" id="pDet"><span class="pulse-dot warn"></span>Menyiapkan pemindai wajah…</span><div class="challenge hide" id="chal"></div></div>
        <div class="cam-mid hide" id="pPas"><span class="chip ok" style="background:#4ae183;color:#00210c">${ic('circle-check', 's14')}Posisi Pas</span></div>
        <div class="cam-adj" id="pAdj">${ic('scan-line', 's16')}<span>Memuat model…</span></div>
        <div class="cam-bot"><div class="row"><span style="color:#4ae183">${ic('map-pin')}</span><span class="grow ellipsis">${ev.lokasi.nama} (Radius ${angka(ev.jarak, 0)} m / ${ev.lokasi.radius} m)</span><span class="chip" style="background:#4ae183;color:#00210c">${ev.dalam ? 'Sah' : 'DL'}</span></div>
          <div class="meters"><div class="meter"><span>Liveness:</span><b id="mLive">--</b></div><div class="meter"><span>Kualitas:</span><b id="mQual">--</b></div></div></div>
      </div>
      <div class="hints"><span>${ic('smile', 's14')}Lepas masker</span><span>${ic('sun', 's14')}Pencahayaan cukup</span><span>${ic('user-round', 's14')}Satu orang saja</span></div>
      <button class="btn primary lg block mt-12" id="btnAmbil" disabled>${ic('scan-face')}Ambil Foto &amp; Verifikasi Presensi</button>`);
    const btn = $('#btnAmbil', sec);
    try {
      await Face.muat();
      if (!self.aktif) return;
      const vid = $('#vid', sec);
      self.stream = await Face.kamera(vid);
      if (!self.aktif) return Face.stop(self.stream);
      self.video = vid;
    } catch (e) { return self.gagal(e.message, false); }
    const sesi = self.sesi = new SesiLiveness(Number(kfg.JUMLAH_TANTANGAN) || 2);
    const mulai = Date.now();
    let stabil = 0, multi = 0, nMaks = 1, kirim = false;
    const ambil = async function () {
      if (kirim) return; kirim = true; btn.disabled = true;
      await self.kirim(sesi, nMaks);
    };
    btn.onclick = ambil;
    const loop = async function () {
      if (!self.aktif || kirim) return;
      const t0 = performance.now();
      let r;
      try { r = Face.simulasi ? self.simFrame(sesi) : await Face.deteksi(self.video); } catch (e) { r = { n: 0 }; }
      if (!self.aktif || kirim) return;
      if (r.n > 1) { multi++; nMaks = Math.max(nMaks, r.n); } else multi = Math.max(0, multi - 1);
      const pos = Face.posisi(r);
      self.ui(r, pos, sesi);
      if (pos.ok) sesi.frame(r);
      if (multi > 12) { kirim = true; return self.gagal('Terdeteksi lebih dari satu wajah. Pastikan hanya Anda di depan kamera.', true, 'Lebih dari satu wajah'); }
      if (sesi.selesai()) {
        btn.disabled = false;
        stabil = pos.ok && Math.abs(r.geo.yaw) < 0.12 ? stabil + 1 : 0;
        if (stabil >= 3) return ambil();
      }
      if (Date.now() - mulai > 30000 && !sesi.selesai()) { kirim = true; return self.gagal('Tantangan gerak tidak selesai dalam 30 detik. Pastikan wajah terang dan ikuti instruksi.', true, 'Tantangan liveness tidak selesai'); }
      self._t = setTimeout(loop, Math.max(0, 90 - (performance.now() - t0)));
    };
    loop();
  },
  simFrame: function (sesi) {
    const t = Date.now(); this._simT = this._simT || t;
    const cur = sesi.sekarang(), fase = ((t - this._simT) % 1400) / 1400;
    const g = { ear: 0.3, yaw: 0, mulut: 0.8, mata: 120 };
    if (cur === 'kedip') g.ear = (fase > 0.2 && fase < 0.32) || (fase > 0.6 && fase < 0.72) ? 0.12 : 0.3 + Math.random() * 0.02;
    if (cur === 'kiri' && fase > 0.4) g.yaw = 0.3; if (cur === 'kanan' && fase > 0.4) g.yaw = -0.3; if (cur === 'senyum' && fase > 0.3) g.mulut = 1.0;
    g.mulut += Math.random() * 0.02;
    return { n: 1, skor: 0.95, geo: g, q: { skor: 90 + Math.round(Math.random() * 6), sTerang: 1, terang: 130 }, cx: 0.5, cy: 0.45, ukuran: 0.4 };
  },
  ui: function (r, pos, sesi) {
    const sec = this.sec;
    const oval = $('#oval', sec), pDet = $('#pDet', sec), pPas = $('#pPas', sec), adj = $('#pAdj', sec), chal = $('#chal', sec);
    if (!oval) return;
    oval.className = 'oval ' + (pos.ok ? 'ok' : r.n ? 'bad' : '');
    setHTML(pDet, r.n ? html`<span class="pulse-dot ${r.q.skor >= 75 ? '' : 'warn'}"></span>Wajah Terdeteksi <span style="color:${r.q.skor >= 75 ? 'var(--green-deep)' : 'var(--orange-ink)'}">(Kualitas: ${r.q.skor}% - ${r.q.skor >= 75 ? 'Bagus' : 'Cukup'})</span>` : html`<span class="pulse-dot bad"></span>Wajah belum terdeteksi`);
    pPas.classList.toggle('hide', !pos.ok);
    setHTML(adj, html`${ic(pos.ok ? 'scan-line' : 'move', 's16')}<span>${pos.ok ? (sesi.selesai() ? 'Tahan, menangkap wajah…' : 'Menyesuaikan…') : pos.pesan}</span>`);
    if (sesi.selesai()) setHTML(chal, html`<span class="ic-bulat ok">${ic('check')}</span><div class="grow"><div class="lbl3" style="color:var(--green-deep)">TANTANGAN SELESAI</div><div class="txt">Hadap lurus ke kamera sebentar</div></div>`);
    else { const t = TANTANGAN[sesi.sekarang()]; setHTML(chal, html`<span class="ic-bulat warn" style="background:#ffe4c9">${ic(t.ikon)}</span><div class="grow"><div class="lbl3">TANTANGAN GERAK ${sesi.idx + 1}/${sesi.daftar.length}</div><div class="txt">${t.teks}</div><div class="prog">${sesi.progres().map(function (p) { return html`<i class="${p}"></i>`; })}</div></div>`); }
    chal.classList.remove('hide');
    $('#mLive', sec).textContent = sesi.base ? persen(sesi.skor()) : '--';
    $('#mQual', sec).textContent = r.n ? r.q.skor + '%' : '--';
  },
  kirim: async function (sesi, nMaks) {
    const self = this, sec = this.sec, me = App.S.me;
    const adj = $('#pAdj', sec); if (adj) setHTML(adj, html`${ic('refresh-cw', 's16 spin')}<span>Mengekstrak biometrik…</span>`);
    let desc = null, foto = '';
    try {
      if (Face.simulasi) { desc = { d: FaceSim.vektor(me.employee_id, 0.02), skor: 0.95 }; foto = self.fotoSim(); }
      else {
        for (let i = 0; i < 4 && !desc; i++) desc = await Face.descriptor(self.video);
        foto = Face.foto(self.video);
      }
    } catch (e) { desc = null; }
    Face.stop(self.stream); self.stream = null;
    if (!desc) return self.gagal('Wajah tidak terbaca saat pengambilan. Ulangi dengan wajah menghadap lurus.', false);
    const gps = Geo.payload();
    const q = sesi.q.length ? Math.round(sesi.q.reduce(function (a, b) { return a + b; }, 0) / sesi.q.length) : 80;
    setHTML(sec, html`<div class="card result"><div class="big-ic" style="background:var(--tint);color:var(--primary)">${ic('refresh-cw', 's40 spin')}</div><h2>Memverifikasi…</h2><p class="muted">Mencocokkan wajah 1:1, lokasi, dan waktu server.</p></div>`);
    const payload = Object.assign({ tipe: self.tipe, embedding: desc.d, faceCount: nMaks, quality: q, liveness: { score: sesi.skor(), lolos: sesi.lolos, daftar: sesi.daftar }, device: Perangkat.info(), clientTime: Date.now(), foto: foto }, gps || {});
    let res;
    try { res = await API.post('absen.submit', payload, ['pegawai.beranda', 'absen.riwayat']); }
    catch (e) { return self.gagal(e.message, false); }
    if (!self.sec) return;
    if (res.success) self.sukses(res.data, res.message);
    else self.gagal(res.message, false, null, res.code);
  },
  fotoSim: function () {
    const c = document.createElement('canvas'); c.width = 240; c.height = 180;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 240, 180); g.addColorStop(0, '#1672df'); g.addColorStop(1, '#ff9f43');
    x.fillStyle = g; x.fillRect(0, 0, 240, 180); x.fillStyle = '#fff'; x.font = 'bold 48px sans-serif'; x.textAlign = 'center'; x.fillText(inisial(App.S.me.nama), 120, 108);
    return c.toDataURL('image/jpeg', 0.6);
  },
  sukses: function (d, pesan) {
    const curiga = d.status === 'Mencurigakan';
    // Optimistic: perbarui cache beranda agar langsung tampil benar saat kembali
    const b = API.peek('pegawai.beranda', {});
    if (b && b.hari) {
      const rec = { id: d.id, t: d.tipe, ts: d.waktu, st: d.status, sj: d.status_jadwal, sm: d.selisih, s: d.similarity, v: d.liveness };
      if (d.tipe === 'masuk') { b.hari.masuk = rec; b.hari.aksi = 'pulang'; } else b.hari.pulang = rec;
      API._mem[API._kunci('pegawai.beranda', {})] = { t: 0, d: b };
    }
    setHTML(this.sec, html`<div class="card result">
      <div class="big-ic ${curiga ? 'warn' : 'ok'}">${ic(curiga ? 'shield-alert' : 'circle-check', 's40')}</div>
      <h2>${d.tipe === 'masuk' ? 'Absen Masuk' : 'Absen Pulang'} ${curiga ? 'Tercatat' : 'Berhasil'}</h2>
      <p class="muted">${pesan}</p>
      <div class="f-head" style="font-size:40px;font-weight:700;color:var(--ink);margin:6px 0">${Waktu.jam(d.waktu, true)} <small class="muted" style="font-size:16px">${Waktu.label()}</small></div>
      <div class="row wrap" style="justify-content:center">${chipStatus(d.status_jadwal)}${chipStatus(d.status)}</div>
      <dl class="kv mt-16"><dt>Lokasi</dt><dd>${d.lokasi || '-'}${d.jarak !== '' ? ' (' + d.jarak + ' m)' : ''}</dd><dt>Kemiripan wajah</dt><dd>${persen(d.similarity)}</dd><dt>Liveness</dt><dd>${persen(d.liveness)}</dd><dt>Tanggal shift</dt><dd>${Waktu.tgl(d.tanggal, 'pendek')}</dd></dl>
      ${d.catatan ? html`<p class="small mt-12" style="color:var(--orange-ink)">${d.catatan}</p>` : ''}
      <a class="btn primary lg block mt-16" href="#/beranda">${ic('house')}Kembali ke Beranda</a></div>`);
    if (navigator.vibrate) navigator.vibrate(curiga ? [60, 60, 60] : 80);
  },
  gagal: function (pesan, lapor, alasan, kode) {
    const self = this;
    Face.stop(self.stream); self.stream = null; self.aktif = false;
    if (lapor) {
      const gps = Geo.payload() || {};
      API.post('absen.gagal', Object.assign({ tipe: self.tipe, alasan: alasan || pesan, liveness: self.sesi ? self.sesi.skor() : 0, device: Perangkat.info(), catat: !!alasan }, gps), ['pegawai.beranda']).catch(function () { });
    }
    const geo = kode === 'GEO';
    setHTML(self.sec, html`<div class="card result">
      <div class="big-ic bad">${ic(geo ? 'map-pinned' : kode === 'LOCKED' ? 'lock' : 'scan-face', 's40')}</div>
      <h2>${geo ? 'Lokasi Ditolak' : kode === 'LOCKED' ? 'Absensi Terkunci' : 'Verifikasi Gagal'}</h2>
      <p class="muted">${pesan}</p>
      <div class="col mt-16">${kode !== 'LOCKED' ? html`<button class="btn primary lg block" data-coba>${ic('refresh-cw')}Coba Lagi</button>` : ''}<a class="btn ghost block" href="#/beranda">Kembali ke Beranda</a></div>
      <p class="xs muted mt-12">Tips: wajah menghadap kamera, cahaya dari depan, tanpa masker/kacamata gelap.</p></div>`);
    self.sec.onclick = function (e) { if (e.target.closest('[data-coba]')) { self.aktif = true; self.ev ? self.langkah2() : self.langkah1(); } };
    if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
  }
};

// ------------------------------------------------------------------ RIWAYAT
Pegawai.V.riwayat = {
  judul: 'Riwayat Kehadiran',
  tampil: function (sec, q) {
    const self = this;
    self.bulan = q.bulan || self.bulan || Waktu.hariIni().slice(0, 7);
    const c = API.peek('absen.riwayat', { bulan: self.bulan });
    if (c) self.render(sec, c); else setHTML(sec, UI.skeleton(5, 70));
    API.get('absen.riwayat', { bulan: self.bulan }, { simpan: true }).then(function (d) { self.render(sec, d); }).catch(function (e) { UI.toast(e.message, 'bad'); });
    sec.onclick = function (e) {
      const b = e.target.closest('[data-bln]'); if (!b) return;
      const p = self.bulan.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1 + Number(b.dataset.bln), 1));
      const nb = d.toISOString().slice(0, 7);
      if (nb > Waktu.hariIni().slice(0, 7)) return;
      Router.go('riwayat', { bulan: nb });
    };
  },
  render: function (sec, d) {
    const r = d.ringkas || {}, p = this.bulan.split('-').map(Number);
    setHTML(sec, html`<div class="card row between"><button class="btn-ico" data-bln="-1" aria-label="Bulan sebelumnya">${ic('chevron-left')}</button><h3>${Waktu.BULAN[p[1] - 1]} ${p[0]}</h3><button class="btn-ico" data-bln="1" aria-label="Bulan berikutnya" ${this.bulan >= Waktu.hariIni().slice(0, 7) ? 'disabled' : ''}>${ic('chevron-right')}</button></div>
      <div class="stat-mini mt-12">
        ${[['Hadir', r.hadir, 'user-check', 'ok'], ['Terlambat', r.terlambat, 'alarm-clock', 'warn'], ['Izin/Sakit/Cuti', r.izin, 'tree-palm', ''], ['Alpa', r.alpa, 'user-x', 'bad']].map(function (x) {
          return html`<div class="kpi ${x[3]}"><div class="t">${x[0]}<span class="ib">${ic(x[2], 's16')}</span></div><div class="v">${x[1] || 0}</div></div>`;
        })}
      </div>
      <div class="row wrap mt-12 small muted"><span class="chip info">${ic('timer', 's14')}Total terlambat ${Waktu.durasi(r.telatMenit || 0)}</span><span class="chip info">${ic('briefcase', 's14')}Lembur ${Waktu.durasi(r.lembur || 0)}</span></div>
      <div class="card mt-12" style="padding:10px">${(d.hari || []).length ? html`${d.hari.map(Pegawai.itemRiwayat)}` : UI.kosong('Belum ada data bulan ini.', 'calendar-days')}</div>`);
  }
};

// ------------------------------------------------------------------ JADWAL
Pegawai.V.jadwal = {
  judul: 'Jadwal & Lokasi',
  tampil: function (sec) {
    const self = this, d = API.peek('pegawai.beranda', {});
    if (!d) { setHTML(sec, UI.skeleton(3, 100)); API.get('pegawai.beranda', {}, { simpan: true }).then(function () { self.tampil(sec); }).catch(function (e) { UI.toast(e.message, 'bad'); }); return; }
    const sh = d.shift, b = App.S.boot, z = Waktu.label();
    const libur = (b.libur || []).filter(function (l) { return l.tanggal >= Waktu.hariIni(); }).slice(0, 6);
    setHTML(sec, html`<div class="card">
        <div class="card-h"><h3>${ic('calendar-clock')} Jadwal Kerja</h3>${sh ? html`<span class="chip info">${sh.jadwal.nama}</span>` : ''}</div>
        ${sh ? html`<div class="tiles"><div class="tile"><div class="lbl2">${ic('log-in', 's16')}Jam masuk</div><div class="big">${sh.jadwal.masuk} <small>${z}</small></div><span class="xs muted">Toleransi ${sh.jadwal.toleransi} menit</span></div>
          <div class="tile"><div class="lbl2">${ic('log-out', 's16')}Jam pulang</div><div class="big">${sh.jadwal.pulang} <small>${z}</small></div><span class="xs muted">${sh.malam ? 'Shift melewati tengah malam' : '&nbsp;'}</span></div></div>
          <div class="lbl mt-16">Hari kerja</div><div class="daychips mt-8">${[1, 2, 3, 4, 5, 6, 7].map(function (n) { return html`<label><input type="checkbox" disabled ${sh.jadwal.hari_kerja.indexOf(n) > -1 ? 'checked' : ''}><span>${NAMA_HARI_KERJA[n]}</span></label>`; })}</div>`
        : UI.kosong('Jadwal belum diatur. Hubungi admin.', 'calendar-x')}
      </div>
      <div class="card mt-12"><div class="card-h"><h3>${ic('map-pin')} Lokasi Absen Anda</h3><span class="chip">${(d.lokasi || []).length} lokasi</span></div>
        <div class="map" id="mapJ"></div>
        <div class="mt-12">${(d.lokasi || []).map(function (l) { return html`<div class="lok-card"><span class="ic-bulat">${ic('building')}</span><div class="grow"><b>${l.nama}</b><div class="small muted">Radius ${l.radius} m · akurasi maks ±${l.akurasi} m${l.alamat ? ' · ' + l.alamat : ''}</div></div></div>`; })}</div></div>
      <div class="card mt-12"><div class="card-h"><h3>${ic('sun')} Hari Libur Mendatang</h3></div>
        ${libur.length ? html`${libur.map(function (l) { return html`<div class="row between" style="padding:8px 0;border-bottom:1px dashed var(--line)"><span>${l.keterangan}</span><span class="chip">${Waktu.tgl(l.tanggal, 'tanpaTahun')}</span></div>`; })}` : html`<p class="muted small">Tidak ada hari libur terjadwal.</p>`}</div>`);
    Peta.lokasi($('#mapJ', sec), d.lokasi || [], Geo.terbaik());
  }
};

// ------------------------------------------------------------------ KOREKSI & IZIN
Pegawai.V.koreksi = {
  judul: 'Koreksi & Pengajuan',
  tampil: function (sec, q) {
    const self = this;
    self.tab = q.tab || self.tab || 'koreksi';
    self.render(sec);
    if (self.tab === 'riwayat' || self.tab === 'tim') self.muatList(sec);
    sec.onclick = function (e) { self.klik(e, sec); };
    sec.onsubmit = function (e) { e.preventDefault(); self.kirim(e.target, sec); };
  },
  render: function (sec) {
    const d = API.peek('pegawai.beranda', {}) || {}, hari = Waktu.hariIni(), t = this.tab;
    const tabs = [['koreksi', 'Koreksi Absen'], ['izin', 'Izin / Cuti'], ['riwayat', 'Riwayat']].concat(d.timMenunggu ? [['tim', 'Persetujuan Tim (' + d.timMenunggu + ')']] : []);
    setHTML(sec, html`<div class="tabs">${tabs.map(function (x) { return html`<button data-tab="${x[0]}" class="${t === x[0] ? 'on' : ''}">${x[1]}</button>`; })}</div>
      ${t === 'koreksi' ? html`<form class="card" id="fKor">
        <p class="small muted mb-12">Lupa absen atau terkendala teknis? Ajukan koreksi. Data asli tidak dihapus; persetujuan dicatat di log audit.</p>
        <div class="grid-2"><div class="field"><label>Tanggal</label><input class="input" type="date" name="tanggal" max="${hari}" min="${Waktu.tambahHari(hari, -30)}" value="${hari}" required></div>
          <div class="field"><label>Jam sebenarnya <small>${Waktu.label()}</small></label><input class="input" type="time" name="jam_diklaim" required></div></div>
        <div class="field"><label>Jenis koreksi</label><select class="input" name="jenis">${['Lupa Absen Masuk', 'Lupa Absen Pulang', 'Koreksi Jam Masuk', 'Koreksi Jam Pulang', 'Kendala Teknis'].map(function (j) { return html`<option>${j}</option>`; })}</select></div>
        <div class="field"><label>Alasan <small>min. 10 karakter</small></label><textarea class="input" name="alasan" maxlength="500" required placeholder="Contoh: GPS tidak terbaca di basement P2, sudah hadir pukul 07:54"></textarea></div>
        <div class="field"><label>Lampiran bukti <small>opsional · JPG/PNG/PDF</small></label><input class="input" type="file" name="lampiran" accept="image/*,application/pdf" style="padding-top:9px"></div>
        <button class="btn primary lg block" type="submit">${ic('send')}Kirim Pengajuan Koreksi</button></form>` : ''}
      ${t === 'izin' ? html`<form class="card" id="fIzin">
        <div class="field"><label>Jenis pengajuan</label><div class="seg" style="width:100%">${['Izin', 'Sakit', 'Cuti', 'Dinas Luar'].map(function (j, i) { return html`<label style="flex:1"><input type="radio" name="jenis" value="${j}" ${i ? '' : 'checked'} hidden><span class="btn sm block ${i ? 'ghost' : 'primary'}" data-jenis>${j}</span></label>`; })}</div></div>
        <div class="grid-2"><div class="field"><label>Mulai</label><input class="input" type="date" name="tgl_mulai" value="${hari}" min="${Waktu.tambahHari(hari, -30)}" required></div><div class="field"><label>Selesai</label><input class="input" type="date" name="tgl_selesai" value="${hari}" min="${Waktu.tambahHari(hari, -30)}" required></div></div>
        <div class="field"><label>Keterangan</label><textarea class="input" name="alasan" maxlength="500" required placeholder="Contoh: Demam, surat dokter terlampir"></textarea></div>
        <div class="field"><label>Lampiran <small>surat dokter/SPT · opsional</small></label><input class="input" type="file" name="lampiran" accept="image/*,application/pdf" style="padding-top:9px"></div>
        <p class="hint mb-12">Dinas Luar yang disetujui membuat absen di luar geofence tetap sah (lokasi tetap tercatat).</p>
        <button class="btn primary lg block" type="submit">${ic('send')}Kirim Pengajuan</button></form>` : ''}
      ${t === 'riwayat' || t === 'tim' ? html`<div id="listP">${UI.skeleton(3, 90)}</div>` : ''}`);
  },
  muatList: function (sec) {
    const self = this, c = API.peek('pengajuan.saya', {});
    const tulis = function (d) {
      const box = $('#listP', sec); if (!box) return;
      const list = self.tab === 'tim' ? d.tim : d.saya;
      setHTML(box, list.length ? html`${list.map(function (r) { return self.kartu(r, self.tab === 'tim'); })}` : UI.kosong(self.tab === 'tim' ? 'Tidak ada pengajuan tim yang menunggu.' : 'Belum ada pengajuan.', 'clipboard-list'));
    };
    if (c) tulis(c);
    API.get('pengajuan.saya', {}).then(tulis).catch(function (e) { UI.toast(e.message, 'bad'); });
  },
  kartu: function (r, tim) {
    const judul = r.kind === 'izin' ? r.jenis + ' · ' + Waktu.tgl(r.tgl_mulai, 'pendek') + (r.tgl_selesai !== r.tgl_mulai ? ' – ' + Waktu.tgl(r.tgl_selesai, 'pendek') : '') : r.jenis + ' · ' + Waktu.tgl(r.tanggal, 'pendek') + ' ' + r.jam_diklaim;
    return html`<div class="card mb-12"><div class="row between top"><div class="grow">${tim ? html`<b>${r.nama}</b><div class="xs muted">${r.jabatan}</div>` : ''}<div class="semi" style="color:var(--ink)">${judul}</div><div class="small muted mt-4">${r.alasan}</div>
      ${r.catatan_reviewer ? html`<div class="small mt-4" style="color:var(--primary)">Catatan: ${r.catatan_reviewer}</div>` : ''}</div>${chipStatus(r.status)}</div>
      <div class="row between mt-8"><span class="xs muted">Diajukan ${Waktu.waktuIso(r.diajukan_pada)}</span>
      ${tim ? html`<span class="row gap-6"><button class="btn xs danger" data-putus="Ditolak" data-id="${r.id}" data-kind="${r.kind}">${ic('x', 's14')}Tolak</button><button class="btn xs success" data-putus="Disetujui" data-id="${r.id}" data-kind="${r.kind}">${ic('check', 's14')}Setujui</button></span>`
        : r.status === 'Menunggu' ? html`<button class="btn xs ghost" data-batal="${r.id}" data-kind="${r.kind}">Batalkan</button>` : ''}</div></div>`;
  },
  klik: async function (e, sec) {
    const self = this, t = e.target;
    const tab = t.closest('[data-tab]'); if (tab) return Router.go('koreksi', { tab: tab.dataset.tab });
    const j = t.closest('[data-jenis]'); if (j) { $$('[data-jenis]', sec).forEach(function (x) { x.className = 'btn sm block ' + (x === j ? 'primary' : 'ghost'); }); j.previousElementSibling.checked = true; return; }
    const bt = t.closest('[data-batal]');
    if (bt && await UI.konfirmasi('Batalkan pengajuan?', 'Pengajuan yang dibatalkan tidak dapat dipulihkan.', 'Batalkan', 'danger solid')) {
      UI.hasil(await API.post('pengajuan.batal', { id: bt.dataset.batal, kind: bt.dataset.kind }, ['pengajuan.saya'])); self.muatList(sec);
    }
    const pt = t.closest('[data-putus]');
    if (pt) {
      let catatan = '';
      if (pt.dataset.putus === 'Ditolak') { catatan = window.prompt('Alasan penolakan:') || ''; if (!catatan) return; }
      await UI.tombol(pt, async function () { UI.hasil(await API.post('pengajuan.putus', { id: pt.dataset.id, kind: pt.dataset.kind, keputusan: pt.dataset.putus, catatan: catatan }, ['pengajuan', 'pegawai.beranda'])); });
      self.muatList(sec);
    }
  },
  kirim: async function (form, sec) {
    const btn = form.querySelector('[type=submit]'), d = UI.formData(form), self = this;
    await UI.tombol(btn, async function () {
      const f = form.querySelector('[type=file]').files[0];
      d.lampiran = f ? await siapkanLampiran(f) : '';
      const res = await API.post(form.id === 'fKor' ? 'koreksi.ajukan' : 'izin.ajukan', d, ['pengajuan.saya', 'pegawai.beranda']);
      if (UI.hasil(res)) { form.reset(); Router.go('koreksi', { tab: 'riwayat' }); }
    });
  }
};

// ------------------------------------------------------------------ PROFIL
Pegawai.V.profil = {
  judul: 'Profil',
  tampil: function (sec) {
    const me = App.S.me, b = App.S.boot, d = API.peek('pegawai.beranda', {}) || {}, f = d.face || { status: me.face_status };
    const unit = (b.unit || []).filter(function (u) { return u.unit_id === me.unit_id; })[0];
    setHTML(sec, html`<div class="card center" style="padding:22px 16px">
        <div style="display:grid;place-items:center">${avatar(me.nama, me.foto_profil, 'lg')}</div>
        <h2 class="mt-12">${me.nama}</h2><div class="muted">${me.jabatan || '-'}${me.divisi ? ' • ' + me.divisi : ''}</div>
        <div class="row wrap mt-12" style="justify-content:center"><span class="chip info">${ic('id-card', 's14')}${me.nip ? 'NIP ' + me.nip : me.employee_id}</span><span class="chip">${ic('building', 's14')}${unit ? unit.nama_unit : '-'}</span><span class="chip outline">${b.labelRole[me.role] || me.role}</span></div></div>
      <div class="card mt-12" style="padding:6px 10px">
        ${[['wajah', 'scan-face', 'Registrasi Wajah', chipStatus(f.status)], ['telepon', 'phone', 'Nomor Telepon', html`<span class="small muted">${App.S.telepon || 'Ubah'}</span>`], ['sandi', 'key-round', 'Ganti Kata Sandi', ''],
          ['perangkat', 'smartphone', 'Perangkat Ini', html`<span class="small muted">${Perangkat.label()}</span>`]].concat(me.role !== 'pegawai' ? [['admin', 'layout-dashboard', 'Kembali ke Mode Admin', '']] : [])
          .concat([['semua', 'shield', 'Keluar dari Semua Perangkat', ''], ['keluar', 'log-out', 'Keluar', '']]).map(function (x) {
            return html`<button class="list-item" data-p="${x[0]}" style="width:100%;border:0;background:none;cursor:pointer;text-align:left;${x[0] === 'keluar' ? 'color:var(--red-ink)' : ''}"><span class="ic-bulat ${x[0] === 'keluar' ? 'bad' : ''}">${ic(x[1])}</span><span class="grow semi">${x[2]}</span>${x[3]}${ic('chevron-right', 's16')}</button>`;
          })}</div>
      <p class="center xs muted mt-16">${b.konfig.NAMA_INSTANSI} · Versi ${b.versi} · ID perangkat ${Perangkat.id().slice(0, 8)}</p>`);
    sec.onclick = async function (e) {
      const p = e.target.closest('[data-p]'); if (!p) return;
      const a = p.dataset.p;
      if (a === 'wajah') return Router.go('wajah');
      if (a === 'sandi') return App.gantiSandi(false);
      if (a === 'admin') return App.setMode('admin');
      if (a === 'perangkat') return UI.modal({ title: 'Perangkat ini', size: 'sm', body: html`<dl class="kv"><dt>Perangkat</dt><dd>${Perangkat.label()}</dd><dt>ID</dt><dd class="code">${Perangkat.id()}</dd></dl><p class="small muted mt-12">Absen dari perangkat lain akan ditandai untuk ditinjau. Minta admin mereset perangkat bila Anda berganti HP.</p>` });
      if (a === 'telepon') {
        return UI.modal({ title: 'Nomor telepon', size: 'sm', body: html`<div class="field"><label>Nomor HP/WhatsApp</label><input class="input" name="telepon" inputmode="tel" value="${App.S.telepon || ''}" placeholder="08xxxxxxxxxx"></div>`,
          actions: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', run: async function (m) { const r = await API.post('profil.simpan', { telepon: $('[name=telepon]', m).value }); if (!UI.hasil(r)) return false; App.S.telepon = r.data.telepon; } }] });
      }
      if (a === 'semua' && await UI.konfirmasi('Keluar dari semua perangkat?', 'Semua sesi aktif (termasuk perangkat ini) akan berakhir.', 'Keluarkan', 'danger solid')) { await API.post('auth.keluarSemua', {}); App.keluar('Semua perangkat telah dikeluarkan.'); }
      if (a === 'keluar' && await UI.konfirmasi('Keluar dari aplikasi?', 'Anda perlu masuk lagi untuk absen.', 'Keluar', 'danger solid')) App.keluar();
    };
  }
};

// ------------------------------------------------------------------ REGISTRASI WAJAH
const POSE = [
  { k: 'depan', label: 'Depan', teks: 'Hadap lurus ke depan dengan ekspresi netral', cek: function (g) { return Math.abs(g.yaw) < 0.1; } },
  { k: 'senyum', label: 'Senyum', teks: 'Tetap hadap depan, lalu tersenyum lebar', cek: function (g, s) { return Math.abs(g.yaw) < 0.12 && g.mulut > s.baseMulut * 1.1; } },
  { k: 'kanan', label: 'Kanan', teks: 'Toleh sedikit ke KANAN', cek: function (g) { return g.yaw < -0.16 && g.yaw > -0.5; } },
  { k: 'kiri', label: 'Kiri', teks: 'Toleh sedikit ke KIRI', cek: function (g) { return g.yaw > 0.16 && g.yaw < 0.5; } },
  { k: 'kedip', label: 'Kedip', teks: 'Kedipkan mata sekali, lalu hadap depan', cek: function (g, s) { return s.kedip >= 1 && Math.abs(g.yaw) < 0.1; } }
];
Pegawai.V.wajah = {
  judul: 'Registrasi Wajah', sub: true,
  tampil: function (sec) {
    this.bersih(); this.sec = sec;
    const self = this, d = API.peek('pegawai.beranda', {}) || {}, f = d.face || { status: App.S.me.face_status };
    if (f.status === 'Verified') return setHTML(sec, html`<div class="card result"><div class="big-ic ok">${ic('shield-check', 's40')}</div><h2>Wajah Terverifikasi</h2><p class="muted">Template biometrik Anda aktif sejak ${Waktu.tgl(f.tgl, 'pendek')}. Untuk merekam ulang, minta Admin mengubah status menjadi "Perlu Rekam Ulang".</p><a class="btn primary block mt-16" href="#/beranda">Ke Beranda</a></div>`);
    if (f.status === 'Pending Verification' && !this.paksa) {
      setHTML(sec, html`<div class="card result"><div class="big-ic warn">${ic('hourglass', 's40')}</div><h2>Menunggu Validasi Admin</h2><p class="muted">Rekaman wajah Anda (${f.sampel || 5} sampel) sedang ditinjau.${f.catatan ? ' Catatan sistem: ' + f.catatan : ''}</p>
        <button class="btn ghost block mt-16" data-ulang>${ic('rotate-ccw')}Rekam ulang</button><a class="btn primary block mt-8" href="#/beranda">Ke Beranda</a></div>`);
      sec.onclick = function (e) { if (e.target.closest('[data-ulang]')) { self.paksa = true; self.tampil(sec); } };
      return;
    }
    this.persetujuan(f);
  },
  keluar: function () { this.bersih(); this.paksa = false; },
  bersih: function () { this.aktif = false; Face.stop(this.stream); this.stream = null; clearTimeout(this._t); },
  stepper: function (n) {
    return html`<div class="card" style="padding:12px 8px"><div class="stepper">${['Persetujuan', (App.S.boot.konfig.ENROLL_SAMPEL || 5) + ' Sampel', 'Verifikasi'].map(function (t, i) {
      return html`<div class="st ${i < n ? 'done' : i === n ? 'now' : ''}"><i>${i < n ? ic('check', 's16') : i === 2 ? ic('refresh-cw', 's16') : i + 1}</i>${t}</div>`; })}</div></div>`;
  },
  persetujuan: function (f) {
    const self = this, sec = this.sec;
    Face.muat().catch(function () { });
    setHTML(sec, html`<div class="row between mb-12"><h2>Perekaman Wajah</h2><span class="chip info">${ic('shield-check', 's14')}ID: ${App.S.me.employee_id}</span></div>
      <p class="muted" style="margin-top:-6px">Satu langkah lagi untuk presensi instan tanpa sentuhan.</p>
      ${this.stepper(0)}
      ${f.status === 'Rejected' || f.status === 'Re-enrollment Required' ? html`<div class="card tint mt-12 row top"><span class="ic-bulat warn">${ic('info')}</span><div><b>${LABEL_FACE[f.status]}</b><div class="small muted">${f.catatan || 'Silakan rekam ulang.'}</div></div></div>` : ''}
      <div class="card mt-12"><h3 class="mb-8">Persetujuan Pengolahan Data Biometrik</h3>
        <ol class="small" style="padding-left:18px;color:var(--muted-2);margin:0 0 12px">
          <li>Sistem mengambil ${App.S.boot.konfig.ENROLL_SAMPEL || 5} sampel wajah Anda untuk dijadikan <b>vektor angka (template)</b> yang dipakai mencocokkan identitas saat absen.</li>
          <li>Template disimpan <b>terenkripsi</b> dengan kunci server instansi dan tidak pernah dikirim kembali ke perangkat.</li>
          <li>Satu foto wajah disimpan privat di Google Drive instansi untuk ditinjau Admin; foto bukti absensi juga disimpan privat.</li>
          <li>Data hanya dipakai untuk presensi, diakses terbatas oleh Admin berwenang, dan dikelola sesuai UU No. 27/2022 tentang Pelindungan Data Pribadi.</li>
        </ol>
        <label class="check"><input type="checkbox" id="setuju"> Saya memahami dan menyetujui pengolahan data biometrik saya.</label>
        <button class="btn primary lg block mt-16" id="lanjut" disabled>${ic('arrow-right')}Lanjut Rekam Wajah</button></div>`);
    $('#setuju', sec).onchange = function (e) { $('#lanjut', sec).disabled = !e.target.checked; };
    $('#lanjut', sec).onclick = function () { self.rekam(); };
  },
  rekam: async function () {
    const self = this, sec = this.sec, total = Math.max(3, Math.min(POSE.length, Number(App.S.boot.konfig.ENROLL_SAMPEL) || 5));
    const pose = POSE.slice(0, total);
    self.aktif = true; self.hasil = [];
    setHTML(sec, html`${this.stepper(1)}
      <div class="row between mt-16"><h3>Sampel Biometrik</h3><span class="chip ok" id="nSampel">0 dari ${total} Siap</span></div>
      <div class="samples mt-8" id="slots">${pose.map(function (p, i) { return html`<div class="sample ${i ? '' : 'now'}" data-s="${i}"><div class="ph">${ic('scan-face', 's24')}</div><b>${p.label}</b><small></small></div>`; })}</div>
      <div class="cam-wrap mt-8" style="aspect-ratio:4/5">${Face.simulasi ? html`<div class="sim">${ic('scan-face', 's40')}</div>` : html`<video id="vid" playsinline muted></video>`}
        <span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span><div class="scanline"></div>
        <div class="cam-top"><span class="cam-pill" id="pAuto"><span class="pulse-dot"></span>MENYIAPKAN KAMERA…</span></div>
        <div class="cam-bot center"><b id="pTeks">Memuat model wajah…</b><div class="xs" style="opacity:.8">Posisikan mata sejajar pada garis panduan</div></div></div>
      <div class="card mt-12 qual-list"><div class="eyebrow mb-8">Parameter kualitas kamera</div>
        <div class="qi"><span class="ic-bulat ok" style="width:32px;height:32px">${ic('sun', 's16')}</span><span class="grow">Pencahayaan memadai</span><span class="chip" id="qT">-</span></div>
        <div class="qi"><span class="ic-bulat ok" style="width:32px;height:32px">${ic('smile', 's16')}</span><span class="grow">Wajah jelas (tanpa masker &amp; kacamata gelap)</span><span class="chip" id="qM">-</span></div>
        <div class="qi"><span class="ic-bulat ok" style="width:32px;height:32px">${ic('scan-line', 's16')}</span><span class="grow">Posisi wajah di tengah frame</span><span class="chip" id="qP">-</span></div></div>
      <div class="privacy mt-12">${ic('lock')}<div><b style="color:var(--ink)">Privasi Terjamin UU PDP</b><br>Template wajah disimpan sebagai vektor angka terenkripsi di server instansi, bukan untuk keperluan lain selain presensi.</div></div>
      <button class="btn primary lg block mt-16" id="simpan" disabled>${ic('fingerprint')}Simpan Template Wajah</button>
      <button class="btn soft lg block mt-8" id="ulang">${ic('rotate-ccw')}Ulangi Pengambilan Foto</button>`);
    $('#ulang', sec).onclick = function () { self.bersih(); self.rekam(); };
    $('#simpan', sec).onclick = function () { self.simpan(); };
    try { await Face.muat(); if (!self.aktif) return; self.video = $('#vid', sec); self.stream = await Face.kamera(self.video); }
    catch (e) { return setHTML($('.cam-bot', sec), html`<b style="color:#ffb4ab">${e.message}</b>`); }
    const st = { ears: [], base: null, baseMulut: null, kedip: 0, tutup: false, multi: 0, live: new SesiLiveness(1), tahan: 0 };
    let idx = 0;
    const loop = async function () {
      if (!self.aktif || idx >= total) return;
      const t0 = performance.now();
      let r; try { r = Face.simulasi ? self.simFrame(pose[idx].k) : await Face.deteksi(self.video); } catch (e) { r = { n: 0 }; }
      if (!self.aktif) return;
      const pos = Face.posisi(r);
      if (r.n > 1) st.multi = Math.max(st.multi, r.n);
      self.uiQual(r, pos);
      if (pos.ok) {
        st.live.frame(r);
        const g = r.geo;
        st.ears.push(g.ear); if (st.ears.length > 30) st.ears.shift();
        if (!st.base && st.ears.length > 6) { st.base = st.ears.slice().sort()[Math.floor(st.ears.length * 0.7)]; st.baseMulut = g.mulut; }
        if (st.base) {
          if (!st.tutup && g.ear < st.base * 0.72) st.tutup = true; else if (st.tutup && g.ear > st.base * 0.85) { st.tutup = false; if (pose[idx].k === 'kedip') st.kedip++; }
          if (pose[idx].k === 'depan' && Math.abs(g.yaw) < 0.08) st.baseMulut = st.baseMulut * 0.8 + g.mulut * 0.2;
        }
        const cocok = st.base && pose[idx].cek(g, st) && r.q.skor >= (App.S.boot.konfig.QUALITY_MIN || 60);
        st.tahan = cocok ? st.tahan + 1 : 0;
        setHTML($('#pTeks', sec), html`${pose[idx].teks}`);
        setHTML($('#pAuto', sec), html`<span class="pulse-dot"></span>PENGAMBILAN KE-${idx + 1} OTOMATIS`);
        if (st.tahan >= 4) {
          st.tahan = 0;
          const dsk = Face.simulasi ? { d: FaceSim.vektor(App.S.me.employee_id, 0.03), skor: 0.96 } : await Face.descriptor(self.video);
          if (dsk && self.aktif) {
            const thumb = Face.simulasi ? Pegawai.V.absen.fotoSim() : Face.foto(self.video, 120, 0.7);
            self.hasil.push({ d: dsk.d, q: r.q.skor, pose: pose[idx].k, thumb: thumb, foto: idx === 0 ? (Face.simulasi ? thumb : Face.foto(self.video, 320, 0.7)) : '' });
            self.uiSlot(idx, thumb, r.q.skor);
            idx++;
            if (idx < total) $('[data-s="' + idx + '"]', sec).classList.add('now');
            $('#nSampel', sec).textContent = idx + ' dari ' + total + ' Siap';
          }
        }
      } else { setHTML($('#pTeks', sec), html`${pos.pesan}`); st.tahan = 0; }
      if (idx >= total) {
        Face.stop(self.stream); self.stream = null;
        self.liveness = Math.max(st.live.skor(), st.kedip ? 80 : 50) + (st.kedip ? 10 : 0);
        self.multi = st.multi;
        setHTML($('#pTeks', sec), html`Semua sampel terkumpul. Tekan <b>Simpan Template Wajah</b>.`);
        setHTML($('#pAuto', sec), html`${ic('circle-check', 's14')}SELESAI`);
        $('#simpan', sec).disabled = false;
        return;
      }
      self._t = setTimeout(loop, Math.max(0, 100 - (performance.now() - t0)));
    };
    loop();
  },
  simFrame: function (k) {
    const t = Date.now() / 1000, g = { ear: 0.3, yaw: 0, mulut: 0.8, mata: 120 };
    if (k === 'senyum') g.mulut = 0.95; if (k === 'kanan') g.yaw = -0.25; if (k === 'kiri') g.yaw = 0.25;
    if (k === 'kedip' && Math.floor(t * 3) % 3 === 0) g.ear = 0.12;
    return { n: 1, skor: 0.96, geo: g, q: { skor: 93, sTerang: 1, terang: 140 }, cx: 0.5, cy: 0.45, ukuran: 0.4 };
  },
  uiQual: function (r, pos) {
    const sec = this.sec, set = function (id, ok, t) { const el = $(id, sec); if (!el) return; el.className = 'chip ' + (ok ? 'ok' : 'warn'); setHTML(el, html`${ic(ok ? 'circle-check' : 'circle-alert', 's14')}${t}`); };
    if (!r.n) { set('#qP', false, 'Tidak ada wajah'); return; }
    set('#qT', r.q.sTerang >= 0.6, r.q.sTerang >= 0.9 ? 'Optimal' : r.q.sTerang >= 0.6 ? 'Cukup' : 'Kurang');
    set('#qM', r.skor >= 0.7, r.skor >= 0.7 ? 'Sesuai' : 'Kurang jelas');
    set('#qP', pos.ok, pos.ok ? 'Tepat' : 'Atur posisi');
  },
  uiSlot: function (i, thumb, q) {
    const el = $('[data-s="' + i + '"]', this.sec); if (!el) return;
    el.className = 'sample done';
    setHTML(el.querySelector('.ph'), html`<img src="${thumb}" alt="" style="${Face.simulasi ? 'transform:none' : ''}"><span class="ok">${ic('check', 's14')}</span>`);
    el.querySelector('small').textContent = q + '% OK';
  },
  simpan: async function () {
    const self = this, sec = this.sec, btn = $('#simpan', sec);
    await UI.tombol(btn, async function () {
      const res = await API.post('wajah.enroll', { consent: true, samples: self.hasil.map(function (h) { return { d: h.d, q: h.q, pose: h.pose }; }), liveness: Math.min(100, self.liveness || 85), faceCountMaks: self.multi || 1, foto: (self.hasil[0] || {}).foto, device: Perangkat.info() }, ['pegawai.beranda']);
      if (!res.success) return UI.toast(res.message, 'bad');
      App.S.me.face_status = res.data.status;
      self.paksa = false;
      const ok = res.data.status === 'Verified';
      setHTML(sec, html`${self.stepper(ok ? 3 : 2)}<div class="card result mt-12"><div class="big-ic ${ok ? 'ok' : 'warn'}">${ic(ok ? 'shield-check' : 'hourglass', 's40')}</div><h2>${ok ? 'Wajah Terverifikasi!' : 'Tersimpan — Menunggu Validasi'}</h2><p class="muted">${res.message}</p>
        ${res.data.catatan && res.data.catatan.length ? html`<p class="small" style="color:var(--orange-ink)">${res.data.catatan.join(' · ')}</p>` : ''}<a class="btn primary lg block mt-16" href="#/beranda">${ic('house')}Ke Beranda</a></div>`);
    });
  }
};

// ------------------------------------------------------------------ PETA (Leaflet, dimuat malas)
const Peta = {
  lokasi: function (el, lokasi, pos, opt) {
    if (!el) return;
    if (!lokasi.length && !pos) { setHTML(el, html`<div class="empty">${ic('map')}<div>Belum ada lokasi.</div></div>`); return; }
    Lib.leaflet().then(function (L) {
      if (el._peta) { el._peta.remove(); }
      const m = L.map(el, { zoomControl: true, attributionControl: true, scrollWheelZoom: !(opt && opt.diam) });
      el._peta = m;
      const awal = lokasi[0] || pos;
      m.setView([awal.lat, awal.lng], 16);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      const grup = [];
      lokasi.forEach(function (l) {
        const c = L.circle([l.lat, l.lng], { radius: l.radius, color: '#1672df', weight: 2, fillOpacity: 0.12 }).addTo(m).bindTooltip(l.nama + (l.n != null ? ' (' + l.n + ' presensi)' : '') + ' · ' + l.radius + ' m');
        L.circleMarker([l.lat, l.lng], { radius: 6, color: '#fff', weight: 2, fillColor: '#005ab6', fillOpacity: 1 }).addTo(m);
        grup.push(c);
      });
      (opt && opt.titik || []).forEach(function (t) { L.circleMarker([t.la, t.ln], { radius: 4, weight: 1, color: '#fff', fillColor: t.st === 'Valid' ? '#2ecc71' : t.st === 'Ditolak' ? '#ff5c5c' : '#ff9f43', fillOpacity: 0.9 }).addTo(m).bindTooltip(t.nama || ''); });
      if (pos) { const p = L.circleMarker([pos.lat, pos.lng], { radius: 7, color: '#fff', weight: 3, fillColor: '#ff9f43', fillOpacity: 1 }).addTo(m).bindTooltip('Posisi Anda'); grup.push(p); }
      try { if (grup.length) m.fitBounds(L.featureGroup(grup).getBounds().pad(0.3), { maxZoom: 17 }); } catch (e) { /* tetap di tampilan awal */ }
      if (opt && opt.onKlik) m.on('click', function (e) { opt.onKlik(e.latlng, m); });
      setTimeout(function () { m.invalidateSize(); }, 200);
    }).catch(function (e) { setHTML(el, UI.kosong('Peta gagal dimuat: ' + e.message, 'map')); });
  }
};
