/* export.js — Unduh Excel (SheetJS, dimuat dari CDN resmi saat dibutuhkan; cadangan CSV) dan PDF (jsPDF + AutoTable). */
'use strict';
const Ekspor = {
  /** sheets: [{ nama, kolom: [{ h, k, w, f(row) }], rows }] */
  excel: async function (namaFile, sheets) {
    try {
      const XLSX = await Lib.xlsx();
      const wb = XLSX.utils.book_new();
      sheets.forEach(function (s) {
        const aoa = [s.kolom.map(function (c) { return c.h; })].concat(s.rows.map(function (r) { return s.kolom.map(function (c) { const v = c.f ? c.f(r) : r[c.k]; return v == null ? '' : v; }); }));
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = s.kolom.map(function (c) { return { wch: c.w || Math.max(10, String(c.h).length + 2) }; });
        XLSX.utils.book_append_sheet(wb, ws, String(s.nama).slice(0, 31));
      });
      XLSX.writeFile(wb, namaFile + '.xlsx');
      UI.toast('Berkas Excel diunduh.', 'ok');
    } catch (e) {
      UI.toast('Excel tidak tersedia (' + e.message + '). Mengunduh CSV sebagai gantinya.', 'warn');
      Ekspor.csv(namaFile, sheets[0].kolom, sheets[0].rows);
    }
  },
  csv: function (namaFile, kolom, rows) {
    const q = function (v) { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[";\n,]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    const teks = [kolom.map(function (c) { return q(c.h); }).join(';')].concat(rows.map(function (r) { return kolom.map(function (c) { return q(c.f ? c.f(r) : r[c.k]); }).join(';'); })).join('\r\n');
    Ekspor.unduh(new Blob(['﻿' + teks], { type: 'text/csv;charset=utf-8' }), namaFile + '.csv');
  },
  pdf: async function (namaFile, judul, sub, kolom, rows, opt) {
    try {
      const j = await Lib.pdf();
      const doc = new j.jsPDF({ orientation: (opt && opt.potret) ? 'portrait' : 'landscape', unit: 'pt', format: 'a4' });
      doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(17, 28, 45); doc.text(judul, 36, 40);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(100, 116, 139);
      doc.text(sub || '', 36, 56);
      doc.autoTable({
        startY: 68, head: [kolom.map(function (c) { return c.h; })], body: rows.map(function (r) { return kolom.map(function (c) { const v = c.f ? c.f(r) : r[c.k]; return v == null ? '' : String(v); }); }),
        styles: { fontSize: 8, cellPadding: 4, lineColor: [226, 232, 240], lineWidth: 0.4 }, headStyles: { fillColor: [0, 90, 182], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [246, 249, 252] }, margin: { left: 36, right: 36 },
        didDrawPage: function () { const n = doc.internal.getNumberOfPages(); doc.setFontSize(8); doc.setTextColor(148, 163, 184); doc.text('Dicetak ' + Waktu.tgl(Waktu.hariIni(), 'pendek') + ' ' + Waktu.jam(Waktu.now()) + ' · Halaman ' + n, 36, doc.internal.pageSize.getHeight() - 20); }
      });
      doc.save(namaFile + '.pdf');
      UI.toast('Berkas PDF diunduh.', 'ok');
    } catch (e) { UI.toast('Gagal membuat PDF: ' + e.message, 'bad'); }
  },
  unduh: function (blob, nama) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); },
  /** Baca .xlsx/.csv menjadi array objek (baris pertama = header). */
  baca: async function (file) {
    if (/\.csv$/i.test(file.name)) {
      const t = (await file.text()).replace(/^﻿/, '');
      const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
      const baris = t.split(/\r?\n/).filter(function (x) { return x.trim(); }).map(function (l) {
        const out = []; let cur = '', q = false;
        for (let i = 0; i < l.length; i++) { const c = l[i]; if (c === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if (c === sep && !q) { out.push(cur); cur = ''; } else cur += c; }
        out.push(cur); return out;
      });
      const h = baris[0].map(function (x) { return x.trim(); });
      return baris.slice(1).map(function (r) { const o = {}; h.forEach(function (k, i) { o[k] = (r[i] || '').trim(); }); return o; });
    }
    const XLSX = await Lib.xlsx();
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { defval: '', raw: false, dateNF: 'yyyy-mm-dd' });
  }
};
