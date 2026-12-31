// Excel con todo lo cargado en las últimas 26 semanas y las que siguen: una fila por persona y día, para filtrar o armar tablas dinámicas.
window.ExcelCompleto = async () => {
  const S = Semanas, N = 50, utc = f => new Date(f + 'T00:00Z'), hora = m => m / 1440 % 1, DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], F = 'dd/mm/yyyy', H = 'hh:mm';
  const T = await Datos.pedir('cajasTodo', { desde: S.mas(S.domingo(S.hoy()), -182) }); T.semanas.forEach(d => S.abrir(d));
  for (let i = 0; T.semanas.some(d => !S.lista(d)); i++) { if (i > 300) throw new Error('Los datos tardan en llegar'); await new Promise(r => setTimeout(r, 200)); }
  await Archivos.precargar(['exceljs.min.js']); const wb = new ExcelJS.Workbook();
  const hoja = (n, cols) => { const w = wb.addWorksheet(n, { views: [{ state: 'frozen', ySplit: 1 }] }); w.columns = cols.map(([header, width, numFmt]) => ({ header, width, style: numFmt ? { numFmt } : {} })); const r = w.getRow(1); r.font = { bold: true, color: { argb: 'FFFFFFFF' } }; r.eachCell(c => c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF002E9D' } }); w.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } }; return w; };
  const h = hoja('Horarios', [['Semana del', 12, F], ['Fecha', 12, F], ['Día', 11], ['Legajo', 9], ['Apellido y nombre', 36], ['Sector', 28], ['Horario', 18], ['Entra', 8, H], ['Sale', 8, H], ['Horas', 8, '0.00'], ['Crédito', 9, '0.00'], ['Débito', 9, '0.00'], ['Observación de la semana', 30]]);
  const c = hoja('Cajas', [['Fecha', 12, F], ['Caja', 10], ['Legajo', 9], ['Apellido y nombre', 36], ['Entra', 8, H], ['Sale', 8, H], ['Asignación', 13]]);
  const n = hoja('Crédito y débito', [['Fecha', 12, F], ['Legajo', 9], ['Apellido y nombre', 36], ['Tipo', 14], ['Horas', 8, '0.00'], ['Detalle', 20], ['Cargada', 10]]);
  for (const d of T.semanas) {
    for (const { s, l } of S.gente(d)) for (const p of l) for (let i = 0; i < 7; i++) { const t = S.texto(d, p, i); if (!t) continue; const q = S.persona(p), r = S.real(d, p, i), x = S.horas(d, p, i); h.addRow([utc(d), utc(S.mas(d, i)), DIAS[i], q.l, q.n, s, t, r && hora(r[0]), r && hora(r[1]), r && (r[1] - r[0]) / 60, x > 0 ? x : null, x < 0 ? -x : null, i ? null : S.nota(d, p) || null]); }
    for (let i = 0; i < 7; i++) {
      const f = S.mas(d, i), L = S.linea(f), base = App.reparto(L), ed = T.dias[f] || {}, k = p => ed[p] ?? base[p];
      Object.keys(L).sort((a, b) => (+k(a) || 99) - (+k(b) || 99) || L[a][0] - L[b][0]).forEach(p => c.addRow([utc(f), k(p) === 'sin' ? 'Sin caja' : k(p) === 'no' ? 'No viene' : k(p), S.persona(p).l, S.persona(p).n, hora(L[p][0]), hora(L[p][1]), p in ed ? 'A mano' : 'Automática']));
    }
    for (const x of S.novedades(d)) if (x.x) n.addRow([utc(x.dia), x.l, x.n, x.x > 0 ? 'Hora crédito' : 'Hora débito', Math.abs(x.x), x.com || null, x.ya ? 'Sí' : 'No']);
  }
  const v = hoja('Ventas', [['Fecha', 12, F], ['Día', 11], ['Hora', 8], ['Tickets', 10, '#,##0'], ['Artículos', 11, '#,##0'], ['Cajas con venta', 16]]);
  for (const f of Object.keys(T.ventas).sort()) for (const x of T.ventas[f].split(';').filter(Boolean)) { const [a, b] = x.split(':'); v.addRow([utc(f), DIAS[utc(f).getUTCDay()], +a, ...b.split(',').map(Number)]); }
  const w = hoja('Demanda', [['Fecha', 12, F], ['Día', 11], ['Hora', 8], ['Cajeros sugeridos', 17], ['Cajas activas', 13], ['Tope de cajas', 13]]), D = T.demanda || {};
  for (const f of Object.keys(D).sort()) for (const x of D[f].split(';').filter(Boolean)) { const [a, b] = x.split(':'); w.addRow([utc(f), DIAS[utc(f).getUTCDay()], +a, ...b.split(',').map(Number)]); }
  return Archivos.guardar(`Linea de Cajas - datos al ${S.larga(S.hoy(), '-')}.xlsx`, await wb.xlsx.writeBuffer());
};
