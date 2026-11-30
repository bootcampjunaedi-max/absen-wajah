/* app.js — Titik awal aplikasi: pulihkan sesi (buka instan dari cache), layar masuk, lupa sandi, akses darurat (#/darurat),
   ganti sandi wajib, pilihan mode Pegawai/Admin, dan keluar. */
'use strict';

App.simpanSesi = function (token, exp, boot) {
  App.S.token = token; App.S.boot = boot; App.S.me = boot.me;
  Store.set('sesi', { token: token, exp: exp, boot: boot });
};
App.segarkanBoot = async function () {
  const r = await API.req('auth.boot', {});
  if (r && r.success) { const s = Store.get('sesi') || {}; App.simpanSesi(App.S.token, s.exp, r.data); }
  return r;
};
App.setMode = function (mode) {
  const b = App.S.boot;
  if (mode === 'pegawai' && b.me.role !== 'pegawai' && !b.bolehAbsen) mode = 'admin';
  if (b.me.role === 'pegawai') mode = 'pegawai';
  App.S.mode = mode; Store.set('mode', mode);
  Router.reset(); Geo.berhenti();
  if (mode === 'pegawai') { Pegawai.shell(); if (!/^#\/(beranda|riwayat|jadwal|koreksi|profil|wajah|absen)/.test(location.hash)) location.hash = '#/beranda'; }
  else { Admin.shell(); if (!/^#\/(dashboard|pegawai|log|pengajuan|lokasi|laporan|pengaturan)/.test(location.hash)) location.hash = '#/' + App.navSaatIni()[0]; }
  document.title = (mode === 'pegawai' ? 'Absensi' : 'Portal Admin') + ' · ' + (b.konfig.NAMA_INSTANSI || CFG.NAMA_APLIKASI);
  Router.render();
};
App.masuk = function (boot) {
  const mode = boot.me.role === 'pegawai' ? 'pegawai' : (Store.get('mode') === 'pegawai' && boot.bolehAbsen ? 'pegawai' : 'admin');
  App.setMode(mode);
  if (boot.me.wajib_ganti) setTimeout(function () { App.gantiSandi(true); }, 300);
};
App.keluar = function (pesan) {
  App.S.token = null; App.S.me = null; App.S.boot = null;
  Store.del('sesi'); Store.bersihkanCache(); API._mem = {};
  Geo.berhenti(); Router.reset();
  $$('.overlay,.drawer-wrap,.menu-pop,.scrim').forEach(function (x) { x.remove(); });
  location.hash = '';
  App.layarMasuk();
  if (pesan) UI.toast(pesan, 'info');
};

// ------------------------------------------------------------------ LAYAR MASUK
App.layarMasuk = function (darurat) {
  const ingat = Store.get('ingatId', '');
  const instansi = Store.get('instansi', '') || 'Sistem Presensi Biometrik';
  setHTML($('#app'), html`<div class="login"><div class="login-box">
    <div class="logo-bulat">${ic('scan-face', 's40')}<span class="on"></span></div>
    <h1>${CFG.NAMA_APLIKASI || 'Sistem Absensi Pegawai'}</h1>
    <div class="org">${instansi}</div>
    <div class="welcome">${ic(darurat ? 'shield-alert' : 'fingerprint', 's24')}<span>${darurat ? 'Akses darurat — hanya untuk pemulihan sistem' : 'Selamat Datang! Masuk untuk mulai presensi kerja Anda'}</span></div>
    <form class="card" id="fLogin" style="padding:22px" novalidate>
      ${!API.siap() ? html`<div class="card tint mb-12 small" style="color:var(--red-ink)">${ic('circle-alert', 's16')} Konfigurasi belum lengkap: isi <b>GAS_URL</b> di <span class="code">js/config.js</span> dengan URL /exec Apps Script.</div>` : ''}
      <div class="field"><label>${darurat ? 'Nama pengguna darurat' : 'Email atau NIP Pegawai'} <small>Wajib diisi</small></label><div class="input-ic">${ic(darurat ? 'shield' : 'id-card')}<input class="input" name="id" autocomplete="username" value="${darurat ? 'darurat' : ingat}" placeholder="${darurat ? 'darurat' : 'nama@instansi.go.id'}" required></div></div>
      <div class="field"><label>Kata Sandi <small>Min. 8 karakter</small></label><div class="input-ic">${ic('lock')}<input class="input" type="password" name="password" autocomplete="current-password" required style="padding-right:46px"><span class="suffix"><button type="button" class="btn-ico" id="lihat" aria-label="Tampilkan sandi">${ic('eye')}</button></span></div></div>
      ${darurat ? '' : html`<div class="row between mb-12"><label class="check"><input type="checkbox" name="ingat" ${ingat ? 'checked' : ''}> Ingat saya</label><a href="#" id="lupa" class="semi">Lupa Kata Sandi?</a></div>`}
      <div class="err mb-8 hide" id="errLogin"></div>
      <button class="btn primary lg block" type="submit">${darurat ? 'Masuk Darurat' : 'Masuk ke Sistem'} ${ic('arrow-right')}</button>
      ${App.demo && !darurat ? html`<div class="card tint mt-16 row" style="padding:10px"><span class="ic-bulat" style="background:var(--orange);color:#fff">${ic('shield-check')}</span><div class="grow"><div class="xs muted">Akun Uji Coba (demo):</div><select class="input sm" id="demoAkun">${(App.demoAkun || []).map(function (a) { return html`<option value="${a.id}|${a.pw}">${a.label}</option>`; })}</select></div><button class="btn sm" type="button" id="isiDemo" style="background:#fff">Isi Otomatis</button></div>` : ''}
      ${darurat ? html`<a href="#" class="btn ghost block mt-8" id="kembaliLogin">Kembali ke login biasa</a>` : ''}
    </form>
    <div class="login-foot"><span class="row gap-6">${ic('shield-check', 's16')}Dilindungi oleh Validasi Biometrik &amp; Geofence GPS</span><span class="xs muted">Versi ${App.versi} • Hubungi Admin HR bila mengalami kendala</span></div>
  </div></div>`);
  const f = $('#fLogin');
  $('#lihat').onclick = function () { const p = f.password; p.type = p.type === 'password' ? 'text' : 'password'; };
  if ($('#lupa')) $('#lupa').onclick = function (e) { e.preventDefault(); App.lupaSandi(f.id.value); };
  if ($('#kembaliLogin')) $('#kembaliLogin').onclick = function (e) { e.preventDefault(); location.hash = ''; App.layarMasuk(false); };
  if ($('#isiDemo')) $('#isiDemo').onclick = function () { const v = $('#demoAkun').value.split('|'); f.id.value = v[0]; f.password.value = v[1]; };
  f.onsubmit = async function (e) {
    e.preventDefault();
    const err = $('#errLogin'), d = UI.formData(f), btn = f.querySelector('[type=submit]');
    err.classList.add('hide');
    if (!d.id || !d.password) { err.textContent = 'Isi ' + (darurat ? 'nama pengguna' : 'email/NIP') + ' dan kata sandi.'; err.classList.remove('hide'); return; }
    await UI.tombol(btn, async function () {
      const res = darurat ? await API.req('auth.darurat', { username: d.id, password: d.password }) : await API.req('auth.login', { id: d.id, password: d.password, ingat: !!d.ingat });
      if (!res.success) { err.textContent = res.message; err.classList.remove('hide'); return; }
      if (!darurat) Store.set('ingatId', d.ingat ? d.id : '');
      Store.set('instansi', res.data.boot.konfig.NAMA_INSTANSI || '');
      App.simpanSesi(res.data.token, res.data.exp, res.data.boot);
      UI.toast(res.message || 'Berhasil masuk.', 'ok');
      App.masuk(res.data.boot);
    });
  };
  setTimeout(function () { (f.id.value ? f.password : f.id).focus(); }, 50);
};

App.lupaSandi = function (idAwal) {
  let tahap = 1, id = idAwal || '';
  const isi = function () {
    return tahap === 1 ? html`<p class="small muted">Masukkan email atau NIP. Kode 6 digit akan dikirim ke email terdaftar (berlaku 15 menit).</p><div class="field"><label>Email / NIP</label><input class="input" id="lId" value="${id}"></div>`
      : html`<p class="small muted">Periksa email (termasuk folder spam), lalu masukkan kode dan sandi baru.</p><div class="field"><label>Kode 6 digit</label><input class="input" id="lKode" inputmode="numeric" maxlength="6"></div><div class="field"><label>Sandi baru <small>min. 8, huruf + angka</small></label><input class="input" type="password" id="lBaru" autocomplete="new-password"></div>`;
  };
  UI.modal({ title: 'Lupa kata sandi', size: 'sm', icon: 'key-round', body: isi(), actions: [{ label: 'Tutup' }, { label: 'Lanjut', cls: 'primary', run: async function (m) {
    if (tahap === 1) {
      id = $('#lId', m).value.trim(); if (!id) { UI.toast('Isi email atau NIP.', 'warn'); return false; }
      const r = await API.req('auth.lupa', { id: id }); UI.toast(r.message, r.success ? 'info' : 'bad');
      if (r.success) { tahap = 2; setHTML($('.modal-b', m), isi()); }
      return false;
    }
    const r = await API.req('auth.reset', { id: id, kode: $('#lKode', m).value.trim(), baru: $('#lBaru', m).value });
    if (!UI.hasil(r)) return false;
  } }] });
};

App.gantiSandi = function (wajib) {
  UI.modal({ title: wajib ? 'Ganti kata sandi awal' : 'Ganti kata sandi', size: 'sm', icon: 'key-round', dismiss: !wajib,
    body: html`${wajib ? html`<p class="small muted">Demi keamanan, ganti sandi awal Anda sebelum melanjutkan.</p>` : ''}<div class="field"><label>Sandi saat ini</label><input class="input" type="password" id="gLama" autocomplete="current-password"></div>
      <div class="field"><label>Sandi baru <small>min. 8, huruf + angka</small></label><input class="input" type="password" id="gBaru" autocomplete="new-password"></div><div class="field"><label>Ulangi sandi baru</label><input class="input" type="password" id="gUlang" autocomplete="new-password"></div>`,
    actions: (wajib ? [] : [{ label: 'Batal' }]).concat([{ label: 'Simpan Sandi', cls: 'primary', run: async function (m) {
      const baru = $('#gBaru', m).value;
      if (baru !== $('#gUlang', m).value) { UI.toast('Ulangi sandi baru tidak sama.', 'warn'); return false; }
      const s = Store.get('sesi') || {};
      const r = await API.req('auth.gantiSandi', { lama: $('#gLama', m).value, baru: baru, ingat: s.exp && s.exp - Date.now() > 2 * 86400000 ? 1 : 0 });
      if (!UI.hasil(r)) return false;
      App.S.boot.me.wajib_ganti = false;
      App.simpanSesi(r.data.token, r.data.exp, App.S.boot);
    } }]) });
};

// ------------------------------------------------------------------ MULAI
App.versi = '1.0.0';
App.mulai = function () {
  if (location.hash === '#/darurat' || location.hash === '#darurat') return App.layarMasuk(true);
  const s = Store.get('sesi');
  if (s && s.token && s.exp > Date.now() && s.boot) {
    App.S.token = s.token; App.S.boot = s.boot; App.S.me = s.boot.me;
    App.masuk(s.boot);                                   // tampil instan dari cache
    API.req('auth.boot', {}).then(function (r) {         // segarkan di latar
      if (r && r.success) {
        const peranBerubah = r.data.me.role !== s.boot.me.role;
        App.simpanSesi(s.token, s.exp, r.data);
        if (peranBerubah) App.masuk(r.data);
      }
    }).catch(function () { /* offline: tetap pakai cache */ });
    return;
  }
  App.layarMasuk(false);
};
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && App.S.token && Router.cur) App.emit('kembali'); });
window.addEventListener('online', function () { UI.toast('Kembali online.', 'ok', 1800); });
window.addEventListener('offline', function () { UI.toast('Koneksi terputus. Data terakhir tetap ditampilkan.', 'warn'); });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', App.mulai); else App.mulai();
