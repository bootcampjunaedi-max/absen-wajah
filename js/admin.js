/* admin.js — Portal Admin & Eksekutif: Dashboard real-time, Data Pegawai & Biometrik, Log Absensi & Liveness,
   Koreksi & Pengajuan, Lokasi/Jadwal/Libur, Laporan & Ekspor, Pengaturan Sistem. Tombol & menu mengikuti peran,
   tetapi semua izin tetap diperiksa di server. */
'use strict';
const Admin = { f: { unit: '', tanggal: '' }, charts: {} };
const R_ADMIN = ['superadmin', 'hr', 'admin_unit'], R_PUSAT = ['superadmin', 'hr'], R_LIHAT = ['superadmin', 'hr', 'admin_unit', 'pimpinan'];
function punya(roles) { return roles.indexOf(App.S.me.role) > -1; }
function namaUnit(id) { const u = (App.S.boot.unit || []).filter(function (x) { return x.unit_id === id; })[0]; return u ? u.nama_unit : (id || '-'); }
function namaJadwal(id) { const j = (App.S.boot.jadwal || []).filter(function (x) { return x.jadwal_id === id; })[0]; return j || null; }
function namaLokasi(id) { const l = (App.S.boot.lokasi || []).filter(function (x) { return x.lokasi_id === id; })[0]; return l ? l.nama : id; }
function kpi(o) {
  return html`<div class="kpi ${o.cls || ''} ${o.go ? 'click' : ''}" ${o.go ? raw('data-go="' + esc(o.go) + '"') : ''}><div class="t"><span>${o.t}</span><span class="ib">${ic(o.ic, 's16')}</span></div>
    <div class="v">${o.v}${o.s != null ? html`<small>${o.s}</small>` : ''}</div><div class="d">${o.d || ''}</div></div>`;
}
function skorCls(v, batas) { return v === '' || v == null ? '' : v >= batas ? 'ok' : v >= batas - 20 ? 'warn' : 'bad'; }
function opsiUnit(pilih, semua) { return html`${semua ? html`<option value="">${semua}</option>` : ''}${(App.S.boot.unit || []).map(function (u) { return html`<option value="${u.unit_id}" ${u.unit_id === pilih ? 'selected' : ''}>${u.nama_unit}</option>`; })}`; }

// ------------------------------------------------------------------ SHELL
Admin.NAV = [
  { k: 'dashboard', t: 'Ringkasan & Dashboard', ic: 'layout-grid', r: R_LIHAT },
  { k: 'pegawai', t: 'Data Pegawai & Unit', ic: 'id-card', r: R_ADMIN },
  { k: 'log', t: 'Log Absensi & Liveness', ic: 'scan-face', r: R_LIHAT },
  { k: 'pengajuan', t: 'Koreksi & Pengajuan', ic: 'calendar-clock', r: R_ADMIN, badge: 'nPengajuan' },
  { k: 'lokasi', t: 'Lokasi & Geofence', ic: 'map-pin', r: R_ADMIN },
  { k: 'laporan', t: 'Laporan & Ekspor', ic: 'file-text', r: R_LIHAT },
  { k: 'pengaturan', t: 'Pengaturan Sistem', ic: 'settings', r: R_PUSAT }
];
Admin.shell = function () {
  const me = App.S.me, b = App.S.boot;
  Admin.f.unit = me.role === 'admin_unit' ? me.unit_id : (Store.get('f.unit', '') || '');
  Admin.f.tanggal = Waktu.hariIni();
  const nav = Admin.NAV.filter(function (n) { return punya(n.r); });
  setHTML($('#app'), html`<div class="a-shell">
    <aside class="side" id="side">
      <div class="brand"><span class="lg">${ic('fingerprint', 's24')}</span><div><b>Sistem Absensi</b><span>Portal Admin &amp; Eksekutif</span></div></div>
      <div class="eyebrow">Menu Navigasi</div>
      <nav class="nav">${nav.map(function (n) { return html`<a href="#/${n.k}" data-nav="${n.k}">${ic(n.ic)}<span>${n.t}</span>${n.badge ? html`<span class="badge hide" id="${n.badge}"></span>` : ''}</a>`; })}</nav>
      <div class="side-user">${avatar(me.nama, me.foto_profil, 'sm')}<div class="grow"><div class="nm ellipsis">${me.nama}</div><div class="rl">${b.labelRole[me.role]}${me.role === 'admin_unit' ? ' · ' + namaUnit(me.unit_id) : ''}</div></div><button class="btn-ico" id="btnKeluar" aria-label="Keluar">${ic('log-out')}</button></div>
    </aside>
    <div class="a-main">
      <header class="a-top">
        <button class="btn-ico hamb" id="hamb" aria-label="Menu">${ic('menu', 's24')}</button>
        <div class="sync" id="sync"><span class="pulse-dot"></span><span>Server GAS Sync:</span><b id="syncT">Menghubungkan…</b></div>
        ${me.role !== 'admin_unit' ? html`<label class="pick hide-m">${ic('building', 's16')}<select id="fUnit" aria-label="Unit kerja">${opsiUnit(Admin.f.unit, 'Semua Unit Kerja')}</select></label>` : html`<span class="pick hide-m">${ic('building', 's16')}${namaUnit(me.unit_id)}</span>`}
        <label class="pick">${ic('calendar-days', 's16')}<input type="date" id="fTgl" value="${Admin.f.tanggal}" max="${Waktu.hariIni()}" aria-label="Tanggal"></label>
        <span class="grow"></span>
        <button class="btn-ico" id="bell" aria-label="Notifikasi">${ic('bell')}<span class="badge dot-abs hide" id="bellN"></span></button>
        ${b.bolehAbsen ? html`<button class="btn sm soft" id="modePeg" title="Mode Pegawai (absen)">${ic('smartphone', 's16')}<span class="hide-m lbl-l">Mode Pegawai</span></button>` : ''}
        <a class="btn sm ghost hide-m" href="#/laporan" title="Ekspor Laporan">${ic('download', 's16')}<span class="lbl-l">Ekspor Laporan</span></a>
        ${punya(R_ADMIN) ? html`<button class="btn sm primary" id="tambahPeg">${ic('user-plus', 's16')}<span class="hide-m">Tambah Pegawai</span></button>` : ''}
      </header>
      <main class="a-content" id="view"></main>
    </div></div>`);
  Router.views = {};
  nav.forEach(function (n) { Router.def(n.k, Admin.V[n.k]); });
  App.navSaatIni = function () { return nav.map(function (n) { return n.k; }); };
  const side = $('#side');
  $('#hamb').onclick = function () { side.classList.add('open'); const s = document.createElement('div'); s.className = 'scrim'; s.onclick = function () { side.classList.remove('open'); s.remove(); }; document.body.appendChild(s); };
  side.addEventListener('click', function (e) { if (e.target.closest('a')) { side.classList.remove('open'); $$('.scrim').forEach(function (s) { s.remove(); }); } });
  $('#btnKeluar').onclick = async function () { if (await UI.konfirmasi('Keluar?', 'Sesi admin akan diakhiri di perangkat ini.', 'Keluar', 'danger solid')) App.keluar(); };
  const fu = $('#fUnit'); if (fu) fu.onchange = function () { Admin.f.unit = fu.value; Store.set('f.unit', fu.value); App.emit('filter'); };
  $('#fTgl').onchange = function (e) { Admin.f.tanggal = e.target.value || Waktu.hariIni(); App.emit('filter'); };
  $('#bell').onclick = Admin.notifikasi;
  if ($('#modePeg')) $('#modePeg').onclick = function () { App.setMode('pegawai'); };
  if ($('#tambahPeg')) $('#tambahPeg').onclick = function () { Admin.formPegawai(null); };
  if (!Admin._ev) {
    Admin._ev = true;
    App.on('route', function (r) { if (App.S.mode !== 'admin') return; $$('.nav a').forEach(function (a) { a.classList.toggle('on', a.dataset.nav === r.nama); }); });
    App.on('sync', Admin.tulisSync);
    App.on('filter', function () { if (App.S.mode === 'admin' && Router.cur && Router.views[Router.cur] && Router.views[Router.cur].filter) Router.views[Router.cur].filter(); });
  }
  Admin.tulisSync(API.sync);
  Admin.muatBadge();
};
Admin.tulisSync = function (s) {
  const el = $('#sync'); if (!el) return;
  const st = !s.t ? ['warn', 'Menghubungkan…'] : !s.ok ? ['bad', 'Gangguan'] : s.ms > 6000 ? ['warn', 'Lambat'] : ['', 'Normal'];
  setHTML(el, html`<span class="pulse-dot ${st[0]}"></span><span class="hide-m hide-l">Server GAS Sync:</span><b>${st[1]}${s.t ? ' • ' + Waktu.jam(Waktu.now()) + ' ' + Waktu.label() : ''}</b>`);
  el.title = s.t ? 'Latensi ' + s.ms + ' ms' + (s.srv ? ' (server ' + s.srv + ' ms)' : '') : '';
};
Admin.muatBadge = function () {
  if (!punya(R_ADMIN)) return;
  API.get('pengajuan.list', { status: 'Menunggu' }).then(function (d) { Admin._nPeng = d.stat.menunggu; Admin.badge(); }).catch(function () { });
};
Admin.badge = function () {
  const n = Admin._nPeng || 0, el = $('#nPengajuan');
  if (el) { el.textContent = n; el.classList.toggle('hide', !n); }
  const tot = n + (Admin._nCuriga || 0) + (Admin._nWajah || 0), b = $('#bellN');
  if (b) { b.textContent = tot > 99 ? '99+' : tot; b.classList.toggle('hide', !tot); }
};
Admin.notifikasi = function () {
  const it = [];
  if (Admin._nCuriga) it.push(['shield-alert', Admin._nCuriga + ' absensi mencurigakan menunggu tinjauan', 'log', { st: 'Mencurigakan' }]);
  if (Admin._nPeng) it.push(['calendar-clock', Admin._nPeng + ' pengajuan koreksi/izin menunggu', 'pengajuan', null]);
  if (Admin._nWajah) it.push(['scan-face', Admin._nWajah + ' registrasi wajah menunggu validasi', 'pegawai', { face: 'Pending Verification' }]);
  UI.modal({ title: 'Notifikasi', size: 'sm', body: it.length ? html`${it.map(function (x, i) { return html`<button class="list-item" data-i="n${i}" style="width:100%;border:0;cursor:pointer;text-align:left"><span class="ic-bulat warn">${ic(x[0])}</span><span class="grow semi">${x[1]}</span>${ic('chevron-right', 's16')}</button>`; })}` : UI.kosong('Semua beres — tidak ada yang perlu ditinjau.', 'party-popper'),
    onOpen: function (m, tutup) { m.addEventListener('click', function (e) { const b = e.target.closest('[data-i^="n"]'); if (!b) return; const x = it[Number(b.dataset.i.slice(1))]; tutup(); Router.go(x[2], x[3]); }); } });
};
Admin.V = {};

