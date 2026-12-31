// Lee el archivo de ventas (.xlsx, .xls o .csv) y lo junta por fecha y hora. No guarda importes ni clientes.
window.Lector = (() => {
  const CAMPOS = [['fecha', 'Fecha'], ['hora', 'Hora'], ['cant', 'Cantidad de tickets'], ['num', 'Número de ticket'], ['art', 'Artículos'], ['caja', 'Caja']];
  const limpio = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const lib = () => window.XLSX ? Promise.resolve() : new Promise((ok, mal) => { const s = document.createElement('script'); s.src = 'lib/xlsx.full.min.js'; s.onload = ok; s.onerror = () => { s.remove(); mal(new Error('No se pudo abrir el lector de Excel. Revisá la conexión y probá de nuevo.')); }; document.head.appendChild(s); });

  function numero(v) {
    if (typeof v === 'number') return v; let s = String(v ?? '').replace(/[\s$]/g, ''); if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); return Number(s);
  }
  const iso = (a, m, d) => { a = +a; if (a < 100) a += 2000; const f = new Date(Date.UTC(a, m - 1, d)); return f.getUTCMonth() === m - 1 && f.getUTCDate() === +d ? f.toISOString().slice(0, 10) : ''; };
  function fecha(v) {
    if (typeof v === 'number') return v > 30000 && v < 80000 ? new Date(Math.round((Math.floor(v) - 25569) * 864e5)).toISOString().slice(0, 10) : '';
    const s = String(v ?? '').trim(); let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s); if (m) return iso(m[1], +m[2], +m[3]);
    m = /^(?:[a-záéíóú]+\.?,?\s+)?(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})/i.exec(s); return m ? iso(m[3], +m[2], +m[1]) : '';
  }
  function hora(v) {
    if (typeof v === 'number') { if (v >= 0 && v < 24 && Number.isInteger(v)) return v; if (v >= 100 && v < 2400 && Number.isInteger(v)) return Math.floor(v / 100); if (v > 0 && (v < 1 || v > 30000)) return Math.floor((v % 1) * 24 + 1e-6); return NaN; }
    let s = limpio(v); const m = /(\d{1,2})[:.](\d{2})/.exec(s) || /^(\d{1,2})(?:\s*(?:a|-|hs?\b|$))/.exec(s) || /^(\d{2})(\d{2})$/.exec(s); if (!m) return NaN;
    let h = +m[1]; if (/p\.?\s?m/.test(s) && h < 12) h += 12; if (/a\.?\s?m/.test(s) && h === 12) h = 0; return h < 24 ? h : NaN;
  }

  function columnas(cab) { // primera suposición; la persona la confirma antes de usar las ventas
    const c = cab.map(limpio), busca = (re, no) => c.findIndex(x => re.test(x) && !(no && no.test(x))), NUM = /(^|\b)(n[°ºro.]*|nro|num|numero|id|cod)\b/;
    const tk = /ticket|comprob|transac|operac|factura/; return {
      fecha: busca(/fecha|^dia$/), hora: busca(/hora|franja/), cant: busca(tk, NUM), num: c.findIndex(x => tk.test(x) && NUM.test(x)),
      art: busca(/articul|bulto|unidad|items?|cantidad/, tk), caja: busca(/caja|puesto|terminal|checkout|\bpos\b/, /cajer|abiert/) };
  }
  // Demanda horaria de la empresa: por sucursal, día de la semana y hora, los cajeros sugeridos. Se usa sólo La Plata.
  // Trae también legajos y nombres: no se leen.
  function demanda(filas) {
    const d = {}; for (const r of filas) {
      if (String(r.sucursal ?? '').trim().padStart(4, '0') !== '0101') continue; const desde = fecha(r.periodo_desde), hasta = fecha(r.periodo_hasta), n = numero(r.dia_num), h = hora(r.hora), c = [r.cajeros_sugeridos, r.cajas_activas_prom, r.tope_fisico_cajas].map(numero);
      if (!desde || !hasta || !(n >= 1 && n <= 7) || Number.isNaN(h) || !c.every(x => x >= 0 && x < 1000)) throw new Error('No pude leer la demanda horaria: hay una fila con datos que no se entienden.');
      const t = Date.parse(desde + 'T12:00Z'), f = new Date(t + (n - (new Date(t).getUTCDay() || 7) + 7) % 7 * 864e5).toISOString().slice(0, 10); // 1 es lunes
      if (f > hasta || Date.parse(hasta + 'T12:00Z') - t > 6 * 864e5) throw new Error('No pude leer la demanda horaria: el período tiene que ser de una semana.');
      (d[f] ||= {})[h] = c;
    }
    if (!Object.keys(d).length) throw new Error('No hay datos de La Plata en ese archivo.'); return { demanda: d };
  }
  async function abrir(archivo) {
    if (/\.json$/i.test(archivo.name)) { const j = JSON.parse((await archivo.text()).replace(/^\ufeff/, '')); if (!Array.isArray(j?.registros)) throw new Error('No es el archivo de demanda horaria.'); return demanda(j.registros.map(r => ({ ...r, periodo_desde: j.periodo_desde, periodo_hasta: j.periodo_hasta }))); }
    await lib(); const b = await archivo.arrayBuffer(); let wb;
    if (/\.(csv|txt)$/i.test(archivo.name)) { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); } wb = XLSX.read(t.replace(/^\ufeff/, ''), { type: 'string', raw: true }); }
    else wb = XLSX.read(b, { dense: true });
    for (const n of wb.SheetNames) {
      const f = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, blankrows: false, defval: null }), t = (f[0] || []).map(limpio);
      if (t.includes('cajeros_sugeridos')) return demanda(f.slice(1).map(r => Object.fromEntries(t.map((k, i) => [k, r[i]]))));
      for (let i = 0; i < Math.min(f.length, 25); i++) { const c = columnas(f[i] || []); if (c.fecha >= 0 && Object.values(c).filter(x => x >= 0).length >= 2) return { hoja: n, cab: f[i].map(x => String(x ?? '')), filas: f.slice(i + 1), col: c }; }
    }
    throw new Error('No encontré una fila de títulos con Fecha y Hora. Mirá abajo qué columnas tiene que traer el archivo.');
  }
  function juntar({ filas, col }) {
    const v = {}, cajas = {}, vistos = new Set(), mal = { fecha: 0, hora: 0 }; let usadas = 0;
    for (const r of filas) {
      if (!r || r.every(x => x == null || x === '')) continue; const f = fecha(r[col.fecha]); if (!f) { mal.fecha++; continue; }
      const h = hora(r[col.hora >= 0 ? col.hora : col.fecha]); if (Number.isNaN(h)) { mal.hora++; continue; }
      const c = (v[f] ||= {})[h] ||= [0, 0, 0], q = col.caja >= 0 ? limpio(r[col.caja]) : '', a = col.art >= 0 ? numero(r[col.art]) : 0; let t = 1;
      if (col.cant >= 0) t = numero(r[col.cant]) || 0; else if (col.num >= 0) { const k = f + '|' + q + '|' + limpio(r[col.num]); t = vistos.has(k) ? 0 : 1; vistos.add(k); }
      c[0] += t; c[1] += a || 0; if (q && (t || a)) (cajas[f + h] ||= new Set()).add(q); usadas++;
    }
    for (const f in v) for (const h in v[f]) v[f][h][2] = cajas[f + h]?.size || 0;
    return { v, usadas, mal };
  }
  return { CAMPOS, abrir, juntar, columnas, fecha, hora, numero };
})();
