// Archivos que salen del armado: planilla para firmar (PDF y Excel) y tramos para RRHH (Excel). Las librerías se bajan recién al usarlas.
window.Archivos = (() => {
  const S = Semanas, puestas = {}, ENC = 'DLMMJVS', NOTA = ['ROSA TURNO MAÑANA', 'VERDE REALIZA HORAS', 'CELESTE TURNO TARDE'];
  const lib = u => puestas[u] ||= new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'lib/' + u; s.onload = ok; s.onerror = () => { delete puestas[u]; mal(new Error('No se pudo cargar ' + u)); }; document.head.appendChild(s); });
  const celda = (d, p, i) => [S.texto(d, p, i), S.detalle(d, p, i)].filter(Boolean).join('\n'); // horario y, debajo, las horas crédito o débito
  const FONDO = { franco: 'BFBFBF', vacas: 'FFFF00', feriado: 'FF7C80', otro: 'FCE4D6' }; // los horarios van en blanco, como en la planilla
  const fechas = d => [0, 1, 2, 3, 4, 5, 6].map(i => S.mas(d, i)), utc = f => new Date(f + 'T00:00Z');
  const rango = (d, x = '-') => S.larga(d, x) + ' al ' + S.larga(S.mas(d, 6), x);

  async function planillaExcel(d) { // mismas filas y columnas que "Planilla rotacion para firmar", así la sigue leyendo el script de precarga
    await lib('exceljs.min.js'); const wb = new ExcelJS.Workbook(), c = S.corta(d).replace('/', '.'), z = S.corta(S.mas(d, 6)).replace('/', '.');
    const w = wb.addWorksheet(`PLANIF ${c} AL ${z}`, { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:2', margins: { left: .3, right: .3, top: .4, bottom: .4, header: .2, footer: .2 } }, views: [{ state: 'frozen', xSplit: 2, ySplit: 2 }] });
    [6, 36, 13, 13, 13, 13, 13, 13, 13, 24].forEach((n, i) => w.getColumn(i + 1).width = n);
    const lin = s => ({ top: { style: s }, left: { style: s }, bottom: { style: s }, right: { style: s } }), pinta = a => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + a } });
    const fila = (v, alto, f) => { const r = w.addRow(v); r.height = alto; for (let i = 1; i <= 10; i++) { const k = r.getCell(i); k.font = { name: 'Calibri', size: 10 }; k.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; k.border = lin('thin'); f?.(k, i); } return r; };
    const cab = (k, i) => { k.font = { name: 'Calibri', size: 10, bold: true }; k.fill = pinta('DDEBF7'); k.border = lin('medium'); if (k.value instanceof Date) k.numFmt = 'd-mmm-yy'; };
    fila(['P', 'NOMBRE', ...fechas(d).map(utc), 'FIRMA'], 28.5, cab); fila(['', '', ...ENC, ''].map(x => x || null), 28.5, cab);
    S.gente(d).forEach(({ s, l }, k) => {
      if (k) { const r = fila([s], 18, q => { q.font = { name: 'Calibri', size: 10, bold: true }; q.fill = pinta('A6A6A6'); }); w.mergeCells(r.number, 1, r.number, 10); }
      for (const p of l) { const q = S.persona(p); fila([q.l, q.n, ...ENC.split('').map((_, i) => celda(d, p, i) || null), S.nota(d, p) || null], 28.5, (c, i) => { const a = i > 2 && i < 10 && FONDO[S.clase(S.texto(d, p, i - 3))]; if (a) c.fill = pinta(a); if (i > 2 && i < 10 && S.detalle(d, p, i - 3)) c.value = { richText: [{ font: { name: 'Calibri', size: 10 }, text: S.texto(d, p, i - 3) + '\n' }, { font: { name: 'Calibri', size: S.detalle(d, p, i - 3).length > 16 ? 7 : 9, bold: true }, text: S.detalle(d, p, i - 3) }] }; }); }
    });
    return wb.xlsx.writeBuffer();
  }

  async function planillaPDF(d) {
    await lib('jspdf.umd.min.js'); await lib('jspdf.autotable.min.js'); const doc = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }), W = 297, M = 9;
    const im = document.querySelector('#riel img'); await im.decode?.().catch(() => {}); const lz = document.createElement('canvas'); lz.width = 420; lz.height = Math.round(420 * im.naturalHeight / im.naturalWidth); lz.getContext('2d').drawImage(im, 0, 0, lz.width, lz.height); let logo = null; try { logo = lz.toDataURL('image/png'); } catch { /* sin logo */ }
    const cuerpo = []; S.gente(d).forEach(({ s, l }, k) => { if (k) cuerpo.push([{ content: s, colSpan: 10, styles: { fillColor: '#a6a6a6', fontStyle: 'bold', minCellHeight: 6 } }]); for (const p of l) { const q = S.persona(p); cuerpo.push([q.l || '', q.n, ...S.fila(d, p).map((t, i) => ({ content: celda(d, p, i), det: !!S.detalle(d, p, i), styles: FONDO[S.clase(t)] ? { fillColor: '#' + FONDO[S.clase(t)] } : {} })), { content: S.nota(d, p), styles: { fontSize: 6.5 } }]); } });
    doc.autoTable({
      head: [['P', 'NOMBRE', ...fechas(d).map(f => S.larga(f)), 'FIRMA'], ['', '', ...ENC, '']], body: cuerpo, startY: 20, margin: { left: M, right: M, top: 20, bottom: 11 }, theme: 'grid', rowPageBreak: 'avoid',
      styles: { font: 'helvetica', fontSize: 8, halign: 'center', valign: 'middle', textColor: 20, lineColor: 40, lineWidth: .15, cellPadding: .9, minCellHeight: 8.2 }, headStyles: { fillColor: '#ddebf7', textColor: 20, fontStyle: 'bold', lineWidth: .35, minCellHeight: 6 },
      columnStyles: { 0: { cellWidth: 12 }, 1: { cellWidth: 57 }, ...Object.fromEntries([2, 3, 4, 5, 6, 7, 8].map(i => [i, { cellWidth: 23.5 }])), 9: { cellWidth: 45.5 } },
      willDrawCell: c => { if (c.cell.raw?.det) { c.cell.guarda = c.cell.text; c.cell.text = []; } },
      didDrawCell: c => { const t = c.cell.guarda; if (!t) return; const x = c.cell.x + c.cell.width / 2, y = c.cell.y + c.cell.height / 2, de = c.cell.raw.content.split('\n'); doc.setTextColor(20); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); if (de.length > 1) doc.text(de[0], x, y - .7, { align: 'center' }); doc.setFont('helvetica', 'bold'); let z = 7; doc.setFontSize(z); while (z > 5 && doc.getTextWidth(de.at(-1)) > c.cell.width - 1) doc.setFontSize(z -= .25); doc.text(de.at(-1), x, y + 2.7, { align: 'center' }); },
      didDrawPage: () => { if (logo) doc.addImage(logo, 'PNG', M, 5.5, 11 * lz.width / lz.height, 11); doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor('#002e9d'); doc.text('Línea de Cajas: planificación del ' + rango(d, '/'), W / 2, 13, { align: 'center' }); }
    });
    const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(80); doc.text(`Página ${i} de ${n}`, W - M, 205, { align: 'right' }); }
    return doc.output('arraybuffer');
  }

  async function rrhh(d, sube) { // hoja mod80023: codigo_a a 12 lugares y tramo como texto, día como fecha corta
    await lib('exceljs.min.js'); const wb = new ExcelJS.Workbook(), w = wb.addWorksheet('mod80023'); w.getColumn(1).width = 14; w.getColumn(2).width = 11; w.getColumn(3).width = 12;
    w.addRow(['codigo_a', 'tramo', 'dia']); for (const f of sube) { const r = w.addRow([String(f.l).padStart(12), f.tr, utc(f.dia)]); r.getCell(3).numFmt = 'mm-dd-yy'; }
    w.eachRow(r => { r.getCell(1).numFmt = '@'; r.getCell(2).numFmt = '@'; }); return wb.xlsx.writeBuffer();
  }
  async function novedades(l) { // misma hoja y columnas que "Carga de Novedades", para pegar ahí o leerla desde el consolidado
    await lib('exceljs.min.js'); const wb = new ExcelJS.Workbook(), w = wb.addWorksheet('Carga de Novedades', { views: [{ state: 'frozen', ySplit: 1 }] }); [17, 36, 9, 17, 18, 24, 16, 17, 20].forEach((n, i) => w.getColumn(i + 1).width = n);
    w.addRow(['Fecha de Novedad', 'Apellido y nombre', 'Legajo', 'Tipo de Novedad', 'Cantidad de horas', 'Comentario', 'Cargado por', 'Estado de carga', 'Observacion RRHH']).font = { bold: true };
    for (const x of l) w.addRow([utc(x.dia), x.n, x.l, x.x > 0 ? 'Hora credito' : 'Hora debito', Math.abs(x.x), x.com || null, null, null, null]).getCell(1).numFmt = 'dd/mm/yyyy'; return wb.xlsx.writeBuffer();
  }
  const MAL = { declined: '', host_unavailable: 'Esta versión de la app no puede guardar archivos. Abrí el tablero en el navegador o en la computadora.', rate_limited: 'Ya hay un pedido de guardado abierto. Esperá unos segundos y probá de nuevo.' };
  async function guardar(nombre, data) { // '' si salió bien o si la persona canceló
    const d = await window.claude?.use?.('downloads'); if (!d) return 'Desde acá no se pueden guardar archivos.';
    try { await d.save({ filename: nombre, data }); return ''; } catch (e) { return MAL[e?.code] ?? 'No se pudo guardar el archivo. Probá de nuevo.'; }
  }
  return { novedades, planillaExcel, planillaPDF, rrhh, guardar, rango, precargar: l => l.reduce((a, u) => a.then(() => lib(u)), Promise.resolve()).catch(() => {}) };
})();