// ------------------------------------------------------------------ DASHBOARD
Admin.V.dashboard = {
  tampil: function (sec, q, baru) {
    const self = this; self.sec = sec;
    const key = self.key();
    const c = API.peek('dashboard.get', key);
    if (baru || !c) setHTML(sec, html`<div class="skel" style="height:130px;border-radius:22px"></div><div class="kpis">${UI.skeleton(6, 110)}</div>`);
    if (c) self.render(c);
    self.muat();
    clearInterval(self._poll);
    const det = Math.max(15, Number(App.S.boot.konfig.POLLING_DETIK) || 30) * 1000;
    self._poll = setInterval(function () { if (document.visibilityState === 'visible' && Router.cur === 'dashboard') self.muat(true); }, det);
    sec.onclick = function (e) {
      const g = e.target.closest('[data-go]');
      if (g && g.dataset.go === 'belum') return UI.modal({ title: 'Belum hadir / alpa', icon: 'user-x', iconCls: 'bad', body: self.data.belum.length ? html`${self.data.belum.map(function (b) { return html`<div class="list-item"><span class="avatar sm">${inisial(b.nama)}</span><div class="grow"><div class="t">${b.nama}</div><div class="s">${b.unit}</div></div>${chipStatus(b.status)}</div>`; })}` : UI.kosong('Semua pegawai wajib hadir sudah tercatat.', 'party-popper') });
      if (g) { const p = g.dataset.go.split('?'); return Router.go(p[0], p[1] ? Object.fromEntries(new URLSearchParams(p[1])) : null); }
      if (e.target.closest('[data-sync]')) { API.buang(['dashboard']); self.muat(); UI.toast('Menyinkronkan data…', 'info', 1500); }
      if (e.target.closest('[data-semua-unit]')) { self.semuaUnit = !self.semuaUnit; self.render(self.data); }
      const rv = e.target.closest('[data-review]'); if (rv) Admin.detailAbsen(self.data.aktivitas.concat(self.data.curigaList).filter(function (x) { return x.id === rv.dataset.review; })[0], function () { self.muat(); });
    };
  },
  keluar: function () { clearInterval(this._poll); },
  filter: function () { this.tampil(this.sec, {}, false); },
  key: function () { return { tanggal: Admin.f.tanggal, unit_id: Admin.f.unit }; },
  muat: function (diam) {
    const self = this, key = self.key(), lama = API.peek('dashboard.get', key);
    const data = Object.assign({}, key, lama && diam ? { v: lama.v } : {});
    API.req('dashboard.get', data).then(function (res) {
      if (!res.success) { if (!diam) UI.toast(res.message, 'bad'); return; }
      if (res.data.same) return;
      API._mem[API._kunci('dashboard.get', key)] = { t: Date.now(), d: res.data };
      if (Router.cur === 'dashboard' && JSON.stringify(key) === JSON.stringify(self.key())) self.render(res.data);
    }).catch(function (e) { if (!diam) UI.toast(e.message, 'bad'); });
  },
  render: function (d) {
    this.data = d;
    const sec = this.sec, k = d.kpi, me = App.S.me, hariIni = d.tanggal === Waktu.hariIni();
    Admin._nCuriga = k.curiga; Admin.badge();
    const delta = k.persenKemarin == null ? '' : k.persen - k.persenKemarin;
    const units = this.semuaUnit ? d.perUnit : d.perUnit.slice(0, 5);
    const thr = App.S.boot.konfig;
    setHTML(sec, html`
      <div class="banner"><div style="position:relative;z-index:1"><span class="chip">${ic('circle-dot', 's14')}Status Sinkronisasi Google Apps Script: ${API.sync.ok ? 'Aktif & Stabil' : 'Gangguan'}</span>
        <h1>${Waktu.sapaan()}, ${namaDepan(me.nama)}</h1>
        <div class="meta">${ic('calendar-days', 's16')}${Waktu.tgl(d.tanggal, 'hari')} ${hariIni ? html`• <b class="num">${Waktu.jam(Waktu.now(), true)} ${Waktu.label()}</b>` : ''} ${d.unit ? html`<span class="chip">${namaUnit(d.unit)}</span>` : ''}</div></div>
        <div class="row wrap" style="position:relative;z-index:1"><button class="btn sm" style="background:#fff" data-sync>${ic('refresh-cw', 's16')}Sync Manual</button>${k.curiga ? html`<button class="btn sm warn" data-go="log?st=Mencurigakan">${ic('triangle-alert', 's16')}${k.curiga} Perlu Verifikasi</button>` : ''}</div></div>
      <div class="kpis">
        ${kpi({ t: 'Total Pegawai', ic: 'users', v: angka(k.total, 0), d: html`${ic('building', 's14')}${d.unitAktif} Unit Kerja Aktif`, go: 'pegawai' })}
        ${kpi({ t: 'Sudah Hadir', ic: 'circle-check', v: angka(k.hadir, 0), s: '(' + persen(k.persen) + ')', cls: 'ok', d: delta === '' ? 'dari ' + k.wajib + ' wajib hadir' : html`${ic(delta >= 0 ? 'trending-up' : 'trending-down', 's14')}${(delta >= 0 ? '+' : '') + angka(delta)}% vs kemarin`, go: 'log' })}
        ${kpi({ t: 'Terlambat', ic: 'alarm-clock', v: angka(k.terlambat, 0), s: '(' + persen(k.wajib ? k.terlambat / k.wajib * 100 : 0) + ')', cls: 'warn', d: k.maksTerlambat ? html`${ic('circle-alert', 's14')}Maks keterlambatan ${Waktu.durasi(k.maksTerlambat)}` : 'Tidak ada', go: 'log?st=Terlambat' })}
        ${kpi({ t: 'Izin / Cuti / Sakit', ic: 'tree-palm', v: angka(k.izin + k.cuti + k.sakit + k.dl, 0), s: '(' + persen(k.wajib ? (k.izin + k.cuti + k.sakit + k.dl) / k.wajib * 100 : 0) + ')', d: k.cuti + ' Cuti • ' + k.sakit + ' Sakit • ' + k.izin + ' Izin • ' + k.dl + ' DL' })}
        ${kpi({ t: 'Belum Hadir', ic: 'user-x', v: angka(k.belum + k.alpa, 0), s: '(' + persen(k.wajib ? (k.belum + k.alpa) / k.wajib * 100 : 0) + ')', cls: 'bad', d: html`${ic('triangle-alert', 's14')}${k.alpa ? k.alpa + ' alpa' : 'Tanpa konfirmasi'}`, go: 'belum' })}
        ${kpi({ t: 'Anti-Fraud Alert', ic: 'shield-alert', v: angka(k.curiga, 0), s: ' Kasus', cls: 'bad fraud', d: k.ditolak + ' percobaan ditolak hari ini', go: 'log?st=Mencurigakan' })}
      </div>
      <div class="grid-dash">
        <div class="card"><div class="card-h"><div><h3>Capaian Kehadiran per Unit Kerja</h3><div class="card-sub">Garis hitam = target kehadiran unit</div></div><span class="chip info">${ic('filter', 's14')}Top ${units.length} Unit</span></div>
          ${units.length ? html`${units.map(function (u) { return html`<div class="unit-bar"><div class="top"><span class="ellipsis">${u.nama}</span><span><b style="color:${u.persen >= u.target ? 'var(--green-deep)' : 'var(--orange-ink)'}">${persen(u.persen)}</b> <span class="xs muted">(${u.hadir}/${u.wajib} pegawai)</span></span></div><div class="bar"><i class="${u.persen >= u.target ? '' : 'low'}" style="width:${Math.min(100, u.persen)}%"></i><span class="tg" style="left:${u.target}%"></span></div></div>`; })}` : UI.kosong('Belum ada pegawai berjadwal.', 'users')}
          ${d.perUnit.length > 5 ? html`<button class="btn sm ghost block mt-8" data-semua-unit>${this.semuaUnit ? 'Ringkas' : 'Lihat Semua ' + d.perUnit.length + ' Unit'} ${ic('chevron-right', 's16')}</button>` : ''}</div>
        <div class="card"><div class="card-h"><div><h3>Komposisi Presensi ${hariIni ? 'Hari Ini' : ''}</h3><div class="card-sub">Distribusi dari total ${k.total} pegawai</div></div>${ic('chart-pie')}</div>
          <div class="donut-wrap"><div style="position:relative;height:150px;width:150px"><canvas id="cDonut"></canvas><div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;pointer-events:none"><div><b class="f-head" style="font-size:26px;color:var(--ink)">${persen(k.persen)}</b><div class="xs muted">Tingkat Hadir</div></div></div></div>
            <div class="legend">${[['Tepat Waktu', d.komposisi.tepat, '#006a35'], ['Terlambat', d.komposisi.terlambat, '#ff9f43'], ['Izin / Sakit / Cuti', d.komposisi.izin, '#2f80ed'], ['Belum Hadir', d.komposisi.belum, '#d63031']].map(function (x) { return html`<div><i style="background:${x[2]}"></i>${x[0]}<b>${x[1]} Org</b></div>`; })}</div></div></div>
        <div class="card"><div class="card-h"><div><h3>Tren Jam Masuk (${d.tren.labels[0]} - ${d.tren.labels[d.tren.labels.length - 1]} ${Waktu.label()})</h3><div class="card-sub">Puncak presensi pukul ${d.tren.puncak.label}</div></div><span class="chip ok"><span class="dot"></span>Batas ${d.tren.batas}</span></div>
          <div class="chart-box" style="height:210px"><canvas id="cTren"></canvas></div>
          <div class="tri"><div>Sebelum ${d.tren.labels[3] || ''}<b>${d.tren.sebelum} Org</b></div><div class="hl">Puncak (${d.tren.puncak.label})<b>${d.tren.puncak.n} Org</b></div><div class="late">Lewat ${d.tren.batas}<b>${d.tren.lewat} Org</b></div></div></div>
        <div class="card"><div class="card-h"><div><h3>Peta Geofence Presensi</h3><div class="card-sub">Radius ${d.peta.lokasi.length} lokasi kerja · titik = presensi</div></div><span class="chip ok">${d.peta.lokasi.length} Aktif</span></div>
          <div class="map" id="mapD"></div>
          <div class="row wrap mt-8 small">${d.peta.lokasi.slice(0, 6).map(function (l) { return html`<span class="row gap-4"><span class="pulse-dot" style="animation:none;background:#1672df"></span>${l.nama} (${l.radius}m) · <b>${l.n}</b></span>`; })}</div></div>
      </div>
      <div class="card mt-16"><div class="card-h"><div><h3>Aktivitas Presensi Terkini &amp; Alert Anti-Fraud <span class="pulse-dot" style="margin-left:6px"></span></h3><div class="card-sub">Verifikasi wajah, skor liveness, dan validasi koordinat GPS</div></div><a class="btn sm primary" href="#/log">${ic('history', 's16')}Buka Audit Log Lengkap</a></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pegawai &amp; Unit</th><th>Waktu</th><th>Kesesuaian Wajah</th><th>Liveness</th><th>Akurasi GPS</th><th>Status Validasi</th><th></th></tr></thead><tbody>
        ${d.aktivitas.length ? d.aktivitas.map(function (r) {
          return html`<tr class="${r.st === 'Mencurigakan' ? 'warn' : r.st === 'Ditolak' ? 'bad' : ''}"><td><div class="who">${avatar(r.nama, r.foto, 'sm')}<div><b>${r.nama}</b><small>${r.unit}${r.nip ? ' • NIP ' + r.nip : ''}</small></div></div></td>
            <td><b class="num">${Waktu.jam(r.ts, true)}</b><div class="xs muted">${r.t === 'masuk' ? 'Masuk' : 'Pulang'} · ${r.sj}</div></td>
            <td>${r.s !== '' ? html`<span class="score ${skorCls(r.s, thr.MATCH_THRESHOLD)}">${ic('shield-check', 's14')} ${persen(r.s)}</span>` : '-'}</td>
            <td>${r.v !== '' ? html`<span class="chip ${skorCls(r.v, thr.LIVENESS_THRESHOLD)}">${persen(r.v)}</span>` : '-'}</td>
            <td><div class="small">${r.j !== '' ? r.j + ' m' : '-'} · ±${Math.round(r.ac)} m</div><div class="xs muted">${r.lokasi || r.g}</div></td>
            <td>${chipStatus(r.st)}${r.r ? html`<div class="xs" style="color:var(--orange-ink);max-width:220px">${r.r}</div>` : ''}</td>
            <td>${r.st === 'Mencurigakan' && punya(R_ADMIN) ? html`<button class="btn xs danger" data-review="${r.id}">Review</button>` : html`<button class="btn-ico" data-review="${r.id}" aria-label="Detail">${ic('eye', 's16')}</button>`}</td></tr>`;
        }) : html`<tr><td colspan="7">${UI.kosong('Belum ada presensi pada tanggal ini.', 'scan-face')}</td></tr>`}</tbody></table></div>
        <div class="row between mt-8 xs muted"><span>${ic('circle-dot', 's14')} Pembaruan otomatis tiap ${Math.max(15, Number(thr.POLLING_DETIK) || 30)} detik saat tab aktif</span><span>${d.aktivitas.length} aktivitas terbaru</span></div></div>`);
    this.grafik(d);
    Peta.lokasi($('#mapD', sec), d.peta.lokasi, null, { titik: d.peta.titik, diam: true });
  },
  grafik: function (d) {
    const sec = this.sec;
    Lib.chart().then(function (Chart) {
      const cd = $('#cDonut', sec), ct = $('#cTren', sec); if (!cd || !ct) return;
      if (Admin.charts.donut) Admin.charts.donut.destroy();
      Admin.charts.donut = new Chart(cd, { type: 'doughnut', data: { labels: ['Tepat Waktu', 'Terlambat', 'Izin/Sakit/Cuti', 'Belum Hadir'], datasets: [{ data: [d.komposisi.tepat, d.komposisi.terlambat, d.komposisi.izin, d.komposisi.belum], backgroundColor: ['#006a35', '#ff9f43', '#2f80ed', '#d63031'], borderWidth: 2, borderColor: '#fff' }] },
        options: { cutout: '74%', plugins: { legend: { display: false } }, animation: { duration: 350 }, maintainAspectRatio: false } });
      if (Admin.charts.tren) Admin.charts.tren.destroy();
      const g = ct.getContext('2d').createLinearGradient(0, 0, 0, 200); g.addColorStop(0, 'rgba(22,114,223,.35)'); g.addColorStop(1, 'rgba(22,114,223,0)');
      Admin.charts.tren = new Chart(ct, { type: 'line', data: { labels: d.tren.labels, datasets: [{ data: d.tren.data, fill: true, backgroundColor: g, borderColor: '#1672df', tension: 0.42, pointRadius: 0, pointHoverRadius: 5, borderWidth: 2.5 }] },
        options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.parsed.y + ' presensi'; } } } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#eef2f7' } }, x: { grid: { display: false } } }, animation: { duration: 350 } } });
    }).catch(function () { });
  }
};

// ------------------------------------------------------------------ LOG ABSENSI & LIVENESS
Admin.V.log = {
  tampil: function (sec, q) {
    const self = this; self.sec = sec;
    self.st = q.st || self.st || ''; self.q = self.q || ''; self.hal = 1;
    const c = API.peek('absensi.log', self.key());
    if (c) self.render(c); else setHTML(sec, UI.skeleton(6, 70));
    self.muat();
    sec.onclick = function (e) { self.klik(e); };
    sec.oninput = debounce(function (e) { if (e.target.id === 'cariLog') { self.q = e.target.value; self.hal = 1; self.tabel(); } }, 200);
  },
  filter: function () { this.muat(); },
  key: function () { return { tanggal: Admin.f.tanggal, unit_id: Admin.f.unit }; },
  muat: function () {
    const self = this;
    API.get('absensi.log', self.key()).then(function (d) { if (Router.cur === 'log') self.render(d); }).catch(function (e) { UI.toast(e.message, 'bad'); });
  },
  render: function (d) {
    this.data = d;
    const s = d.stat, sec = this.sec;
    const n = function (f) { return d.list.filter(f).length; };
    this.hitung = { '': d.list.length, Valid: n(function (r) { return r.st === 'Valid'; }), Terlambat: n(function (r) { return r.sj === 'Terlambat' && r.st !== 'Ditolak'; }), Mencurigakan: n(function (r) { return r.st === 'Mencurigakan' && !r.ro; }), Ditolak: n(function (r) { return r.st === 'Ditolak'; }) };
    setHTML(sec, html`<div class="page-h"><div><span class="crumb">${ic('shield-check', 's14')}Audit Biometrik Aktif</span><span class="xs muted" style="margin-left:8px">Protokol 4 lapis</span>
        <h1>Log Absensi Real-time &amp; Verifikasi Biometrik</h1><p>Pemeriksaan 4 lapisan: Face Recognition 1:1, GPS Geofencing, Liveness Check, dan Server Timestamp anti-manipulasi waktu.</p></div>
        <div class="mini-stats"><div>Total Hadir<b>${angka(s.hadir, 0)}</b></div><div class="ok">Valid Sah<b>${angka(s.valid, 0)}</b></div><div class="warn">Review HR<b>${s.review}</b></div><div class="bad">Anomali/Fail<b>${s.tolak}</b></div></div></div>
      ${s.review && !this.tutupAlert ? html`<div class="alert orange mb-12"><span class="aic">${ic('shield-alert', 's24')}</span><div class="grow"><b class="f-head" style="font-size:17px;color:var(--ink)">Perhatian: ${s.review} Presensi Ditandai Mencurigakan</b> <span class="chip" style="background:var(--orange-ink);color:#fff">PRIORITAS TINGGI</span>
        <div class="small muted mt-4">Indikasi: liveness di bawah ambang, lokasi/perangkat tidak wajar, atau jam perangkat tidak sinkron. Memerlukan verifikasi manual.</div></div>
        <button class="btn sm" style="background:var(--orange-ink);color:#fff" data-st="Mencurigakan">${ic('scan-line', 's16')}Tampilkan ${s.review} Kasus</button><button class="btn-ico" data-tutup-alert aria-label="Tutup">${ic('x')}</button></div>` : ''}
      <div class="card"><div class="toolbar"><div class="input-ic search">${ic('search')}<input class="input" id="cariLog" placeholder="Cari NIP, nama, unit…" value="${this.q}"></div>
        <span class="chip info lg">${ic('calendar-days', 's16')}${Waktu.tgl(d.tanggal, 'pendek')}${d.tanggal === Waktu.hariIni() ? ' (Hari ini)' : ''}</span>
        <span class="grow"></span><button class="btn sm soft" data-ekspor="xlsx">${ic('file-spreadsheet', 's16')}Ekspor Excel</button><button class="btn sm soft" data-ekspor="pdf">${ic('printer', 's16')}Cetak PDF</button></div>
        <div class="seg mt-12" id="segSt">${[['', 'Semua'], ['Valid', 'Valid'], ['Terlambat', 'Terlambat'], ['Mencurigakan', 'Mencurigakan'], ['Ditolak', 'Ditolak']].map(function (x) { return html`<button data-st="${x[0]}" class="${this.st === x[0] ? 'on' : ''}">${x[1]} <span class="badge">${this.hitung[x[0]]}</span></button>`; }, this)}</div></div>
      <div class="card mt-12" style="padding:0"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Pegawai &amp; NIP</th><th>Waktu Server</th><th>Biometrik Wajah (1:1)</th><th>Liveness Check</th><th>GPS &amp; Geofence</th><th>Perangkat &amp; Audit</th></tr></thead><tbody id="tbLog"></tbody></table></div><div class="pager" id="pgLog" style="padding:12px 16px"></div></div>`);
    this.tabel();
  },
  saring: function () {
    const q = this.q.toLowerCase(), st = this.st;
    return this.data.list.filter(function (r) {
      if (st === 'Valid' && r.st !== 'Valid') return false;
      if (st === 'Terlambat' && !(r.sj === 'Terlambat' && r.st !== 'Ditolak')) return false;
      if (st === 'Mencurigakan' && !(r.st === 'Mencurigakan' && !r.ro)) return false;
      if (st === 'Ditolak' && r.st !== 'Ditolak') return false;
      return !q || (r.nama + ' ' + r.nip + ' ' + r.unit + ' ' + r.divisi).toLowerCase().indexOf(q) > -1;
    });
  },
  tabel: function () {
    const list = this.saring(), per = 25, hal = Math.min(this.hal, Math.max(1, Math.ceil(list.length / per))), thr = App.S.boot.konfig, sec = this.sec;
    const tb = $('#tbLog', sec); if (!tb) return;
    setHTML(tb, list.length ? html`${list.slice((hal - 1) * per, hal * per).map(function (r) {
      return html`<tr class="click ${r.st === 'Mencurigakan' && !r.ro ? 'warn' : r.st === 'Ditolak' ? 'bad' : ''}" data-id="${r.id}">
        <td><div class="who">${avatar(r.nama, r.foto, 'sm')}<div><b>${r.nama}</b><small>${r.nip ? 'NIP ' + r.nip : r.e}</small><small style="color:var(--primary-2)">${r.unit}</small></div></div></td>
        <td><b class="f-head num" style="font-size:16px;color:${r.sj === 'Terlambat' || r.st === 'Ditolak' ? 'var(--red-ink)' : 'var(--ink)'}">${Waktu.jam(r.ts, true)}</b> <span class="xs muted">${Waktu.label()}</span><div class="xs" style="color:${r.sj === 'Terlambat' ? 'var(--red-ink)' : 'var(--green-deep)'}">${r.t === 'masuk' ? 'Masuk' : 'Pulang'} · ${r.sj}${r.sm && r.sj !== 'Tepat Waktu' ? ' ' + Math.abs(r.sm) + ' mnt' : ''}</div></td>
        <td><div class="row gap-6"><span class="mini-ph">${ic(r.f ? 'image' : 'scan-face', 's16')}</span><div><span class="score ${skorCls(r.s, thr.MATCH_THRESHOLD)}">${r.s !== '' ? persen(r.s) : '-'}</span>${r.s !== '' ? html` <span class="chip ${skorCls(r.s, thr.MATCH_THRESHOLD)}">${r.s >= thr.MATCH_THRESHOLD ? 'Cocok' : 'Tidak cocok'}</span>` : ''}<div class="xs muted">Batas ${thr.MATCH_THRESHOLD}%</div></div></div></td>
        <td><span class="score ${skorCls(r.v, thr.LIVENESS_THRESHOLD)}">${r.v !== '' ? persen(r.v) : '-'}</span><div class="xs muted">${r.v === '' ? '' : r.v >= thr.LIVENESS_THRESHOLD ? 'Tantangan lolos' : 'Di bawah ambang'}</div></td>
        <td><div class="small semi" style="color:${r.g === 'Di Dalam Radius' ? 'var(--green-deep)' : r.g === 'Dinas Luar' ? 'var(--primary)' : 'var(--red-ink)'}">${ic(r.g === 'Di Dalam Radius' ? 'shield-check' : 'map-pinned', 's14')} ${r.g || '-'}</div><div class="xs muted">${r.j !== '' ? r.j + ' m dari ' + (r.lokasi || '-') : ''}</div><div class="xs code">${r.la ? r.la.toFixed(4) + ', ' + r.ln.toFixed(4) : ''} (±${Math.round(r.ac)}m)</div></td>
        <td><div class="small">${r.pr || '-'}</div>${r.r ? html`<div class="xs" style="color:${r.st === 'Ditolak' ? 'var(--red-ink)' : 'var(--orange-ink)'};max-width:240px">${r.r}</div>` : html`<div class="xs" style="color:var(--green-deep)">Perangkat terdaftar</div>`}${r.ro ? html`<div class="xs muted">Ditinjau: ${r.ro.split(' (')[0]}</div>` : ''}</td></tr>`;
    })}` : html`<tr><td colspan="6">${UI.kosong('Tidak ada data sesuai filter.', 'scan-face')}</td></tr>`);
    const pg = $('#pgLog', sec), nH = Math.max(1, Math.ceil(list.length / per));
    setHTML(pg, html`<span>Menampilkan ${list.length ? (hal - 1) * per + 1 : 0} - ${Math.min(hal * per, list.length)} dari ${angka(list.length, 0)} entri</span><div class="pg">${Array.from({ length: Math.min(nH, 7) }, function (_, i) { const p = nH <= 7 ? i + 1 : Math.min(Math.max(1, hal - 3), nH - 6) + i; return html`<button data-hal="${p}" class="${p === hal ? 'on' : ''}">${p}</button>`; })}</div>`);
  },
  klik: function (e) {
    const self = this, t = e.target;
    const st = t.closest('[data-st]'); if (st) { self.st = st.dataset.st; self.hal = 1; return self.render(self.data); }
    if (t.closest('[data-tutup-alert]')) { self.tutupAlert = true; return self.render(self.data); }
    const hl = t.closest('[data-hal]'); if (hl) { self.hal = Number(hl.dataset.hal); return self.tabel(); }
    const ek = t.closest('[data-ekspor]'); if (ek) return self.ekspor(ek.dataset.ekspor);
    const tr = t.closest('tr[data-id]'); if (tr) Admin.detailAbsen(self.data.list.filter(function (r) { return r.id === tr.dataset.id; })[0], function () { self.muat(); });
  },
  ekspor: function (jenis) {
    const list = this.saring(), d = this.data;
    const kol = [{ h: 'Waktu', f: function (r) { return Waktu.jam(r.ts, true); }, w: 10 }, { h: 'Nama', k: 'nama', w: 24 }, { h: 'NIP', k: 'nip', w: 20 }, { h: 'Unit', k: 'unit', w: 20 }, { h: 'Tipe', k: 't' },
      { h: 'Status', k: 'st' }, { h: 'Jadwal', k: 'sj', w: 16 }, { h: 'Selisih (mnt)', k: 'sm' }, { h: 'Kemiripan %', k: 's' }, { h: 'Liveness %', k: 'v' }, { h: 'Jarak (m)', k: 'j' }, { h: 'Akurasi (m)', f: function (r) { return Math.round(r.ac); } },
      { h: 'Lokasi', k: 'lokasi', w: 18 }, { h: 'Geofence', k: 'g', w: 16 }, { h: 'Perangkat', k: 'pr', w: 20 }, { h: 'Catatan', k: 'r', w: 40 }];
    const nama = 'log-absensi-' + d.tanggal;
    if (jenis === 'xlsx') Ekspor.excel(nama, [{ nama: 'Log ' + d.tanggal, kolom: kol, rows: list }]);
    else Ekspor.pdf(nama, 'Log Absensi ' + Waktu.tgl(d.tanggal, 'hari'), App.S.boot.konfig.NAMA_INSTANSI + (Admin.f.unit ? ' · ' + namaUnit(Admin.f.unit) : '') + ' · ' + list.length + ' entri', kol.filter(function (k) { return ['Perangkat', 'Akurasi (m)', 'Selisih (mnt)'].indexOf(k.h) < 0; }), list);
  }
};
/** Laci detail satu absensi: foto bukti, peta, metrik, dan tinjauan admin. */
Admin.detailAbsen = function (r, selesai) {
  if (!r) return;
  const thr = App.S.boot.konfig, boleh = r.st === 'Mencurigakan' && !r.ro && punya(R_ADMIN);
  const dr = UI.drawer({ title: r.nama + ' · ' + (r.t === 'masuk' ? 'Masuk' : 'Pulang'), body: html`
    <div class="row wrap">${chipStatus(r.st)}${chipStatus(r.sj)}<span class="chip">${Waktu.tgl(r.d || Admin.f.tanggal, 'pendek')} ${Waktu.jam(r.ts, true)} ${Waktu.label()}</span></div>
    <div class="grid-2 mt-12"><div class="card flat" style="padding:8px"><div class="eyebrow mb-8">Foto bukti</div><div id="fotoBox" class="skel" style="height:200px;display:grid;place-items:center">${r.f ? '' : html`<span class="small muted">${ic('image')} Antrean unggah / tidak ada</span>`}</div></div>
      <div class="card flat" style="padding:8px"><div class="eyebrow mb-8">Lokasi</div><div class="map" id="mapAbs" style="height:200px"></div></div></div>
    <dl class="kv mt-16"><dt>Kemiripan wajah</dt><dd class="score ${skorCls(r.s, thr.MATCH_THRESHOLD)}">${r.s !== '' ? persen(r.s) : '-'} (batas ${thr.MATCH_THRESHOLD}%)</dd><dt>Liveness</dt><dd>${r.v !== '' ? persen(r.v) : '-'} (ambang ${thr.LIVENESS_THRESHOLD}%)</dd>
      <dt>Geofence</dt><dd>${r.g || '-'}${r.j !== '' ? ' · ' + r.j + ' m' : ''}</dd><dt>Lokasi</dt><dd>${r.lokasi || '-'}</dd><dt>Koordinat</dt><dd class="code">${r.la ? r.la.toFixed(6) + ', ' + r.ln.toFixed(6) : '-'} (±${Math.round(r.ac)} m)</dd>
      <dt>Perangkat</dt><dd>${r.pr || '-'}</dd><dt>ID</dt><dd class="code">${r.id}</dd></dl>
    ${r.r ? html`<div class="card tint mt-12"><b style="color:var(--orange-ink)">${ic('triangle-alert', 's16')} Indikasi</b><div class="small mt-4">${r.r}</div></div>` : ''}
    ${r.ro ? html`<div class="card tint mt-12 small">Ditinjau oleh <b>${r.ro}</b>${r.rc ? ' — ' + r.rc : ''}</div>` : ''}
    ${boleh ? html`<div class="field mt-16"><label>Catatan tinjauan</label><textarea class="input" id="catRev" placeholder="Contoh: sudah dikonfirmasi lewat CCTV / atasan"></textarea></div>` : ''}`,
    foot: boleh ? html`<button class="btn danger" data-rev="Ditolak">${ic('x')}Tolak</button><button class="btn success" data-rev="Valid">${ic('check')}Sahkan (Valid)</button>` : '',
    onOpen: function (el, tutup) {
      if (r.f) API.get('foto.get', { absen_id: r.id, tanggal: r.d || Admin.f.tanggal }).then(function (d) { const b = $('#fotoBox', el); if (b) { b.className = ''; b.style.height = 'auto'; setHTML(b, html`<img src="${d.src}" alt="Foto bukti" style="width:100%;border-radius:10px;transform:scaleX(-1)">`); } })
        .catch(function (e) { const b = $('#fotoBox', el); if (b) { b.className = ''; setHTML(b, html`<span class="small muted">${e.message}</span>`); } });
      const lok = (App.S.boot.lokasi || []).filter(function (l) { return l.nama === r.lokasi; }).map(function (l) { return { lat: Number(l.latitude), lng: Number(l.longitude), radius: Number(l.radius) || 100, nama: l.nama }; });
      if (r.la) Peta.lokasi($('#mapAbs', el), lok, { lat: r.la, lng: r.ln }, { diam: true });
      el.addEventListener('click', async function (e) {
        const b = e.target.closest('[data-rev]'); if (!b) return;
        await UI.tombol(b, async function () {
          const res = await API.post('absensi.review', { id: r.id, tanggal: r.d || Admin.f.tanggal, keputusan: b.dataset.rev, catatan: ($('#catRev', el) || {}).value || '' }, ['absensi.log', 'dashboard']);
          if (UI.hasil(res)) { tutup(); if (selesai) selesai(); }
        });
      });
    }
  });
  return dr;
};

// ------------------------------------------------------------------ DATA PEGAWAI & UNIT
const STATUS_KERJA = ['PNS', 'PPPK', 'Pegawai Tetap', 'Pegawai Kontrak', 'Honorer', 'Magang'];
Admin.V.pegawai = {
  tampil: function (sec, q) {
    const self = this; self.sec = sec; self.tab = q.tab || self.tab || 'pegawai';
    self.fl = Object.assign({ q: '', unit: Admin.f.unit, face: '', akun: '' }, self.fl || {}, q.face ? { face: q.face } : {});
    self.sel = new Set(); self.hal = 1;
    const c = API.peek('pegawai.list', {});
    if (c) self.render(c); else setHTML(sec, UI.skeleton(6, 70));
    self.muat();
    sec.onclick = function (e) { self.klik(e); };
    sec.onchange = function (e) { const f = e.target.dataset.fl; if (f) { self.fl[f] = e.target.value; self.hal = 1; self.tabel(); } if (e.target.dataset.sel != null) { e.target.checked ? self.sel.add(e.target.dataset.sel) : self.sel.delete(e.target.dataset.sel); self.bulk(); } if (e.target.id === 'selAll') { self.saring().slice((self.hal - 1) * 20, self.hal * 20).forEach(function (p) { e.target.checked ? self.sel.add(p.employee_id) : self.sel.delete(p.employee_id); }); self.tabel(); } };
    sec.oninput = debounce(function (e) { if (e.target.dataset.fl === 'q') { self.fl.q = e.target.value; self.hal = 1; self.tabel(); } }, 200);
  },
  filter: function () { if (!this.fl) return; this.fl.unit = Admin.f.unit; this.tabel(); },
  muat: function () { const self = this; API.get('pegawai.list', {}).then(function (d) { if (Router.cur === 'pegawai') self.render(d); }).catch(function (e) { UI.toast(e.message, 'bad'); }); },
  render: function (list) {
    this.list = list;
    const tot = list.length, ver = list.filter(function (p) { return p.face_status === 'Verified'; }).length, pend = list.filter(function (p) { return p.face_status === 'Pending Verification'; }).length,
      belum = list.filter(function (p) { return p.face_status === 'Not Registered' || p.face_status === 'Re-enrollment Required' || p.face_status === 'Rejected'; }).length;
    Admin._nWajah = pend; Admin.badge();
    const fl = this.fl, sec = this.sec;
    setHTML(sec, html`<div class="page-h"><div><span class="crumb">Modul • Kepegawaian &amp; Biometrik</span><h1>Data Pegawai &amp; Status Biometrik</h1></div>
        <div class="row wrap">${punya(R_PUSAT) ? html`<button class="btn soft" data-a="template">${ic('download')}Unduh Template</button><button class="btn soft" data-a="import">${ic('file-spreadsheet')}Import Excel</button>` : ''}<button class="btn primary" data-a="baru">${ic('user-plus')}Daftarkan Pegawai Baru</button></div></div>
      ${punya(R_PUSAT) ? html`<div class="tabs"><button data-tab="pegawai" class="${this.tab === 'pegawai' ? 'on' : ''}">${ic('users', 's16')}Pegawai</button><button data-tab="unit" class="${this.tab === 'unit' ? 'on' : ''}">${ic('building', 's16')}Unit Kerja</button></div>` : ''}
      ${this.tab === 'unit' ? html`<div id="unitBox"></div>` : html`
      <div class="stat-mini">${kpi({ t: 'Total Pegawai', ic: 'users', v: angka(tot, 0), s: ' personel' })}${kpi({ t: 'Template Terverifikasi', ic: 'shield-check', v: angka(ver, 0), s: tot ? ' ' + persen(ver / tot * 100) : '', cls: 'ok' })}
        ${kpi({ t: 'Pending Approval HR', ic: 'hourglass', v: pend, d: 'Butuh review', cls: 'warn', go: 'face:Pending Verification' })}${kpi({ t: 'Belum Terdaftar', ic: 'user-round-x', v: belum, d: html`<a href="#" data-a="undangSemua">Kirim tautan</a>`, cls: 'bad', go: 'face:belum' })}</div>
      <div class="card mt-16"><div class="toolbar"><div class="input-ic search">${ic('search')}<input class="input" data-fl="q" placeholder="Cari nama pegawai, NIP, atau email…" value="${fl.q}"></div>
        ${App.S.me.role !== 'admin_unit' ? html`<select class="input" style="width:auto" data-fl="unit">${opsiUnit(fl.unit, 'Unit Kerja: Semua')}</select>` : ''}
        <select class="input" style="width:auto" data-fl="face">${[['', 'Biometrik: Semua'], ['Pending Verification', 'Menunggu Validasi'], ['Verified', 'Terverifikasi'], ['belum', 'Belum/Perlu Rekam']].map(function (x) { return html`<option value="${x[0]}" ${fl.face === x[0] ? 'selected' : ''}>${x[1]}</option>`; })}</select>
        <select class="input" style="width:auto" data-fl="akun">${[['', 'Status: Semua'], ['Aktif', 'Aktif'], ['Nonaktif', 'Nonaktif']].map(function (x) { return html`<option value="${x[0]}" ${fl.akun === x[0] ? 'selected' : ''}>${x[1]}</option>`; })}</select></div>
        <div class="filters-active" id="flAktif"></div></div>
      <div class="card mt-12" style="padding:0"><div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:40px"><input type="checkbox" id="selAll" aria-label="Pilih semua"></th><th>Pegawai &amp; NIP</th><th>Shift &amp; Jadwal Kerja</th><th>Lokasi Geofence</th><th>Status Biometrik Wajah</th><th>Presensi Terakhir</th><th class="right">Opsi / Aksi</th></tr></thead><tbody id="tbPeg"></tbody></table></div>
        <div class="pager" id="pgPeg" style="padding:12px 16px"></div></div>`}`);
    if (this.tab === 'unit') Admin.unitTab($('#unitBox', sec), list); else this.tabel();
  },
  saring: function () {
    const fl = this.fl, q = fl.q.toLowerCase();
    return (this.list || []).filter(function (p) {
      if (fl.unit && p.unit_id !== fl.unit) return false;
      if (fl.face === 'belum' && ['Not Registered', 'Re-enrollment Required', 'Rejected'].indexOf(p.face_status) < 0) return false;
      if (fl.face && fl.face !== 'belum' && p.face_status !== fl.face) return false;
      if (fl.akun && p.status_akun !== fl.akun) return false;
      return !q || (p.nama + ' ' + p.nip_nik + ' ' + p.email + ' ' + p.employee_id).toLowerCase().indexOf(q) > -1;
    }).sort(function (a, b) { return (a.face_status === 'Pending Verification' ? 0 : 1) - (b.face_status === 'Pending Verification' ? 0 : 1) || String(a.nama).localeCompare(b.nama); });
  },
  tabel: function () {
    const sec = this.sec, tb = $('#tbPeg', sec); if (!tb) return;
    const self = this, list = this.saring(), per = 20, nH = Math.max(1, Math.ceil(list.length / per)); self.hal = Math.min(self.hal, nH);
    const fl = this.fl, aktif = [];
    if (fl.face) aktif.push(html`<span class="chip orange">Biometrik: ${fl.face === 'belum' ? 'Belum/Perlu Rekam' : LABEL_FACE[fl.face]} (${list.length}) <a href="#" data-clear="face">${ic('x', 's14')}</a></span>`);
    if (fl.unit) aktif.push(html`<span class="chip info">${namaUnit(fl.unit)} <a href="#" data-clear="unit">${ic('x', 's14')}</a></span>`);
    setHTML($('#flAktif', sec), aktif.length ? html`Filter aktif: ${aktif}<a href="#" data-clear="semua">Reset semua filter</a>` : '');
    setHTML(tb, list.length ? html`${list.slice((self.hal - 1) * per, self.hal * per).map(function (p) {
      const j = namaJadwal(p.jadwal_id), lok = String(p.lokasi_ids || '').split(',').filter(Boolean), z = Waktu.label(), f = p.face || {};
      const pend = p.face_status === 'Pending Verification', belum = ['Not Registered', 'Re-enrollment Required', 'Rejected'].indexOf(p.face_status) > -1;
      return html`<tr class="${pend ? 'warn' : ''}"><td><input type="checkbox" data-sel="${p.employee_id}" ${self.sel.has(p.employee_id) ? 'checked' : ''} aria-label="Pilih ${p.nama}"></td>
        <td><div class="who">${avatar(p.nama, p.foto_profil)}<div><b>${p.nama} <span class="chip ${p.status_akun === 'Aktif' ? 'info' : 'bad'}" style="font-size:10.5px">${p.status_akun === 'Aktif' ? p.status_kerja || 'Aktif' : 'Nonaktif'}</span></b><small>${p.nip_nik ? 'NIP: ' + p.nip_nik : p.employee_id} ${p.role !== 'pegawai' ? '· ' + App.S.boot.labelRole[p.role] : ''}</small><small style="color:var(--primary-2)">${[p.jabatan, namaUnit(p.unit_id)].filter(Boolean).join(' • ')}</small></div></div></td>
        <td>${j ? html`<b>${j.nama_shift}</b><div class="small">${j.jam_masuk} - ${j.jam_pulang} ${z}</div><div class="xs muted">${String(j.hari_kerja).split(',').map(function (n) { return NAMA_HARI_KERJA[n]; }).join(', ')}</div>` : html`<span class="chip bad">Belum diatur</span>`}</td>
        <td>${lok.length ? html`${lok.slice(0, 2).map(function (l) { return html`<div class="small">${ic('map-pin', 's14')} ${namaLokasi(l)}</div>`; })}${lok.length > 2 ? html`<div class="xs muted">+${lok.length - 2} lokasi</div>` : ''}` : html`<span class="small muted">Lokasi unit (otomatis)</span>`}</td>
        <td>${chipStatus(p.face_status)}${pend ? html`<div><a href="#" class="xs semi" data-face="${p.employee_id}">Review &amp; Setujui Sampel ${ic('arrow-right', 's14')}</a></div>` : belum ? html`<div><a href="#" class="xs semi" style="color:var(--red-ink)" data-undang="${p.employee_id}">${ic('send', 's14')} Kirim Undangan</a></div>` : f.sampel ? html`<div class="xs muted">${f.sampel} sampel${f.kualitas ? ' · kualitas ' + f.kualitas + '%' : ''}</div>` : ''}</td>
        <td>${p.terakhir ? html`<b class="small" style="color:${Waktu.tglKey(p.terakhir.ts) === Waktu.hariIni() ? 'var(--green-deep)' : 'var(--ink)'}">${Waktu.tglKey(p.terakhir.ts) === Waktu.hariIni() ? 'Hari ini' : 'Kemarin'}, ${Waktu.jam(p.terakhir.ts)} ${z}</b><div class="xs muted">${p.terakhir.t === 'masuk' ? 'Masuk' : 'Pulang'} · ${p.terakhir.sj}${p.terakhir.v ? ' (Liveness ' + Math.round(p.terakhir.v) + '%)' : ''}</div>` : html`<i class="small muted">Belum pernah presensi (2 hari terakhir)</i>`}${p.terkunci ? html`<div><span class="chip bad">${ic('lock', 's14')}Terkunci</span></div>` : ''}</td>
        <td class="right"><span class="row gap-4" style="justify-content:flex-end"><button class="btn-ico ${pend ? 'on' : ''}" data-face="${p.employee_id}" title="Biometrik wajah">${ic('scan-face', 's16')}</button><button class="btn-ico" data-edit="${p.employee_id}" title="Ubah">${ic('pencil', 's16')}</button><button class="btn-ico" data-more="${p.employee_id}" title="Lainnya">${ic('ellipsis-vertical', 's16')}</button></span></td></tr>`;
    })}` : html`<tr><td colspan="7">${UI.kosong('Tidak ada pegawai sesuai filter.', 'users')}</td></tr>`);
    setHTML($('#pgPeg', sec), html`<span>Menampilkan ${list.length ? (self.hal - 1) * per + 1 : 0}–${Math.min(self.hal * per, list.length)} dari ${list.length} pegawai</span><div class="pg">${Array.from({ length: Math.min(nH, 7) }, function (_, i) { const p = nH <= 7 ? i + 1 : Math.min(Math.max(1, self.hal - 3), nH - 6) + i; return html`<button data-hal="${p}" class="${p === self.hal ? 'on' : ''}">${p}</button>`; })}</div>`);
    this.bulk();
  },
  bulk: function () {
    let bar = $('#bulkBar', this.sec);
    if (!this.sel.size) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'bulkBar'; bar.className = 'card row wrap'; bar.style.cssText = 'position:sticky;bottom:12px;margin-top:12px;background:var(--ink);color:#fff;z-index:5'; this.sec.appendChild(bar); }
    setHTML(bar, html`<b class="grow">${this.sel.size} pegawai dipilih</b><button class="btn sm soft" data-a="undangPilih">${ic('send', 's16')}Kirim undangan rekam wajah</button><button class="btn sm ghost" data-a="batalPilih">Batal</button>`);
  },
  klik: async function (e) {
    const self = this, t = e.target, byId = function (id) { return self.list.filter(function (p) { return p.employee_id === id; })[0]; };
    const tab = t.closest('[data-tab]'); if (tab) { self.tab = tab.dataset.tab; return self.render(self.list); }
    const go = t.closest('[data-go]'); if (go && go.dataset.go.indexOf('face:') === 0) { self.fl.face = go.dataset.go.slice(5); self.hal = 1; return self.render(self.list); }
    const cl = t.closest('[data-clear]'); if (cl) { e.preventDefault(); if (cl.dataset.clear === 'semua') { self.fl = { q: '', unit: App.S.me.role === 'admin_unit' ? App.S.me.unit_id : '', face: '', akun: '' }; } else self.fl[cl.dataset.clear] = ''; return self.render(self.list); }
    const hl = t.closest('[data-hal]'); if (hl) { self.hal = Number(hl.dataset.hal); return self.tabel(); }
    const a = t.closest('[data-a]');
    if (a) {
      e.preventDefault();
      const act = a.dataset.a;
      if (act === 'baru') return Admin.formPegawai(null, function () { self.muat(); });
      if (act === 'template') return Admin.templateImport();
      if (act === 'import') return Admin.importPegawai(function () { self.muat(); });
      if (act === 'batalPilih') { self.sel.clear(); return self.tabel(); }
      if (act === 'undangPilih' || act === 'undangSemua') {
        const ids = act === 'undangPilih' ? Array.from(self.sel) : self.list.filter(function (p) { return ['Not Registered', 'Re-enrollment Required', 'Rejected'].indexOf(p.face_status) > -1 && p.status_akun === 'Aktif'; }).map(function (p) { return p.employee_id; });
        if (!ids.length) return UI.toast('Tidak ada pegawai yang perlu diundang.', 'info');
        if (!await UI.konfirmasi('Kirim undangan?', 'Email undangan rekam wajah dikirim ke ' + Math.min(50, ids.length) + ' pegawai.', 'Kirim')) return;
        UI.hasil(await API.post('pegawai.undang', { employee_ids: ids.slice(0, 50) }));
        self.sel.clear(); return self.tabel();
      }
    }
    const fc = t.closest('[data-face]'); if (fc) { e.preventDefault(); return Admin.reviewWajah(byId(fc.dataset.face), function () { self.muat(); }); }
    const ud = t.closest('[data-undang]'); if (ud) { e.preventDefault(); return UI.hasil(await API.post('pegawai.undang', { employee_ids: [ud.dataset.undang] })); }
    const ed = t.closest('[data-edit]'); if (ed) return Admin.formPegawai(byId(ed.dataset.edit), function () { self.muat(); });
    const mo = t.closest('[data-more]');
    if (mo) {
      const p = byId(mo.dataset.more);
      UI.menu(mo, [
        { label: 'Riwayat aktivitas', ic: 'history', act: function () { Admin.riwayatPegawai(p); } },
        { label: 'Reset kata sandi', ic: 'key-round', act: function () { Admin.resetSandi(p); } },
        { label: 'Reset perangkat terdaftar', ic: 'smartphone', act: async function () { if (await UI.konfirmasi('Reset perangkat?', 'Perangkat berikutnya yang dipakai ' + p.nama + ' untuk absen akan terdaftar.', 'Reset')) { UI.hasil(await API.post('pegawai.resetPerangkat', { employee_id: p.employee_id }, ['pegawai.list'])); self.muat(); } } },
        p.terkunci ? { label: 'Buka kunci absensi', ic: 'lock-open', act: async function () { UI.hasil(await API.post('pegawai.bukaKunci', { employee_id: p.employee_id }, ['pegawai.list'])); self.muat(); } } : null,
        p.face_status === 'Verified' ? { label: 'Minta rekam ulang wajah', ic: 'rotate-ccw', act: function () { Admin.putusWajah(p, 'Re-enrollment Required', function () { self.muat(); }); } } : null,
        { label: p.status_akun === 'Aktif' ? 'Nonaktifkan akun' : 'Aktifkan akun', ic: p.status_akun === 'Aktif' ? 'ban' : 'circle-check', cls: p.status_akun === 'Aktif' ? 'bad' : '', act: async function () {
          const ke = p.status_akun === 'Aktif' ? 'Nonaktif' : 'Aktif';
          if (await UI.konfirmasi(ke === 'Nonaktif' ? 'Nonaktifkan ' + p.nama + '?' : 'Aktifkan ' + p.nama + '?', ke === 'Nonaktif' ? 'Pegawai tidak bisa masuk & tidak dihitung dalam kehadiran. Data lama tetap tersimpan.' : 'Pegawai dapat masuk kembali.', ke === 'Nonaktif' ? 'Nonaktifkan' : 'Aktifkan', ke === 'Nonaktif' ? 'danger solid' : 'primary')) { UI.hasil(await API.post('pegawai.status', { employee_id: p.employee_id, status_akun: ke }, ['pegawai.list', 'dashboard'])); self.muat(); }
        } }
      ]);
    }
  }
};
Admin.formPegawai = function (p, selesai) {
  const b = App.S.boot, me = App.S.me, baru = !p; p = p || { status_akun: 'Aktif', role: 'pegawai', status_kerja: 'Pegawai Tetap', unit_id: me.role === 'admin_unit' ? me.unit_id : (Admin.f.unit || '') };
  const roles = me.role === 'superadmin' ? ['pegawai', 'admin_unit', 'hr', 'pimpinan', 'superadmin'] : me.role === 'hr' ? ['pegawai', 'admin_unit', 'pimpinan', 'hr'] : ['pegawai'];
  const daftar = (API.peek('pegawai.list', {}) || []).filter(function (x) { return x.employee_id !== p.employee_id && x.status_akun === 'Aktif'; });
  const lokSel = String(p.lokasi_ids || '').split(',');
  UI.modal({ title: baru ? 'Daftarkan Pegawai Baru' : 'Ubah Data ' + p.nama, size: 'lg', icon: baru ? 'user-plus' : 'pencil', body: html`<form id="fPeg" autocomplete="off">
    <div class="grid-2"><div class="field"><label>Nama lengkap <small>wajib</small></label><input class="input" name="nama" value="${p.nama || ''}" required></div>
      <div class="field"><label>Email <small>untuk login & notifikasi</small></label><input class="input" type="email" name="email" value="${p.email || ''}" required></div>
      <div class="field"><label>NIP / NIK <small>opsional, dapat dipakai login</small></label><input class="input" name="nip_nik" value="${p.nip_nik || ''}" inputmode="numeric"></div>
      <div class="field"><label>Telepon</label><input class="input" name="telepon" value="${p.telepon || ''}" inputmode="tel"></div>
      <div class="field"><label>Unit kerja</label><select class="input" name="unit_id" ${me.role === 'admin_unit' ? 'disabled' : ''}>${opsiUnit(p.unit_id, '— Pilih unit —')}</select></div>
      <div class="field"><label>Divisi</label><input class="input" name="divisi" value="${p.divisi || ''}"></div>
      <div class="field"><label>Jabatan</label><input class="input" name="jabatan" value="${p.jabatan || ''}"></div>
      <div class="field"><label>Status kepegawaian</label><select class="input" name="status_kerja">${STATUS_KERJA.map(function (s) { return html`<option ${p.status_kerja === s ? 'selected' : ''}>${s}</option>`; })}</select></div>
      <div class="field"><label>Tanggal masuk</label><input class="input" type="date" name="tgl_masuk" value="${p.tgl_masuk || ''}"></div>
      <div class="field"><label>Jadwal shift</label><select class="input" name="jadwal_id"><option value="">— Tanpa jadwal (tidak absen) —</option>${(b.jadwal || []).map(function (j) { return html`<option value="${j.jadwal_id}" ${j.jadwal_id === p.jadwal_id ? 'selected' : ''}>${j.nama_shift} (${j.jam_masuk}-${j.jam_pulang})</option>`; })}</select></div>
      <div class="field"><label>Atasan langsung <small>dapat menyetujui pengajuan</small></label><select class="input" name="atasan_id"><option value="">— Tidak ada —</option>${daftar.map(function (x) { return html`<option value="${x.employee_id}" ${x.employee_id === p.atasan_id ? 'selected' : ''}>${x.nama} · ${x.jabatan || x.employee_id}</option>`; })}</select></div>
      <div class="field"><label>Peran aplikasi</label><select class="input" name="role">${roles.map(function (r) { return html`<option value="${r}" ${r === p.role ? 'selected' : ''}>${b.labelRole[r]}</option>`; })}</select></div></div>
    <div class="field"><label>Lokasi absen yang diizinkan <small>kosong = semua lokasi unitnya</small></label><div class="daychips">${(b.lokasi || []).map(function (l) { return html`<label><input type="checkbox" name="lokasi_ids" data-multi="1" value="${l.lokasi_id}" ${lokSel.indexOf(l.lokasi_id) > -1 ? 'checked' : ''}><span>${l.nama}</span></label>`; })}</div></div>
    <div class="row wrap"><label class="check"><input type="checkbox" name="aktif" ${p.status_akun !== 'Nonaktif' ? 'checked' : ''}> Akun aktif</label>${baru ? html`<label class="check"><input type="checkbox" name="kirim_email"> Kirim kredensial ke email pegawai</label>` : ''}</div></form>`,
    actions: [{ label: 'Batal' }, { label: baru ? 'Simpan & Buat Akun' : 'Simpan Perubahan', cls: 'primary', ic: 'check', run: async function (m) {
      const d = UI.formData($('#fPeg', m));
      d.lokasi_ids = (d.lokasi_ids || []).join(','); d.status_akun = d.aktif ? 'Aktif' : 'Nonaktif'; delete d.aktif;
      if (me.role === 'admin_unit') d.unit_id = me.unit_id;
      if (!baru) d.employee_id = p.employee_id;
      const res = await API.post('pegawai.simpan', d, ['pegawai.list', 'dashboard']);
      if (!res.success) { UI.toast(res.message, 'bad'); return false; }
      UI.toast(res.message, 'ok');
      if (baru && res.data.sandi_awal) Admin.tampilSandi(d.nama, d.email, res.data.sandi_awal, res.data.email_terkirim);
      if (selesai) selesai(); else API.buang(['pegawai.list']);
    } }] });
};
Admin.tampilSandi = function (nama, email, sandi, terkirim) {
  UI.modal({ title: 'Kredensial awal', size: 'sm', icon: 'key-round', dismiss: false, body: html`<p class="small muted">Catat & serahkan kepada pegawai. Sandi <b>hanya tampil sekali</b> dan wajib diganti saat login pertama.${terkirim ? ' Salinan juga telah dikirim ke email pegawai.' : ''}</p>
    <dl class="kv"><dt>Nama</dt><dd>${nama}</dd><dt>Login</dt><dd>${email}</dd><dt>Sandi awal</dt><dd class="code" style="font-size:16px">${sandi}</dd></dl>`,
    actions: [{ label: 'Salin', ic: 'copy', run: function () { navigator.clipboard.writeText('Login: ' + email + '\nSandi awal: ' + sandi).then(function () { UI.toast('Disalin.', 'ok'); }); return false; } }, { label: 'Selesai', cls: 'primary' }] });
};
Admin.resetSandi = async function (p) {
  const ok = await UI.modal({ title: 'Reset kata sandi ' + p.nama + '?', size: 'sm', body: html`<p class="muted small">Sandi baru acak akan dibuat dan semua sesi pegawai ini dikeluarkan.</p><label class="check"><input type="checkbox" id="kirimE" checked> Kirim juga ke email ${p.email}</label>`,
    actions: [{ label: 'Batal' }, { label: 'Reset Sandi', cls: 'danger solid', run: function (m) { return { kirim: $('#kirimE', m).checked }; } }] });
  if (!ok) return;
  const res = await API.post('pegawai.resetSandi', { employee_id: p.employee_id, kirim_email: ok.kirim });
  if (UI.hasil(res)) Admin.tampilSandi(p.nama, p.email, res.data.sandi_awal, res.data.email_terkirim);
};
Admin.reviewWajah = function (p, selesai) {
  const f = p.face || {};
  UI.modal({ title: 'Biometrik Wajah · ' + p.nama, size: 'lg', icon: 'scan-face', body: html`<div class="grid-2"><div class="card flat" style="padding:8px"><div class="eyebrow mb-8">Foto registrasi</div><div id="fotoReg" class="skel" style="height:260px;display:grid;place-items:center">${f.foto ? '' : html`<span class="small muted">Tidak ada foto</span>`}</div></div>
    <div><div class="row wrap">${chipStatus(p.face_status)}${p.perangkat_terdaftar ? html`<span class="chip info">${ic('smartphone', 's14')}Perangkat terdaftar</span>` : ''}</div>
      <dl class="kv mt-12"><dt>Jumlah sampel</dt><dd>${f.sampel || '-'}</dd><dt>Kualitas rata-rata</dt><dd>${f.kualitas ? f.kualitas + '%' : '-'}</dd><dt>Skor liveness</dt><dd>${f.liveness ? f.liveness + '%' : '-'}</dd><dt>Tanggal rekam</dt><dd>${f.tgl ? Waktu.tgl(f.tgl, 'pendek') : '-'}</dd><dt>Diverifikasi oleh</dt><dd>${f.oleh || '-'}</dd></dl>
      ${f.catatan ? html`<div class="card tint mt-12 small"><b style="color:var(--orange-ink)">Catatan sistem:</b> ${f.catatan}</div>` : ''}
      <p class="xs muted mt-12">Periksa: wajah jelas, bukan foto dari layar, satu orang, pencahayaan cukup, dan identitas sesuai data pegawai.</p></div></div>`,
    onOpen: function (m) { if (f.foto) API.get('foto.get', { employee_id: p.employee_id }).then(function (d) { const b = $('#fotoReg', m); if (b) { b.className = ''; b.style.height = 'auto'; setHTML(b, html`<img src="${d.src}" style="width:100%;border-radius:12px;transform:scaleX(-1)" alt="Foto registrasi">`); } }).catch(function (e) { const b = $('#fotoReg', m); if (b) { b.className = ''; b.textContent = e.message; } }); },
    actions: p.face_status === 'Pending Verification' || p.face_status === 'Verified' ? [
      { label: 'Minta Rekam Ulang', ic: 'rotate-ccw', run: function () { Admin.putusWajah(p, 'Re-enrollment Required', selesai); } },
      p.face_status === 'Pending Verification' ? { label: 'Tolak', cls: 'danger', ic: 'x', run: function () { Admin.putusWajah(p, 'Rejected', selesai); } } : null,
      p.face_status === 'Pending Verification' ? { label: 'Setujui Template', cls: 'success', ic: 'check', run: async function () { const r = await API.post('wajah.putus', { employee_id: p.employee_id, keputusan: 'Verified' }, ['pegawai.list']); if (!UI.hasil(r)) return false; if (selesai) selesai(); } } : null
    ].filter(Boolean) : [{ label: 'Tutup' }, { label: 'Kirim Undangan Rekam', cls: 'primary', ic: 'send', run: async function () { UI.hasil(await API.post('pegawai.undang', { employee_ids: [p.employee_id] })); } }] });
};
Admin.putusWajah = async function (p, status, selesai) {
  const alasan = await UI.modal({ title: status === 'Rejected' ? 'Tolak registrasi wajah' : 'Minta rekam ulang', size: 'sm', body: html`<div class="field"><label>Alasan untuk pegawai</label><textarea class="input" id="als" placeholder="Contoh: wajah terlalu gelap / memakai masker"></textarea></div>`,
    actions: [{ label: 'Batal' }, { label: 'Kirim', cls: 'danger solid', run: function (m) { const v = $('#als', m).value.trim(); if (!v) { UI.toast('Isi alasan.', 'warn'); return false; } return v; } }] });
  if (!alasan) return;
  const r = await API.post('wajah.putus', { employee_id: p.employee_id, keputusan: status, alasan: alasan }, ['pegawai.list']);
  if (UI.hasil(r) && selesai) selesai();
};
Admin.riwayatPegawai = function (p) {
  UI.drawer({ title: 'Riwayat · ' + p.nama, body: UI.skeleton(5, 60), onOpen: function (el) {
    API.get('pegawai.riwayat', { employee_id: p.employee_id }).then(function (d) {
      setHTML($('.modal-b', el), html`<div class="eyebrow mb-8">Kehadiran 30 hari</div>${d.kehadiran.length ? html`${d.kehadiran.map(Pegawai.itemRiwayat)}` : UI.kosong('Belum ada data.', 'calendar-days')}
        <div class="eyebrow mt-24 mb-8">Aktivitas & audit</div><div class="timeline">${d.aktivitas.length ? d.aktivitas.map(function (a) { return html`<div class="ev"><i>${ic('activity', 's14')}</i><div><b>${a.aksi}</b> <span class="xs muted">${Waktu.waktuIso(a.waktu)}</span><div class="xs muted">${a.user} · ${a.detail}</div></div></div>`; }) : html`<p class="small muted">Belum ada aktivitas tercatat.</p>`}</div>`);
    }).catch(function (e) { setHTML($('.modal-b', el), UI.kosong(e.message, 'circle-alert')); });
  } });
};
// Unit kerja (tab)
Admin.unitTab = function (box, peg) {
  const units = App.S.boot.unit || [];
  const n = {}; peg.forEach(function (p) { if (p.status_akun === 'Aktif') n[p.unit_id] = (n[p.unit_id] || 0) + 1; });
  setHTML(box, html`<div class="card" style="padding:0"><div class="row between" style="padding:14px 16px"><h3>Unit Kerja (${units.length})</h3><button class="btn sm primary" data-unit="">${ic('plus', 's16')}Tambah Unit</button></div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Unit</th><th>Admin unit</th><th class="num">Target hadir</th><th class="num">Pegawai aktif</th><th></th></tr></thead><tbody>
    ${units.map(function (u) { const a = peg.filter(function (p) { return p.employee_id === u.admin_unit; })[0]; return html`<tr><td><b>${u.nama_unit}</b><div class="xs muted">${u.unit_id}</div></td><td>${a ? a.nama : '-'}</td><td class="num">${u.target_hadir || 90}%</td><td class="num">${n[u.unit_id] || 0}</td><td class="right"><button class="btn-ico" data-unit="${u.unit_id}">${ic('pencil', 's16')}</button></td></tr>`; })}</tbody></table></div></div>`);
  box.onclick = function (e) {
    const b = e.target.closest('[data-unit]'); if (!b) return;
    const u = units.filter(function (x) { return x.unit_id === b.dataset.unit; })[0] || {};
    const admins = peg.filter(function (p) { return p.role === 'admin_unit' && p.status_akun === 'Aktif'; });
    UI.modal({ title: u.unit_id ? 'Ubah Unit' : 'Tambah Unit', size: 'sm', body: html`<div class="field"><label>Nama unit</label><input class="input" name="nama_unit" value="${u.nama_unit || ''}"></div>
      <div class="field"><label>Admin unit</label><select class="input" name="admin_unit"><option value="">—</option>${admins.map(function (a) { return html`<option value="${a.employee_id}" ${a.employee_id === u.admin_unit ? 'selected' : ''}>${a.nama}</option>`; })}</select></div>
      <div class="field"><label>Target kehadiran (%)</label><input class="input" type="number" name="target_hadir" min="0" max="100" value="${u.target_hadir || 90}"></div>`,
      actions: [u.unit_id ? { label: 'Nonaktifkan', cls: 'danger', run: async function () { const r = await API.post('unit.hapus', { unit_id: u.unit_id }); if (!UI.hasil(r)) return false; await App.segarkanBoot(); Router.render(); } } : null, { label: 'Batal' },
        { label: 'Simpan', cls: 'primary', run: async function (m) { const d = UI.formData(m); d.unit_id = u.unit_id || ''; const r = await API.post('unit.simpan', d); if (!UI.hasil(r)) return false; await App.segarkanBoot(); Router.render(); } }].filter(Boolean) });
  };
};
// Impor pegawai dari Excel/CSV
const KOLOM_IMPOR = { nama: ['nama', 'nama lengkap'], email: ['email', 'e-mail'], nip_nik: ['nip', 'nik', 'nip/nik', 'nip_nik'], telepon: ['telepon', 'hp', 'no hp', 'whatsapp'], unit: ['unit', 'unit kerja', 'unit_id'], divisi: ['divisi'], jabatan: ['jabatan'],
  status_kerja: ['status kerja', 'status_kerja', 'status kepegawaian'], tgl_masuk: ['tgl masuk', 'tanggal masuk', 'tgl_masuk'], jadwal: ['jadwal', 'shift', 'jadwal_id'], lokasi: ['lokasi', 'lokasi_ids'], role: ['peran', 'role'], atasan: ['atasan', 'email atasan'] };
Admin.templateImport = function () {
  const kol = ['Nama', 'Email', 'NIP', 'Telepon', 'Unit Kerja', 'Divisi', 'Jabatan', 'Status Kerja', 'Tgl Masuk', 'Jadwal', 'Lokasi', 'Peran', 'Atasan'].map(function (h) { return { h: h, k: h, w: 18 }; });
  const b = App.S.boot;
  Ekspor.excel('template-import-pegawai', [{ nama: 'Pegawai', kolom: kol, rows: [{ Nama: 'Contoh Nama', Email: 'nama@instansi.go.id', NIP: '199001012015031001', Telepon: '081234567890', 'Unit Kerja': (b.unit[0] || {}).nama_unit || '', Divisi: 'Umum', Jabatan: 'Staf', 'Status Kerja': 'Pegawai Tetap', 'Tgl Masuk': Waktu.hariIni(), Jadwal: (b.jadwal[0] || {}).nama_shift || '', Lokasi: (b.lokasi[0] || {}).nama || '', Peran: 'pegawai', Atasan: '' }] }]);
};
Admin.importPegawai = function (selesai) {
  let rows = [], kred = [];
  UI.modal({ title: 'Import Pegawai dari Excel', size: 'lg', icon: 'file-spreadsheet', body: html`<ol class="small muted" style="padding-left:18px;margin-top:0"><li>Unduh template, isi satu baris per pegawai (Unit/Jadwal/Lokasi boleh nama atau ID).</li><li>Pilih berkas .xlsx/.csv lalu tekan <b>Pindai</b> untuk mengecek tanpa menyimpan.</li><li>Tekan <b>Jalankan Impor</b>. Sandi awal pegawai baru dapat diunduh setelahnya (hanya sekali).</li></ol>
    <div class="field"><label>Berkas</label><input class="input" type="file" id="fImp" accept=".xlsx,.xls,.csv" style="padding-top:9px"></div>
    <div class="field"><label>Mode</label><select class="input" id="mImp"><option value="tambah">Tambah pegawai baru saja (lewati yang sudah ada)</option><option value="perbarui">Tambah & perbarui yang sudah ada (cocok berdasarkan email/NIP)</option></select></div>
    <div id="hImp"></div>`,
    actions: [{ label: 'Tutup' }, { label: 'Pindai (Dry-run)', ic: 'scan-line', run: async function (m) { await proses(m, true); return false; } }, { label: 'Jalankan Impor', cls: 'primary', ic: 'upload', run: async function (m) { await proses(m, false); return false; } }] });
  async function baca(m) {
    const f = $('#fImp', m).files[0]; if (!f) throw new Error('Pilih berkas terlebih dahulu.');
    const mentah = await Ekspor.baca(f);
    rows = mentah.map(function (r) { const o = {}; Object.keys(r).forEach(function (k) { const nk = k.toLowerCase().trim(); Object.keys(KOLOM_IMPOR).forEach(function (t) { if (KOLOM_IMPOR[t].indexOf(nk) > -1) o[t] = String(r[k]).trim(); }); }); return o; }).filter(function (o) { return o.nama || o.email; });
    if (!rows.length) throw new Error('Tidak ada baris terbaca. Pastikan header sesuai template.');
  }
  async function proses(m, dry) {
    await baca(m);
    const mode = $('#mImp', m).value, h = $('#hImp', m);
    let tambah = 0, ubah = 0, galat = []; kred = [];
    for (let i = 0; i < rows.length; i += 50) {
      setHTML(h, html`<div class="card tint small">${ic('refresh-cw', 's16 spin')} ${dry ? 'Memindai' : 'Mengimpor'} baris ${i + 1}–${Math.min(i + 50, rows.length)} dari ${rows.length}…</div>`);
      const res = await API.post('pegawai.import', { rows: rows.slice(i, i + 50), dryRun: dry, mode: mode }, dry ? null : ['pegawai.list', 'dashboard']);
      if (!res.success) throw new Error(res.message);
      tambah += res.data.ditambah; ubah += res.data.diperbarui;
      galat = galat.concat(res.data.galat.map(function (g) { g.baris += i; return g; }));
      kred = kred.concat(res.data.hasil.filter(function (x) { return x.sandi_awal; }));
    }
    setHTML(h, html`<div class="card ${galat.length ? 'tint' : ''}"><b>${dry ? 'Hasil pindai' : 'Impor selesai'}:</b> ${tambah} ditambah · ${ubah} diperbarui · ${galat.length} galat
      ${galat.length ? html`<div class="tbl-wrap mt-8" style="max-height:200px"><table class="tbl"><thead><tr><th>Baris</th><th>Nama</th><th>Masalah</th></tr></thead><tbody>${galat.map(function (g) { return html`<tr><td>${g.baris + 1}</td><td>${g.nama}</td><td style="color:var(--red-ink)">${g.pesan}</td></tr>`; })}</tbody></table></div>` : ''}
      ${!dry && kred.length ? html`<button class="btn sm primary mt-12" type="button" id="unduhKred">${ic('download', 's16')}Unduh sandi awal (${kred.length} pegawai)</button><p class="xs muted mt-4">Simpan baik-baik; daftar ini tidak dapat diunduh ulang.</p>` : ''}</div>`);
    const u = $('#unduhKred', h); if (u) u.onclick = function () { Ekspor.csv('sandi-awal-pegawai', [{ h: 'ID', k: 'employee_id' }, { h: 'Nama', k: 'nama' }, { h: 'Email', k: 'email' }, { h: 'Sandi Awal', k: 'sandi_awal' }], kred); };
    if (!dry && selesai) selesai();
  }
};

// ------------------------------------------------------------------ KOREKSI & PENGAJUAN
Admin.V.pengajuan = {
  tampil: function (sec) {
    const self = this; self.sec = sec; self.tab = self.tab || 'semua'; self.q = self.q || ''; self.pilih = new Set();
    const c = API.peek('pengajuan.list', { status: 'Menunggu' });
    if (c) self.render(c); else setHTML(sec, UI.skeleton(5, 90));
    self.muat();
    sec.onclick = function (e) { self.klik(e); };
    sec.oninput = debounce(function (e) { if (e.target.id === 'cariP') { self.q = e.target.value; self.daftar(); } }, 200);
  },
  muat: function () {
    const self = this, st = self.tab === 'riwayat' ? 'Riwayat' : 'Menunggu';
    API.get('pengajuan.list', { status: st }).then(function (d) { if (Router.cur === 'pengajuan') self.render(d); Admin._nPeng = d.stat.menunggu; Admin.badge(); }).catch(function (e) { UI.toast(e.message, 'bad'); });
  },
  render: function (d) {
    this.data = d;
    const s = d.stat, sec = this.sec, L = d.list;
    const n = { semua: L.length, koreksi: L.filter(function (r) { return r.kind === 'koreksi'; }).length, dl: L.filter(function (r) { return r.jenis === 'Dinas Luar'; }).length, izin: L.filter(function (r) { return r.kind === 'izin' && r.jenis !== 'Dinas Luar'; }).length };
    setHTML(sec, html`<div class="page-h"><div><span class="crumb">${ic('shield-check', 's14')}Portal Otorisasi SDM</span><h1>Koreksi Presensi &amp; Pengajuan Izin/Cuti</h1><p>Review dan persetujuan penyesuaian jam kerja, dinas luar, izin, dan kendala teknis lapangan.</p></div>
        <div class="row wrap">${punya(R_PUSAT) ? html`<a class="btn ghost" href="#/pengaturan?tab=audit">${ic('history')}Audit Log Global</a>` : ''}<button class="btn primary" data-batch>${ic('list-checks')}Persetujuan Borongan (Batch)</button></div></div>
      <div class="stat-mini">${kpi({ t: 'Menunggu Persetujuan', ic: 'hourglass', v: s.menunggu, s: ' Pengajuan Aktif', cls: 'warn', d: s.menungguHariIni + ' diajukan hari ini' })}${kpi({ t: 'Disetujui Bulan Ini', ic: 'circle-check', v: s.disetujui, s: ' Terverifikasi', cls: 'ok' })}
        ${kpi({ t: 'Ditolak', ic: 'circle-x', v: s.ditolak, s: ' Tidak Valid', cls: 'bad', d: 'Bulan ini' })}${kpi({ t: 'Rata-rata Waktu Review', ic: 'gauge', v: angka(s.rataJam), s: ' Jam', d: html`${ic(s.rataJam <= 4 ? 'circle-check' : 'circle-alert', 's14')}SLA target &lt; 4 jam ${s.rataJam <= 4 ? 'terpenuhi' : 'terlewati'}` })}</div>
      <div class="card mt-16 row wrap" style="padding:10px"><div class="seg">${[['semua', 'Semua Pengajuan', n.semua], ['koreksi', 'Koreksi Jam Absen', n.koreksi], ['dl', 'Dinas Luar Kota', n.dl], ['izin', 'Izin & Sakit/Cuti', n.izin], ['riwayat', 'Riwayat', null]].map(function (x) { return html`<button data-tab="${x[0]}" class="${this.tab === x[0] ? 'on' : ''}">${x[1]}${x[2] != null && this.tab !== 'riwayat' ? html` <span class="badge">${x[2]}</span>` : ''}</button>`; }, this)}</div>
        <div class="input-ic grow" style="min-width:200px">${ic('search')}<input class="input" id="cariP" placeholder="Cari NIP, nama pegawai…" value="${this.q}"></div></div>
      <div class="grid-dash" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)"><div id="listP"></div><div><div class="card sticky-panel" id="inspek">${UI.kosong('Pilih pengajuan untuk melihat inspeksi audit.', 'search')}</div></div></div>`);
    this.daftar();
  },
  saring: function () {
    const t = this.tab, q = this.q.toLowerCase();
    return this.data.list.filter(function (r) {
      if (t === 'koreksi' && r.kind !== 'koreksi') return false;
      if (t === 'dl' && r.jenis !== 'Dinas Luar') return false;
      if (t === 'izin' && !(r.kind === 'izin' && r.jenis !== 'Dinas Luar')) return false;
      return !q || (r.nama + ' ' + r.nip + ' ' + r.nama_unit).toLowerCase().indexOf(q) > -1;
    });
  },
  daftar: function () {
    const self = this, box = $('#listP', this.sec); if (!box) return;
    const list = this.saring();
    setHTML(box, list.length ? html`${list.map(function (r) {
      const koreksi = r.kind === 'koreksi';
      return html`<div class="card req mb-12 ${self.aktif === r.id ? 'sel' : ''}" data-buka="${r.id}" data-kind="${r.kind}" style="cursor:pointer">
        <div class="row top">${r.boleh ? html`<input type="checkbox" data-pilih="${r.id}" ${self.pilih.has(r.id) ? 'checked' : ''} aria-label="Pilih" style="width:18px;height:18px;margin-top:12px">` : ''}${avatar(r.nama, r.foto)}<div class="grow"><b class="f-head" style="font-size:17px;color:var(--ink)">${r.nama}</b> <span class="chip outline xs">NIP: ${r.nip || r.employee_id}</span><div class="small muted">${[r.jabatan, r.divisi, r.nama_unit].filter(Boolean).join(' • ')}</div></div>
          ${r.status === 'Menunggu' ? html`<span class="chip orange"><span class="dot"></span>Menunggu Review ${r.punya_atasan ? 'Atasan' : 'HR'}</span>` : chipStatus(r.status)}</div>
        <div class="quote"><div class="row between"><b>${ic(koreksi ? 'clock' : r.jenis === 'Dinas Luar' ? 'plane' : r.jenis === 'Sakit' ? 'heart-pulse' : 'tree-palm', 's16')} ${koreksi ? r.jenis : r.jenis}</b><span class="xs muted">${koreksi ? 'Presensi: ' + Waktu.tgl(r.tanggal, 'pendek') + ' · klaim ' + r.jam_diklaim : Waktu.tgl(r.tgl_mulai, 'pendek') + ' – ' + Waktu.tgl(r.tgl_selesai, 'pendek')}</span></div><div class="mt-4">“${r.alasan}”</div></div>
        <div class="row wrap between">${r.lampiran_url ? html`<span class="chip info">${ic('paperclip', 's14')}Lampiran</span>` : html`<span></span>`}<span class="xs muted">Diajukan: ${Waktu.waktuIso(r.diajukan_pada)}</span></div>
        ${r.boleh ? html`<div class="row mt-8"><button class="btn sm danger" data-putus="Ditolak" data-id="${r.id}" data-kind="${r.kind}">${ic('x', 's16')}Tolak</button><button class="btn sm success" data-putus="Disetujui" data-id="${r.id}" data-kind="${r.kind}">${ic('circle-check', 's16')}${koreksi ? 'Setujui Koreksi' : r.jenis === 'Dinas Luar' ? 'Setujui SPT' : 'Validasi'}</button></div>` : r.catatan_reviewer ? html`<div class="xs muted mt-8">Catatan: ${r.catatan_reviewer} · ${r.disetujui_oleh || ''}</div>` : ''}</div>`;
    })}` : html`<div class="card">${UI.kosong(this.tab === 'riwayat' ? 'Belum ada riwayat keputusan.' : 'Tidak ada pengajuan yang menunggu. 🎉', 'clipboard-check')}</div>`);
  },
  klik: async function (e) {
    const self = this, t = e.target;
    const tab = t.closest('[data-tab]'); if (tab) { const lama = self.tab; self.tab = tab.dataset.tab; if ((lama === 'riwayat') !== (self.tab === 'riwayat')) { setHTML($('#listP', self.sec), UI.skeleton(3, 90)); return self.muat(); } return self.render(self.data); }
    const pl = t.closest('[data-pilih]'); if (pl) { e.stopPropagation(); pl.checked ? self.pilih.add(pl.dataset.pilih) : self.pilih.delete(pl.dataset.pilih); return; }
    const pt = t.closest('[data-putus]'); if (pt) { e.stopPropagation(); return self.putus([{ id: pt.dataset.id, kind: pt.dataset.kind }], pt.dataset.putus); }
    if (t.closest('[data-batch]')) {
      const items = self.data.list.filter(function (r) { return self.pilih.has(r.id); }).map(function (r) { return { id: r.id, kind: r.kind }; });
      if (!items.length) return UI.toast('Centang pengajuan yang ingin disetujui sekaligus.', 'info');
      return self.putus(items, 'Disetujui');
    }
    const bk = t.closest('[data-buka]'); if (bk) { self.aktif = bk.dataset.buka; $$('.req', self.sec).forEach(function (x) { x.classList.toggle('sel', x === bk); }); self.inspeksi(bk.dataset.buka, bk.dataset.kind); }
  },
  putus: async function (items, keputusan) {
    const self = this;
    let catatan = '';
    const v = await UI.modal({ title: (keputusan === 'Disetujui' ? 'Setujui ' : 'Tolak ') + items.length + ' pengajuan?', size: 'sm', body: html`<div class="field"><label>Catatan ${keputusan === 'Ditolak' ? '<small>wajib</small>' : '<small>opsional</small>'}</label><textarea class="input" id="catP" placeholder="${keputusan === 'Ditolak' ? 'Alasan penolakan' : 'Catatan untuk pegawai'}"></textarea></div><p class="xs muted">Keputusan tercatat di audit log dan dikirim ke email pegawai.</p>`,
      actions: [{ label: 'Batal' }, { label: keputusan === 'Disetujui' ? 'Setujui' : 'Tolak', cls: keputusan === 'Disetujui' ? 'success' : 'danger solid', run: function (m) { catatan = $('#catP', m).value.trim(); if (keputusan === 'Ditolak' && !catatan) { UI.toast('Isi alasan penolakan.', 'warn'); return false; } return true; } }] });
    if (!v) return;
    const res = await API.post('pengajuan.putus', items.length === 1 ? { id: items[0].id, kind: items[0].kind, keputusan: keputusan, catatan: catatan } : { items: items, keputusan: keputusan, catatan: catatan }, ['pengajuan', 'dashboard', 'laporan']);
    if (UI.hasil(res)) { self.pilih.clear(); self.aktif = null; self.muat(); setHTML($('#inspek', self.sec), UI.kosong('Pilih pengajuan untuk melihat inspeksi audit.', 'search')); }
  },
  inspeksi: function (id, kind) {
    const box = $('#inspek', this.sec), self = this;
    setHTML(box, UI.skeleton(4, 70));
    API.get('pengajuan.detail', { id: id, kind: kind }).then(function (d) {
      const r = d.item, koreksi = r.kind === 'koreksi', log = d.log.filter(function (x) { return x.st !== 'Ditolak'; });
      const masuk = log.filter(function (x) { return x.t === 'masuk'; })[0], pulang = log.filter(function (x) { return x.t === 'pulang'; }).pop();
      const ref = koreksi ? (/Pulang/.test(r.jenis) ? pulang : masuk) : null, akhir = d.log[d.log.length - 1];
      setHTML(box, html`<div class="row between top"><div class="row">${ic('search')}<div><h3>Side-Inspection Audit</h3><div class="xs muted">Komparasi data &amp; kepatuhan UU PDP</div></div></div><span class="chip info">ID: ${r.id}</span></div>
        ${koreksi ? html`<div class="cmp mt-12"><div class="srv"><div class="eyebrow" style="color:var(--red-ink)">Log waktu server (raw)</div><b class="num">${ref ? Waktu.jam(ref.ts, true) : '—'}</b> <span class="xs">${Waktu.label()}</span><div class="xs" style="color:var(--red-ink)">${ref ? ref.sj : 'Tidak ada catatan sah'}</div></div>
          <div class="cl"><div class="eyebrow" style="color:var(--green-deep)">Waktu diklaim pegawai</div><b class="num">${r.jam_diklaim}:00</b> <span class="xs">${Waktu.label()}</span><div class="xs" style="color:var(--green-deep)">${d.jadwal ? (menitDari(r.jam_diklaim) <= menitDari(d.jadwal.masuk) + d.jadwal.toleransi && /Masuk/.test(r.jenis) ? 'Tepat waktu (jadwal ' + d.jadwal.masuk + ')' : 'Jadwal ' + d.jadwal.masuk + '–' + d.jadwal.pulang) : ''}</div></div></div>` : ''}
        <div class="eyebrow mt-16 mb-8">Lokasi terdeteksi vs koordinat kantor</div>
        <div class="card tint small"><dl class="kv"><dt>Geofence kantor</dt><dd>${d.lokasi.map(function (l) { return l.nama + ' (' + l.radius + ' m)'; }).join(', ') || '-'}</dd><dt>Catatan GPS terakhir</dt><dd style="color:${akhir && akhir.g !== 'Di Dalam Radius' ? 'var(--orange-ink)' : 'var(--green-deep)'}">${akhir ? (akhir.j !== '' ? akhir.j + ' m · ' : '') + '±' + Math.round(akhir.ac) + ' m · ' + (akhir.g || akhir.st) : 'Tidak ada'}</dd><dt>Percobaan hari itu</dt><dd>${d.log.length} (${d.log.filter(function (x) { return x.st === 'Ditolak'; }).length} ditolak)</dd></dl>
          ${d.log.filter(function (x) { return x.r; }).slice(-2).map(function (x) { return html`<div class="xs mt-4" style="color:var(--orange-ink)">• ${Waktu.jam(x.ts)}: ${x.r}</div>`; })}</div>
        ${r.lampiran_url ? html`<div class="eyebrow mt-16 mb-8">Pratinjau bukti lampiran</div><div id="lamp" class="skel" style="height:180px;display:grid;place-items:center"></div>` : ''}
        <div class="eyebrow mt-16 mb-8">Alur audit trail</div><div class="timeline">${d.jejak.length ? d.jejak.map(function (j) { return html`<div class="ev"><i>${ic('activity', 's14')}</i><div><b>${j.aksi}</b> <span class="xs muted">${Waktu.waktuIso(j.waktu)}</span><div class="xs muted">${j.user}</div></div></div>`; }) : html`<p class="xs muted">Belum ada jejak.</p>`}
          <div class="ev"><i>${ic('user-cog', 's14')}</i><div><b>Reviewer</b><div class="xs muted">${App.S.me.nama} (${App.S.boot.labelRole[App.S.me.role]})</div></div></div></div>
        <div class="card tint mt-12 xs muted row">${ic('shield-check', 's16')}Setiap tindakan dicatat di LogAudit sesuai UU No. 27/2022 (PDP). Data absensi asli tidak dihapus.</div>
        ${d.boleh ? html`<button class="btn success block mt-12" data-putus="Disetujui" data-id="${r.id}" data-kind="${r.kind}">${ic('check')}${koreksi ? 'Setujui Koreksi (' + r.jam_diklaim + ')' : 'Setujui ' + r.jenis}</button><button class="btn danger block mt-8" data-putus="Ditolak" data-id="${r.id}" data-kind="${r.kind}">${ic('ban')}Tolak dengan Alasan</button>` : ''}`);
      if (r.lampiran_url) API.get('foto.get', { lampiran: r.lampiran_url }).then(function (f) {
        const l = $('#lamp', box); if (!l) return; l.className = ''; l.style.height = 'auto'; l.style.display = 'block';
        if (/pdf/.test(f.tipe || f.src.slice(0, 30))) setHTML(l, html`<button class="btn soft block" type="button" id="bukaPdf">${ic('external-link')}Buka lampiran PDF</button>`), $('#bukaPdf', l).onclick = function () { fetch(f.src).then(function (x) { return x.blob(); }).then(function (b) { window.open(URL.createObjectURL(b), '_blank'); }); };
        else setHTML(l, html`<img src="${f.src}" alt="Lampiran" style="width:100%;border-radius:12px;max-height:280px;object-fit:contain;background:#000">`);
      }).catch(function (e) { const l = $('#lamp', box); if (l) { l.className = 'small muted'; l.textContent = e.message; } });
    }).catch(function (e) { setHTML(box, UI.kosong(e.message, 'circle-alert')); });
  }
};
function menitDari(j) { const p = String(j || '0:0').split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); }

// ------------------------------------------------------------------ LOKASI, JADWAL, LIBUR
Admin.V.lokasi = {
  tampil: function (sec, q) {
    const self = this; self.sec = sec; self.tab = q.tab || self.tab || 'lokasi';
    self.render();
    sec.onclick = function (e) { self.klik(e); };
  },
  render: function () {
    const b = App.S.boot, sec = this.sec, t = this.tab;
    const lok = (b.lokasi || []).filter(function (l) { return App.S.me.role !== 'admin_unit' || !l.unit_id || l.unit_id === App.S.me.unit_id; });
    setHTML(sec, html`<div class="page-h"><div><span class="crumb">${ic('map-pin', 's14')}GPS &amp; Geofencing</span><h1>Lokasi, Jadwal &amp; Hari Libur</h1><p>Atur titik kantor beserta radius (min ${b.konfig.RADIUS_MIN} m, maks ${b.konfig.RADIUS_MAKS} m), shift kerja, dan kalender libur.</p></div></div>
      <div class="tabs">${[['lokasi', 'map-pin', 'Lokasi & Geofence'], ['jadwal', 'calendar-clock', 'Jadwal Shift'], ['libur', 'sun', 'Hari Libur']].map(function (x) { return html`<button data-tab="${x[0]}" class="${t === x[0] ? 'on' : ''}">${ic(x[1], 's16')}${x[2]}</button>`; })}</div>
      ${t === 'lokasi' ? html`<div class="grid-dash"><div class="card"><div class="card-h"><h3>Peta Geofence</h3><span class="chip info">${lok.length} lokasi</span></div><div class="map tall" id="mapL"></div></div>
        <div class="card"><div class="card-h"><h3>Daftar Lokasi</h3>${punya(R_PUSAT) ? html`<button class="btn sm primary" data-lok="">${ic('plus', 's16')}Tambah</button>` : ''}</div>
          ${lok.length ? lok.map(function (l) { return html`<div class="lok-card"><span class="ic-bulat">${ic('building')}</span><div class="grow"><b>${l.nama}</b><div class="xs muted">${l.unit_id ? namaUnit(l.unit_id) : 'Semua unit'} · ${Number(l.latitude).toFixed(5)}, ${Number(l.longitude).toFixed(5)}</div>
            <div class="row wrap gap-6 mt-4"><span class="chip info">Radius ${l.radius} m</span><span class="chip">Akurasi ±${l.akurasi_maks || b.konfig.AKURASI_MAKS} m</span>${l.toleransi !== '' && l.toleransi != null ? html`<span class="chip">Toleransi ${l.toleransi} mnt</span>` : ''}${l.jam_kerja ? html`<span class="chip">${l.jam_kerja}</span>` : ''}</div></div><button class="btn-ico" data-lok="${l.lokasi_id}">${ic('pencil', 's16')}</button></div>`; }) : UI.kosong('Belum ada lokasi kerja. Tambahkan agar pegawai dapat absen.', 'map-pin')}</div></div>` : ''}
      ${t === 'jadwal' ? html`<div class="card" style="padding:0"><div class="row between" style="padding:14px 16px"><h3>Jadwal Shift</h3><button class="btn sm primary" data-jdw="">${ic('plus', 's16')}Tambah Shift</button></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Shift</th><th>Jam</th><th>Hari kerja</th><th class="num">Toleransi</th><th></th></tr></thead><tbody>
        ${(b.jadwal || []).map(function (j) { return html`<tr><td><b>${j.nama_shift}</b><div class="xs muted">${j.jadwal_id}</div></td><td>${j.jam_masuk} – ${j.jam_pulang} ${Waktu.label()}${menitDari(j.jam_pulang) <= menitDari(j.jam_masuk) ? html` <span class="chip info">Lintas malam</span>` : ''}</td><td>${String(j.hari_kerja).split(',').map(function (n) { return NAMA_HARI_KERJA[n]; }).join(', ')}</td><td class="num">${j.toleransi !== '' ? j.toleransi + ' mnt' : 'Default'}</td><td class="right"><button class="btn-ico" data-jdw="${j.jadwal_id}">${ic('pencil', 's16')}</button></td></tr>`; })}</tbody></table></div></div>` : ''}
      ${t === 'libur' ? html`<div class="card"><div class="card-h"><h3>Hari Libur (90 hari ke depan &amp; 60 hari lalu)</h3>${punya(R_PUSAT) ? html`<button class="btn sm primary" data-libur>${ic('plus', 's16')}Tambah</button>` : ''}</div>
        ${(b.libur || []).length ? (b.libur || []).slice().sort(function (a, c) { return a.tanggal.localeCompare(c.tanggal); }).map(function (l) { return html`<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line)"><div><b>${l.keterangan}</b><div class="xs muted">${Waktu.tgl(l.tanggal, 'hari')}</div></div>${punya(R_PUSAT) ? html`<button class="btn-ico" data-hapus-libur="${l.tanggal}" aria-label="Hapus">${ic('trash-2', 's16')}</button>` : ''}</div>`; }) : UI.kosong('Belum ada hari libur.', 'sun')}
        <p class="xs muted mt-12">Hari libur tidak dihitung sebagai hari wajib hadir (tidak muncul sebagai Alpa).</p></div>` : ''}`);
    if (t === 'lokasi') Peta.lokasi($('#mapL', sec), lok.map(function (l) { return { lat: Number(l.latitude), lng: Number(l.longitude), radius: Number(l.radius) || 100, nama: l.nama }; }), null);
  },
  klik: async function (e) {
    const self = this, t = e.target, b = App.S.boot;
    const tab = t.closest('[data-tab]'); if (tab) { self.tab = tab.dataset.tab; return self.render(); }
    const lk = t.closest('[data-lok]'); if (lk) return Admin.formLokasi((b.lokasi || []).filter(function (l) { return l.lokasi_id === lk.dataset.lok; })[0], function () { self.render(); });
    const jd = t.closest('[data-jdw]'); if (jd) return Admin.formJadwal((b.jadwal || []).filter(function (j) { return j.jadwal_id === jd.dataset.jdw; })[0], function () { self.render(); });
    if (t.closest('[data-libur]')) {
      UI.modal({ title: 'Tambah hari libur', size: 'sm', body: html`<div class="field"><label>Tanggal</label><input class="input" type="date" name="tanggal" required></div><div class="field"><label>Keterangan</label><input class="input" name="keterangan" placeholder="Contoh: Hari Raya Idul Fitri"></div>`,
        actions: [{ label: 'Batal' }, { label: 'Simpan', cls: 'primary', run: async function (m) { const r = await API.post('libur.simpan', UI.formData(m)); if (!UI.hasil(r)) return false; await App.segarkanBoot(); self.render(); } }] });
    }
    const hl = t.closest('[data-hapus-libur]');
    if (hl && await UI.konfirmasi('Hapus hari libur?', Waktu.tgl(hl.dataset.hapusLibur, 'hari'), 'Hapus', 'danger solid')) { UI.hasil(await API.post('libur.hapus', { tanggal: hl.dataset.hapusLibur })); await App.segarkanBoot(); self.render(); }
  }
};
Admin.formLokasi = function (l, selesai) {
  const b = App.S.boot, baru = !l, k = b.konfig; l = l || { radius: k.RADIUS_DEFAULT, akurasi_maks: k.AKURASI_MAKS, status: 'Aktif', latitude: '', longitude: '', toleransi: '' };
  const au = App.S.me.role === 'admin_unit';
  UI.modal({ title: baru ? 'Tambah Lokasi Kerja' : 'Ubah ' + l.nama, size: 'lg', icon: 'map-pin', body: html`<div class="grid-2"><div>
      <div class="field"><label>Nama lokasi</label><input class="input" name="nama" value="${l.nama || ''}" placeholder="Contoh: Kantor Pusat Gedung A"></div>
      <div class="field"><label>Unit pemilik <small>kosong = semua unit</small></label><select class="input" name="unit_id" ${au ? 'disabled' : ''}>${opsiUnit(l.unit_id, '— Semua unit —')}</select></div>
      <div class="grid-2"><div class="field"><label>Latitude</label><input class="input" name="latitude" value="${l.latitude}" inputmode="decimal"></div><div class="field"><label>Longitude</label><input class="input" name="longitude" value="${l.longitude}" inputmode="decimal"></div></div>
      <button class="btn sm soft mb-12" type="button" id="posSaya">${ic('locate-fixed', 's16')}Gunakan lokasi saya sekarang</button>
      <div class="field"><label>Radius geofence <small id="rVal">${l.radius} m</small></label><input type="range" name="radius" min="${k.RADIUS_MIN}" max="${k.RADIUS_MAKS}" step="5" value="${l.radius}" style="width:100%"></div>
      <div class="grid-2"><div class="field"><label>Akurasi GPS maks (m)</label><input class="input" type="number" name="akurasi_maks" value="${l.akurasi_maks || k.AKURASI_MAKS}" min="5" max="300"></div><div class="field"><label>Toleransi telat (mnt)</label><input class="input" type="number" name="toleransi" value="${l.toleransi}" placeholder="ikut jadwal"></div></div>
      <div class="grid-2"><div class="field"><label>Jam operasional</label><input class="input" name="jam_kerja" value="${l.jam_kerja || ''}" placeholder="07:00-17:00"></div><div class="field"><label>Status</label><select class="input" name="status"><option ${l.status !== 'Nonaktif' ? 'selected' : ''}>Aktif</option><option ${l.status === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option></select></div></div>
      <div class="field"><label>Alamat / catatan</label><input class="input" name="alamat" value="${l.alamat || ''}"></div></div>
      <div><div class="map tall" id="mapPick"></div><p class="xs muted mt-8">Klik peta untuk memindahkan titik. Untuk gedung bertingkat/sinyal lemah, perbesar radius atau akurasi maksimum.</p></div></div>`,
    onOpen: function (m) {
      const f = function (n) { return $('[name=' + n + ']', m); };
      let L, peta, ling, titik;
      const gambar = function () {
        const la = Number(f('latitude').value), ln = Number(f('longitude').value), r = Number(f('radius').value);
        $('#rVal', m).textContent = r + ' m';
        if (!peta || !isFinite(la) || !isFinite(ln) || (!la && !ln)) return;
        if (ling) ling.remove(); if (titik) titik.remove();
        ling = L.circle([la, ln], { radius: r, color: '#1672df', fillOpacity: 0.15 }).addTo(peta);
        titik = L.marker([la, ln]).addTo(peta);
      };
      Lib.leaflet().then(function (lib) {
        L = lib; const el = $('#mapPick', m);
        peta = L.map(el); L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(peta);
        const la = Number(l.latitude), ln = Number(l.longitude);
        if (la || ln) peta.setView([la, ln], 17); else peta.setView([-2.5, 118], 5);
        peta.on('click', function (e) { f('latitude').value = e.latlng.lat.toFixed(7); f('longitude').value = e.latlng.lng.toFixed(7); gambar(); });
        gambar(); setTimeout(function () { peta.invalidateSize(); }, 250);
      });
      ['latitude', 'longitude', 'radius'].forEach(function (n) { f(n).addEventListener('input', gambar); });
      $('#posSaya', m).onclick = function () {
        if (!navigator.geolocation) return UI.toast('GPS tidak tersedia.', 'bad');
        navigator.geolocation.getCurrentPosition(function (p) { f('latitude').value = p.coords.latitude.toFixed(7); f('longitude').value = p.coords.longitude.toFixed(7); gambar(); if (peta) peta.setView([p.coords.latitude, p.coords.longitude], 18); UI.toast('Akurasi ±' + Math.round(p.coords.accuracy) + ' m', 'info'); },
          function (e) { UI.toast('Gagal membaca lokasi: ' + e.message, 'bad'); }, { enableHighAccuracy: true, timeout: 20000 });
      };
    },
    actions: [!baru && punya(R_PUSAT) ? { label: 'Nonaktifkan', cls: 'danger', run: async function () { const r = await API.post('lokasi.hapus', { lokasi_id: l.lokasi_id }); if (!UI.hasil(r)) return false; await App.segarkanBoot(); selesai(); } } : null, { label: 'Batal' },
      { label: 'Simpan Lokasi', cls: 'primary', ic: 'check', run: async function (m) { const d = UI.formData(m); if (au) d.unit_id = l.unit_id; if (!baru) d.lokasi_id = l.lokasi_id; const r = await API.post('lokasi.simpan', d, ['dashboard']); if (!UI.hasil(r)) return false; await App.segarkanBoot(); selesai(); } }].filter(Boolean) });
};
Admin.formJadwal = function (j, selesai) {
  const baru = !j; j = j || { hari_kerja: '1,2,3,4,5', jam_masuk: '08:00', jam_pulang: '16:00', toleransi: '' };
  const hk = String(j.hari_kerja).split(',');
  UI.modal({ title: baru ? 'Tambah Shift' : 'Ubah ' + j.nama_shift, size: 'sm', icon: 'calendar-clock', body: html`<div class="field"><label>Nama shift</label><input class="input" name="nama_shift" value="${j.nama_shift || ''}" placeholder="Shift Pagi"></div>
    <div class="grid-2"><div class="field"><label>Jam masuk</label><input class="input" type="time" name="jam_masuk" value="${j.jam_masuk}"></div><div class="field"><label>Jam pulang</label><input class="input" type="time" name="jam_pulang" value="${j.jam_pulang}"></div></div>
    <div class="field"><label>Hari kerja</label><div class="daychips">${[1, 2, 3, 4, 5, 6, 7].map(function (n) { return html`<label><input type="checkbox" name="hari_kerja" data-multi="1" value="${n}" ${hk.indexOf(String(n)) > -1 ? 'checked' : ''}><span>${NAMA_HARI_KERJA[n]}</span></label>`; })}</div></div>
    <div class="field"><label>Toleransi terlambat (menit) <small>kosong = default ${App.S.boot.konfig.TOLERANSI_DEFAULT}</small></label><input class="input" type="number" name="toleransi" value="${j.toleransi}" min="0" max="180"></div>
    <p class="xs muted">Jam pulang lebih kecil dari jam masuk = shift lintas tengah malam.</p>`,
    actions: [!baru && punya(R_PUSAT) ? { label: 'Nonaktifkan', cls: 'danger', run: async function () { const r = await API.post('jadwal.hapus', { jadwal_id: j.jadwal_id }); if (!UI.hasil(r)) return false; await App.segarkanBoot(); selesai(); } } : null, { label: 'Batal' },
      { label: 'Simpan', cls: 'primary', run: async function (m) { const d = UI.formData(m); d.hari_kerja = (d.hari_kerja || []).join(','); if (!baru) d.jadwal_id = j.jadwal_id; const r = await API.post('jadwal.simpan', d); if (!UI.hasil(r)) return false; await App.segarkanBoot(); selesai(); } }].filter(Boolean) });
};

// ------------------------------------------------------------------ LAPORAN & EKSPOR
Admin.V.laporan = {
  tampil: function (sec) {
    const self = this; self.sec = sec;
    const h = Waktu.hariIni();
    self.p = self.p || { dari: h.slice(0, 8) + '01', sampai: h, unit_id: Admin.f.unit, divisi: '', status_kerja: '' };
    self.sort = self.sort || { k: 'nama', d: 1 }; self.q = self.q || '';
    self.kerangka();
    const c = API.peek('laporan.get', self.p);
    if (c) self.render(c);
    self.muat();
    sec.onclick = function (e) { self.klik(e); };
    sec.oninput = debounce(function (e) { if (e.target.id === 'cariLap') { self.q = e.target.value; self.tabel(); } }, 200);
  },
  filter: function () { this.p.unit_id = Admin.f.unit; this.kerangka(); this.muat(); },
  kerangka: function () {
    const p = this.p, h = Waktu.hariIni();
    setHTML(this.sec, html`<div class="page-h"><div><span class="crumb">${ic('file-chart-column', 's14')}Laporan &amp; Ekspor</span><h1>Laporan Kehadiran</h1><p>Grafik dan tabel rekap per pegawai, unit, dan harian. Unduh sebagai Excel atau PDF.</p></div>
        <div class="row wrap"><button class="btn soft" data-ek="xlsx">${ic('file-spreadsheet')}Unduh Excel</button><button class="btn soft" data-ek="pdf">${ic('printer')}Unduh PDF</button></div></div>
      <div class="card"><div class="toolbar">
        <label class="lbl" style="gap:6px;align-items:center">Dari <input class="input sm" type="date" id="pDari" value="${p.dari}" max="${h}" style="width:auto"></label>
        <label class="lbl" style="gap:6px;align-items:center">Sampai <input class="input sm" type="date" id="pSampai" value="${p.sampai}" max="${h}" style="width:auto"></label>
        ${App.S.me.role !== 'admin_unit' ? html`<select class="input sm" id="pUnit" style="width:auto">${opsiUnit(p.unit_id, 'Semua unit')}</select>` : ''}
        <input class="input sm" id="pDiv" placeholder="Divisi" value="${p.divisi}" style="width:140px">
        <select class="input sm" id="pSk" style="width:auto"><option value="">Semua status</option>${STATUS_KERJA.map(function (s) { return html`<option ${p.status_kerja === s ? 'selected' : ''}>${s}</option>`; })}</select>
        <button class="btn sm primary" data-tampil>${ic('search', 's16')}Tampilkan</button></div>
        <div class="row wrap mt-8">${[['hari', 'Hari ini'], ['minggu', '7 hari'], ['bulan', 'Bulan ini'], ['lalu', 'Bulan lalu']].map(function (x) { return html`<button class="btn xs ghost" data-cepat="${x[0]}">${x[1]}</button>`; })}</div></div>
      <div id="lapIsi" class="mt-16">${UI.skeleton(3, 120)}</div>`);
  },
  muat: function () {
    const self = this, p = Object.assign({}, self.p);
    API.get('laporan.get', p).then(function (d) { if (Router.cur === 'laporan' && JSON.stringify(p) === JSON.stringify(self.p)) self.render(d); }).catch(function (e) { setHTML($('#lapIsi', self.sec), html`<div class="card">${UI.kosong(e.message, 'circle-alert')}</div>`); });
  },
  render: function (d) {
    this.data = d;
    const t = d.total, box = $('#lapIsi', this.sec); if (!box) return;
    setHTML(box, html`${d.belumDirekap ? html`<div class="card tint mb-12 small row">${ic('info')}${d.belumDirekap} hari dalam rentang sedang direkap ulang otomatis; angka dapat berubah beberapa menit lagi.</div>` : ''}
      <div class="kpis" style="margin-top:0">${kpi({ t: 'Kehadiran', ic: 'gauge', v: persen(t.persen), cls: 'ok', d: Waktu.tgl(d.dari, 'pendek') + ' – ' + Waktu.tgl(d.sampai, 'pendek') })}${kpi({ t: 'Total Hadir', ic: 'user-check', v: angka(t.hadir, 0), d: 'dari ' + angka(t.wajib, 0) + ' hari-orang wajib' })}
        ${kpi({ t: 'Terlambat', ic: 'alarm-clock', v: angka(t.terlambat, 0), cls: 'warn' })}${kpi({ t: 'Izin/Sakit/Cuti/DL', ic: 'tree-palm', v: angka(t.izin + t.sakit + t.cuti + t.dl, 0), d: t.izin + ' izin · ' + t.sakit + ' sakit · ' + t.cuti + ' cuti · ' + t.dl + ' DL' })}
        ${kpi({ t: 'Alpa', ic: 'user-x', v: angka(t.alpa, 0), cls: 'bad' })}${kpi({ t: 'Lembur', ic: 'briefcase', v: angka(t.lemburMenit / 60, 1), s: ' jam', d: t.pegawai + ' pegawai' })}</div>
      <div class="lap-charts mt-16"><div class="card"><div class="card-h"><h3>Persentase kehadiran harian</h3></div><div class="chart-box"><canvas id="cHarian"></canvas></div></div>
        <div class="card"><div class="card-h"><h3>Proporsi ketidakhadiran</h3></div><div class="chart-box"><canvas id="cProp"></canvas></div></div>
        <div class="card"><div class="card-h"><h3>Kehadiran per unit</h3></div><div class="chart-box"><canvas id="cUnit"></canvas></div></div>
        <div class="card"><div class="card-h"><h3>Tren keterlambatan</h3></div><div class="chart-box"><canvas id="cTelat"></canvas></div></div></div>
      <div class="card mt-16" style="padding:0"><div class="row between wrap" style="padding:14px 16px"><h3>Rekap per pegawai (${d.pegawai.length})</h3><div class="input-ic" style="min-width:240px">${ic('search')}<input class="input sm" id="cariLap" placeholder="Cari nama, NIP, unit…" value="${this.q}"></div></div>
        <div class="tbl-wrap" style="max-height:560px"><table class="tbl"><thead><tr id="thLap"></tr></thead><tbody id="tbLap"></tbody></table></div></div>`);
    this.tabel(); this.grafik(d);
  },
  KOL: [{ h: 'Nama', k: 'nama', w: 24 }, { h: 'NIP', k: 'nip', w: 20 }, { h: 'Unit', k: 'unit', w: 20 }, { h: 'Divisi', k: 'divisi', w: 14 }, { h: 'Wajib', k: 'wajib', n: 1 }, { h: 'Hadir', k: 'hadir', n: 1 }, { h: 'Terlambat', k: 'terlambat', n: 1 }, { h: 'Telat (mnt)', k: 'terlambatMenit', n: 1 },
    { h: 'Pulang Awal', k: 'pulangAwal', n: 1 }, { h: 'Izin', k: 'izin', n: 1 }, { h: 'Sakit', k: 'sakit', n: 1 }, { h: 'Cuti', k: 'cuti', n: 1 }, { h: 'DL', k: 'dl', n: 1 }, { h: 'Alpa', k: 'alpa', n: 1 }, { h: 'Lembur (mnt)', k: 'lemburMenit', n: 1 }, { h: '% Hadir', k: 'persen', n: 1 }],
  tabel: function () {
    const self = this, s = this.sort, q = this.q.toLowerCase();
    const rows = this.data.pegawai.filter(function (o) { return !q || (o.nama + ' ' + o.nip + ' ' + o.unit + ' ' + o.divisi).toLowerCase().indexOf(q) > -1; })
      .sort(function (a, b) { const x = a[s.k], y = b[s.k]; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * s.d; });
    setHTML($('#thLap', this.sec), html`${this.KOL.map(function (c) { return html`<th class="sort ${c.n ? 'num' : ''}" data-sort="${c.k}">${c.h}${s.k === c.k ? (s.d > 0 ? ' ▲' : ' ▼') : ''}</th>`; })}`);
    setHTML($('#tbLap', this.sec), rows.length ? html`${rows.map(function (o) { return html`<tr>${self.KOL.map(function (c) { const v = o[c.k]; return c.k === 'nama' ? html`<td><b>${v}</b></td>` : c.k === 'persen' ? html`<td class="num"><span class="score ${v >= 90 ? 'ok' : v >= 75 ? 'warn' : 'bad'}">${persen(v)}</span></td>` : html`<td class="${c.n ? 'num' : ''}">${v}</td>`; })}</tr>`; })}` : html`<tr><td colspan="16">${UI.kosong('Tidak ada data pada rentang ini.', 'file-text')}</td></tr>`);
    this.baris = rows;
  },
  grafik: function (d) {
    const sec = this.sec;
    Lib.chart().then(function (Chart) {
      ['harian', 'prop', 'unit', 'telat'].forEach(function (k) { if (Admin.charts[k]) Admin.charts[k].destroy(); });
      const lab = d.harian.map(function (h) { return Waktu.tgl(h.tanggal, 'tanpaTahun'); });
      const base = { maintainAspectRatio: false, plugins: { legend: { display: false } }, animation: { duration: 300 } };
      if ($('#cHarian', sec)) Admin.charts.harian = new Chart($('#cHarian', sec), { type: 'line', data: { labels: lab, datasets: [{ data: d.harian.map(function (h) { return h.persen; }), borderColor: '#006a35', backgroundColor: 'rgba(0,106,53,.12)', fill: true, tension: 0.35, pointRadius: 2 }] }, options: Object.assign({}, base, { scales: { y: { min: 0, max: 100, ticks: { callback: function (v) { return v + '%'; } } } } }) });
      if ($('#cProp', sec)) Admin.charts.prop = new Chart($('#cProp', sec), { type: 'doughnut', data: { labels: ['Izin', 'Sakit', 'Cuti', 'Dinas Luar', 'Alpa'], datasets: [{ data: [d.total.izin, d.total.sakit, d.total.cuti, d.total.dl, d.total.alpa], backgroundColor: ['#2f80ed', '#ff9f43', '#9b5de5', '#00b894', '#d63031'], borderColor: '#fff', borderWidth: 2 }] }, options: Object.assign({}, base, { cutout: '62%', plugins: { legend: { display: true, position: 'right' } } }) });
      if ($('#cUnit', sec)) Admin.charts.unit = new Chart($('#cUnit', sec), { type: 'bar', data: { labels: d.perUnit.map(function (u) { return u.nama; }), datasets: [{ data: d.perUnit.map(function (u) { return u.persen; }), backgroundColor: d.perUnit.map(function (u) { return u.persen >= 90 ? '#006a35' : '#ff9f43'; }), borderRadius: 8 }] }, options: Object.assign({}, base, { indexAxis: 'y', scales: { x: { min: 0, max: 100 } } }) });
      if ($('#cTelat', sec)) Admin.charts.telat = new Chart($('#cTelat', sec), { type: 'bar', data: { labels: lab, datasets: [{ data: d.harian.map(function (h) { return h.terlambat; }), backgroundColor: '#ff9f43', borderRadius: 6 }] }, options: Object.assign({}, base, { scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }) });
    }).catch(function () { });
  },
  klik: function (e) {
    const self = this, t = e.target, h = Waktu.hariIni();
    const so = t.closest('[data-sort]'); if (so) { self.sort = { k: so.dataset.sort, d: self.sort.k === so.dataset.sort ? -self.sort.d : 1 }; return self.tabel(); }
    const c = t.closest('[data-cepat]');
    if (c) {
      const v = c.dataset.cepat;
      if (v === 'hari') { self.p.dari = h; self.p.sampai = h; }
      if (v === 'minggu') { self.p.dari = Waktu.tambahHari(h, -6); self.p.sampai = h; }
      if (v === 'bulan') { self.p.dari = h.slice(0, 8) + '01'; self.p.sampai = h; }
      if (v === 'lalu') { const a = Waktu.tambahHari(h.slice(0, 8) + '01', -1); self.p.dari = a.slice(0, 8) + '01'; self.p.sampai = a; }
      self.kerangka(); return self.muat();
    }
    if (t.closest('[data-tampil]')) {
      self.p = { dari: $('#pDari', self.sec).value, sampai: $('#pSampai', self.sec).value, unit_id: $('#pUnit', self.sec) ? $('#pUnit', self.sec).value : Admin.f.unit, divisi: $('#pDiv', self.sec).value.trim(), status_kerja: $('#pSk', self.sec).value };
      setHTML($('#lapIsi', self.sec), UI.skeleton(3, 120)); return self.muat();
    }
    const ek = t.closest('[data-ek]');
    if (ek && self.data) {
      const d = self.data, nama = 'laporan-kehadiran-' + d.dari + '_' + d.sampai, sub = App.S.boot.konfig.NAMA_INSTANSI + ' · ' + Waktu.tgl(d.dari, 'pendek') + ' – ' + Waktu.tgl(d.sampai, 'pendek') + (d.unit ? ' · ' + namaUnit(d.unit) : '') + ' · Kehadiran ' + d.total.persen + '%';
      if (ek.dataset.ek === 'xlsx') Ekspor.excel(nama, [{ nama: 'Per Pegawai', kolom: self.KOL, rows: self.baris || d.pegawai },
        { nama: 'Harian', kolom: [{ h: 'Tanggal', k: 'tanggal', w: 12 }, { h: 'Wajib', k: 'wajib' }, { h: 'Hadir', k: 'hadir' }, { h: 'Terlambat', k: 'terlambat' }, { h: 'Izin/Sakit/Cuti', k: 'izin' }, { h: 'Alpa', k: 'alpa' }, { h: '% Hadir', k: 'persen' }], rows: d.harian },
        { nama: 'Per Unit', kolom: [{ h: 'Unit', k: 'nama', w: 26 }, { h: 'Wajib', k: 'wajib' }, { h: 'Hadir', k: 'hadir' }, { h: 'Terlambat', k: 'terlambat' }, { h: '% Hadir', k: 'persen' }], rows: d.perUnit }]);
      else Ekspor.pdf(nama, 'Laporan Kehadiran Pegawai', sub, self.KOL.filter(function (c) { return c.k !== 'divisi'; }), self.baris || d.pegawai);
    }
  }
};

// ------------------------------------------------------------------ PENGATURAN SISTEM
Admin.V.pengaturan = {
  tampil: function (sec, q) {
    const self = this; self.sec = sec;
    const sa = App.S.me.role === 'superadmin';
    self.tab = q.tab || self.tab || (sa ? 'konfig' : 'audit');
    if (!sa && ['konfig', 'keamanan', 'sistem', 'impor'].indexOf(self.tab) > -1) self.tab = 'audit';
    const tabs = (sa ? [['konfig', 'sliders-horizontal', 'Konfigurasi'], ['keamanan', 'shield', 'Keamanan'], ['sistem', 'server', 'Status Sistem']] : []).concat([['audit', 'history', 'Audit Log'], ['rekap', 'refresh-cw', 'Rekap Ulang']]).concat(sa ? [['impor', 'database', 'Impor Data']] : []);
    setHTML(sec, html`<div class="page-h"><div><span class="crumb">${ic('settings', 's14')}Pengaturan Sistem</span><h1>Pengaturan &amp; Pemeliharaan</h1><p>Parameter mesin wajah & liveness, keamanan, audit, dan migrasi data.</p></div></div>
      <div class="tabs">${tabs.map(function (x) { return html`<button data-tab="${x[0]}" class="${self.tab === x[0] ? 'on' : ''}">${ic(x[1], 's16')}${x[2]}</button>`; })}</div><div id="setIsi">${UI.skeleton(4, 80)}</div>`);
    sec.onclick = function (e) { const t = e.target.closest('[data-tab]'); if (t) { self.tab = t.dataset.tab; self.tampil(sec, {}); } };
    const box = $('#setIsi', sec);
    ({ konfig: self.konfig, keamanan: self.keamanan, sistem: self.sistem, audit: self.audit, rekap: self.rekap, impor: self.impor })[self.tab].call(self, box);
  },
  konfig: function (box) {
    const GRUP = [['Umum', ['NAMA_INSTANSI', 'ZONA_WAKTU', 'LABEL_ZONA', 'URL_APLIKASI']], ['Wajah & Liveness', ['MATCH_THRESHOLD', 'DETECTION_MIN', 'QUALITY_MIN', 'LIVENESS_THRESHOLD', 'LIVENESS_MIN', 'MAX_FACE_COUNT', 'JUMLAH_TANTANGAN', 'ENROLL_SAMPEL', 'ENROLL_AUTO_VERIFY']],
      ['Percobaan & Kecurangan', ['RETRY_LIMIT', 'KUNCI_MENIT', 'CEK_PERANGKAT', 'SELISIH_JAM_MAKS_MENIT', 'KECEPATAN_MAKS_KMJ', 'SESI_PEGAWAI_HARI', 'ADMIN_BOLEH_ABSEN']],
      ['GPS & Jadwal', ['RADIUS_DEFAULT', 'RADIUS_MIN', 'RADIUS_MAKS', 'AKURASI_MAKS', 'TOLERANSI_DEFAULT', 'JENDELA_MASUK_MENIT', 'LEMBUR_MIN_MENIT']],
      ['Notifikasi & Data', ['EMAIL_NOTIF', 'NOTIF_MENCURIGAKAN', 'PENGINGAT_AKTIF', 'PENGINGAT_JAM', 'FOTO_BUKTI', 'ARSIP_BULAN', 'POLLING_DETIK']]];
    API.get('konfig.get', {}).then(function (d) {
      const peta = {}; d.daftar.forEach(function (x) { peta[x.kunci] = x; });
      setHTML(box, html`<form id="fKonfig">${GRUP.map(function (g) { return html`<div class="card mb-12"><h3 class="mb-12">${g[0]}</h3><div class="grid-2">${g[1].filter(function (k) { return peta[k]; }).map(function (k) {
        const x = peta[k], ya = /^(ya|tidak)$/i.test(String(x.bawaan));
        return html`<div class="field"><label>${k.replace(/_/g, ' ')} <small>bawaan: ${x.bawaan === '' ? '–' : x.bawaan}</small></label>${ya ? html`<select class="input" name="${k}"><option ${/^ya$/i.test(x.nilai) ? 'selected' : ''}>ya</option><option ${/^tidak$/i.test(x.nilai) ? 'selected' : ''}>tidak</option></select>` : html`<input class="input" name="${k}" value="${x.nilai}" ${typeof x.bawaan === 'number' ? raw('type="number" step="any" min="0"') : ''}>`}<span class="hint">${x.keterangan}</span></div>`; })}</div></div>`; })}
        <div class="card row wrap between"><span class="small muted">Spreadsheet: ${d.sistem.spreadsheet ? html`<a href="${d.sistem.spreadsheet}" target="_blank" rel="noopener">buka ${ic('external-link', 's14')}</a>` : '-'} · Folder Drive: ${d.sistem.folder ? html`<a href="${d.sistem.folder}" target="_blank" rel="noopener">buka ${ic('external-link', 's14')}</a>` : '-'}</span><button class="btn primary" type="submit">${ic('check')}Simpan Konfigurasi</button></div></form>`);
      $('#fKonfig', box).onsubmit = async function (e) {
        e.preventDefault();
        const v = UI.formData(e.target), ubah = {};
        Object.keys(v).forEach(function (k) { if (String(v[k]) !== String(peta[k].nilai)) ubah[k] = v[k]; });
        if (!Object.keys(ubah).length) return UI.toast('Tidak ada perubahan.', 'info');
        await UI.tombol(e.submitter, async function () { const r = await API.post('konfig.simpan', { nilai: ubah }, ['konfig', 'dashboard']); if (UI.hasil(r)) await App.segarkanBoot(); });
      };
    }).catch(function (e) { setHTML(box, UI.kosong(e.message, 'circle-alert')); });
  },
  keamanan: function (box) {
    setHTML(box, html`<div class="grid-dash"><div class="card"><h3>Rotasi kredensial akses darurat</h3><p class="small muted">Akses darurat dipakai bila Super Admin terkunci. Kredensial disimpan sebagai hash di Script Properties. Rotasi setelah dipakai pertama kali.</p>
        <form id="fDar"><div class="field"><label>Nama pengguna</label><input class="input" name="username" value="darurat"></div><div class="field"><label>Kata sandi baru <small>≥ 12 karakter, huruf + angka</small></label><input class="input" type="password" name="baru" autocomplete="new-password"></div><button class="btn primary" type="submit">${ic('key-round')}Simpan &amp; Cabut Sesi Darurat</button></form></div>
      <div class="card"><h3>Prinsip keamanan aplikasi ini</h3><ul class="small" style="padding-left:18px;color:var(--muted-2)"><li>Rahasia (secret sesi, pepper sandi, kunci enkripsi template wajah, sandi darurat) <b>hanya</b> di Script Properties.</li><li>Sandi pengguna disimpan sebagai hash + salt + pepper.</li><li>Token sesi HMAC dikirim di body POST, bisa dicabut per akun.</li><li>Folder Drive foto bersifat privat dan hanya diakses lewat API.</li><li>Jangan menambah editor proyek Apps Script sembarangan & jangan bagikan spreadsheet database.</li></ul>
        <button class="btn danger mt-12" id="keluarSemua">${ic('log-out')}Keluar dari semua perangkat saya</button></div></div>`);
    $('#fDar', box).onsubmit = async function (e) { e.preventDefault(); const d = UI.formData(e.target); await UI.tombol(e.submitter, async function () { if (UI.hasil(await API.post('auth.rotasiDarurat', d))) e.target.reset(); }); };
    $('#keluarSemua', box).onclick = async function () { if (await UI.konfirmasi('Keluar dari semua perangkat?', 'Termasuk perangkat ini.', 'Keluar', 'danger solid')) { await API.post('auth.keluarSemua', {}); App.keluar('Semua perangkat dikeluarkan.'); } };
  },
  sistem: function (box) {
    const self = this;
    API.get('sistem.status', {}).then(function (d) {
      setHTML(box, html`<div class="kpis" style="margin-top:0">${kpi({ t: 'Versi backend', ic: 'server', v: d.versi })}${kpi({ t: 'Antrean foto', ic: 'image', v: d.antrean.foto })}${kpi({ t: 'Antrean email', ic: 'mail', v: d.antrean.notif })}${kpi({ t: 'Hari perlu rekap', ic: 'refresh-cw', v: d.antrean.rekapKotor })}${kpi({ t: 'Kuota email tersisa', ic: 'send', v: d.kuotaEmail })}${kpi({ t: 'Total sel sheet', ic: 'database', v: angka(d.sel / 1e6, 2), s: ' jt / 10 jt', cls: d.sel > 7e6 ? 'bad' : '' })}</div>
        <div class="grid-dash"><div class="card"><h3 class="mb-12">Jumlah baris data</h3><dl class="kv">${Object.keys(d.baris).map(function (k) { return html`<dt>${k}</dt><dd>${angka(d.baris[k], 0)}</dd>`; })}</dl>
          <h3 class="mt-16 mb-8">Pemicu terjadwal</h3>${d.pemicu.length ? d.pemicu.map(function (t) { return html`<div class="small">${ic('timer', 's14')} ${t.fungsi}</div>`; }) : html`<p class="err">Tidak ada pemicu — jalankan setupAppEnvironment().</p>`}
          <dl class="kv mt-12 small"><dt>Rekap tersimpan s.d.</dt><dd>${d.rekapSampai || '-'}</dd><dt>Antrean terakhir</dt><dd>${d.terakhirAntrean ? Waktu.waktuIso(d.terakhirAntrean) : '-'}</dd><dt>Pemicu malam terakhir</dt><dd>${d.terakhirMalam ? Waktu.waktuIso(d.terakhirMalam) : '-'}</dd></dl></div>
        <div class="card"><h3 class="mb-12">Rahasia di Script Properties</h3>${Object.keys(d.rahasia).map(function (k) { return html`<div class="row between small" style="padding:6px 0"><span class="code">${k}</span>${d.rahasia[k] ? html`<span class="chip ok">Ada</span>` : html`<span class="chip bad">Belum ada</span>`}</div>`; })}
          <p class="xs muted mt-8">Nilainya tidak pernah ditampilkan. Ubah lewat Apps Script → Setelan proyek → Properti skrip.</p>
          <div class="col mt-16"><button class="btn soft" data-s="antrean">${ic('send')}Jalankan antrean sekarang</button><button class="btn ghost" data-s="arsip">${ic('database')}Arsipkan absensi lama (≥ ${App.S.boot.konfig.ARSIP_BULAN || 3} bln)</button></div></div></div>`);
      box.onclick = async function (e) {
        const b = e.target.closest('[data-s]'); if (!b) return;
        if (b.dataset.s === 'arsip' && !await UI.konfirmasi('Arsipkan absensi lama?', 'Baris Absensi lama dipindah ke spreadsheet arsip per tahun. Rekap & laporan tetap utuh.', 'Arsipkan')) return;
        await UI.tombol(b, async function () { UI.hasil(await API.post(b.dataset.s === 'arsip' ? 'sistem.arsip' : 'sistem.antrean', {})); self.sistem(box); });
      };
    }).catch(function (e) { setHTML(box, UI.kosong(e.message, 'circle-alert')); });
  },
  audit: function (box) {
    let data = [];
    const tulis = function (q) {
      q = (q || '').toLowerCase();
      const r = data.filter(function (a) { return !q || (a.user + ' ' + a.aksi + ' ' + a.detail).toLowerCase().indexOf(q) > -1; }).slice(0, 400);
      setHTML($('#tbAud', box), html`${r.map(function (a) { return html`<tr><td class="small num">${Waktu.waktuIso(a.waktu)}</td><td class="small">${a.user}</td><td><span class="chip info">${a.aksi}</span></td><td class="small" style="max-width:520px">${a.detail}</td></tr>`; })}`);
    };
    setHTML(box, html`<div class="card" style="padding:0"><div class="row between wrap" style="padding:14px 16px"><h3>Audit Log (terbaru)</h3><div class="row"><div class="input-ic">${ic('search')}<input class="input sm" id="qAud" placeholder="Cari pengguna/aksi…"></div><button class="btn sm soft" id="ekAud">${ic('download', 's16')}CSV</button></div></div>
      <div class="tbl-wrap" style="max-height:620px"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Detail</th></tr></thead><tbody id="tbAud"><tr><td colspan="4">${UI.skeleton(4, 40)}</td></tr></tbody></table></div></div>`);
    API.get('audit.list', { batas: 1000 }).then(function (d) { data = d; tulis(''); }).catch(function (e) { UI.toast(e.message, 'bad'); });
    $('#qAud', box).oninput = debounce(function (e) { tulis(e.target.value); }, 200);
    $('#ekAud', box).onclick = function () { Ekspor.csv('audit-log', [{ h: 'Waktu', k: 'waktu' }, { h: 'Pengguna', k: 'user' }, { h: 'Aksi', k: 'aksi' }, { h: 'Detail', k: 'detail' }], data); };
  },
  rekap: function (box) {
    const h = Waktu.hariIni();
    setHTML(box, html`<div class="card" style="max-width:640px"><h3>Rekap ulang kehadiran</h3><p class="small muted">Gunakan setelah mengubah jadwal, hari libur, atau mengimpor data lama. Rekap harian juga berjalan otomatis tiap malam.</p>
      <div class="grid-2"><div class="field"><label>Dari</label><input class="input" type="date" id="rDari" value="${Waktu.tambahHari(h, -7)}" max="${Waktu.tambahHari(h, -1)}"></div><div class="field"><label>Sampai</label><input class="input" type="date" id="rSampai" value="${Waktu.tambahHari(h, -1)}" max="${Waktu.tambahHari(h, -1)}"></div></div>
      <button class="btn primary" id="rJalan">${ic('refresh-cw')}Rekap Ulang</button></div>`);
    $('#rJalan', box).onclick = function (e) { UI.tombol(e.currentTarget, async function () { UI.hasil(await API.post('sistem.rekap', { dari: $('#rDari', box).value, sampai: $('#rSampai', box).value }, ['laporan'])); }); };
  },
  impor: function (box) {
    const SH = [['Unit', true], ['Jadwal', true], ['LokasiKerja', true], ['HariLibur', true], ['Konfigurasi', false], ['Pegawai', true], ['Cuti_Izin', true], ['Koreksi', true], ['Absensi', false], ['RekapHarian', false]];
    setHTML(box, html`<div class="grid-dash"><div class="card"><h3>Impor data dari spreadsheet lama</h3><p class="small muted">Spreadsheet sumber hanya <b>dibaca</b>. Kolom dicocokkan berdasarkan nama header (mendukung alias seperti "Nama Lengkap", "E-mail", "NIP", "Unit Kerja"). Aman diulang: data yang sama tidak dobel.</p>
        <div class="field"><label>URL atau ID spreadsheet lama</label><input class="input" id="mSrc" placeholder="https://docs.google.com/spreadsheets/d/…"></div>
        <div class="field"><label>Sheet yang diimpor</label><div class="daychips">${SH.map(function (s) { return html`<label><input type="checkbox" value="${s[0]}" data-sh ${s[1] ? 'checked' : ''}><span>${s[0]}</span></label>`; })}</div><span class="hint">Absensi & RekapHarian default mati (data besar); impor bertahap bila perlu.</span></div>
        <label class="check"><input type="checkbox" id="mTimpa"> Timpa data yang sudah ada (nama, unit, jadwal, dll.)</label>
        <div class="row mt-16"><button class="btn soft" id="mPindai">${ic('scan-line')}Pindai (Dry-run)</button><button class="btn primary" id="mJalan">${ic('upload')}Jalankan Import</button></div></div>
      <div class="card"><h3>Hasil</h3><div id="mHasil" class="mt-8">${UI.kosong('Belum dijalankan.', 'database')}</div></div></div>
      <div class="card mt-16 small muted"><b style="color:var(--ink)">Cutover:</b> Pindai → Jalankan Import → periksa data → tepat sebelum pindah, jalankan Import sekali lagi (delta sync) → umumkan alamat baru. Kata sandi & template wajah tidak ikut pindah karena dienkripsi kunci app lama: pegawai baru mendapat sandi awal & perlu merekam wajah.</div>`);
    const jalan = async function (dry, btn) {
      const d = { source: $('#mSrc', box).value.trim(), sheets: $$('[data-sh]', box).filter(function (x) { return x.checked; }).map(function (x) { return x.value; }), overwrite: $('#mTimpa', box).checked, dryRun: dry };
      if (!d.source) return UI.toast('Isi URL/ID spreadsheet lama.', 'warn');
      if (!dry && !await UI.konfirmasi('Jalankan import?', 'Data akan ditulis ke database app ini. Proses aman diulang.', 'Jalankan')) return;
      await UI.tombol(btn, async function () {
        const r = await API.post('migrasi.import', d, dry ? null : ['pegawai.list', 'dashboard', 'laporan']);
        if (!r.success) return UI.toast(r.message, 'bad');
        const x = r.data;
        setHTML($('#mHasil', box), html`<p class="small"><b>${x.dryRun ? 'Dry-run' : 'Selesai'}</b> · sumber: ${x.source.name}</p><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Data</th><th class="num">Di app lama</th><th class="num">Ditambah</th><th class="num">Diperbarui</th><th class="num">Dilewati</th></tr></thead><tbody>
          ${Object.keys(x.report).map(function (k) { const v = x.report[k]; return html`<tr><td>${k}${v.catatan ? html`<div class="xs muted">${v.catatan}</div>` : ''}</td><td class="num">${v.source}</td><td class="num">${v.inserted}</td><td class="num">${v.updated}</td><td class="num">${v.skipped}</td></tr>`; })}</tbody></table></div>
          ${x.warnings.length ? html`<div class="card tint mt-12 small">${x.warnings.map(function (w) { return html`<div>• ${w}</div>`; })}</div>` : ''}
          ${x.kredensial.length ? html`<button class="btn sm primary mt-12" id="mKred">${ic('download', 's16')}Unduh sandi awal (${x.kredensial.length})</button>` : ''}`);
        const k = $('#mKred', box); if (k) k.onclick = function () { Ekspor.csv('sandi-awal-migrasi', [{ h: 'ID', k: 'employee_id' }, { h: 'Nama', k: 'nama' }, { h: 'Email', k: 'email' }, { h: 'Sandi Awal', k: 'sandi_awal' }], x.kredensial); };
        if (!x.dryRun) App.segarkanBoot();
      });
    };
    $('#mPindai', box).onclick = function (e) { jalan(true, e.currentTarget); };
    $('#mJalan', box).onclick = function (e) { jalan(false, e.currentTarget); };
  }
};
