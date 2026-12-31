// Cuentas de VenDo, sin pantalla: de ventas por hora a cajas, personas por día y contratos.
// Ventas: {fecha AAAA-MM-DD: {hora: [tickets, artículos, cajas con venta]}}
window.Calculo = (() => {
  const JORNADA = 8, horas = [...Array(24).keys()];
  const diaSem = f => new Date(f + 'T12:00Z').getUTCDay();
  const suma = a => a.reduce((x, y) => x + y, 0);
  function percentil(a, p) { const s = [...a].sort((x, y) => x - y), k = (s.length - 1) * p, i = Math.floor(k); return s.length ? s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (k - i) : 0; }

  // Ritmo real: trabajo por caja abierta en las horas movidas (3 de cada 4 horas quedan por debajo)
  function ritmo(v, u) { const r = []; for (const f in v) for (const h in v[f]) { const c = v[f][h]; if (c[2] > 0 && c[u] > 0) r.push(c[u] / c[2]); } return r.length ? percentil(r, .75) : 0; }

  // Cajas abiertas -> personas presentes, para que los descansos no dejen cajas cerradas
  const cajas = (x, p) => x > 0 ? Math.max(p.minimo, Math.ceil(x * (1 + p.margen / 100) / p.ritmo - 1e-9)) : 0;
  const presentes = (c, p) => Math.ceil(c / (1 - p.descanso / (JORNADA * 60)) - 1e-9);

  // Menor cantidad de turnos de 8 h que cubre todas las horas: cada turno empieza lo más tarde posible.
  function turnos(nec) {
    const abre = nec.findIndex(n => n > 0); if (abre < 0) return { n: 0, entra: {}, hay: Array(24).fill(0) };
    let cierra = 24; while (!nec[cierra - 1]) cierra--; const hay = Array(24).fill(0), entra = {}; let n = 0;
    for (let h = abre; h < cierra; h++) { const falta = nec[h] - hay[h]; if (falta <= 0) continue; const e = Math.max(0, Math.min(h, cierra - JORNADA)); entra[e] = (entra[e] || 0) + falta; n += falta; for (let q = e; q < e + JORNADA; q++) hay[q] += falta; }
    return { n, entra, hay };
  }
  function dia(trabajo, p) { const c = trabajo.map(x => cajas(x, p)), nec = c.map(x => x ? presentes(x, p) : 0); return { trabajo, cajas: c, nec, ...turnos(nec) }; }

  // Un día típico por día de la semana. Una hora cuenta como abierta si vendió en al menos la mitad de las fechas.
  function semana(v, p) {
    return [0, 1, 2, 3, 4, 5, 6].map(d => {
      const fs = Object.keys(v).filter(f => diaSem(f) === d);
      const t = horas.map(h => { const a = fs.map(f => v[f][h]?.[p.unidad] || 0); if (!fs.length || a.filter(Boolean).length < fs.length / 2) return 0; return p.nivel === 'prom' ? suma(a) / a.length : percentil(a, p.nivel === 'pico' ? 1 : .8); });
      return { fechas: fs.length, ...dia(t, p) };
    });
  }

  // Con F personas de 48 hs (6 días y un franco), ¿cuántas de 24 hs (3 días de 8 h) completan la semana?
  function completar(nec, F) {
    const falta = nec.map(n => Math.max(0, n - F)), franco = nec.map(n => Math.max(0, F - n)); let resto = F - suma(franco);
    if (resto < 0) { for (let i = 0; i < 7 && resto < 0; i++) { const q = Math.min(franco[i], -resto); franco[i] -= q; resto += q; } }
    for (; resto > 0; resto--) { let k = -1; for (let i = 0; i < 7; i++) if (franco[i] < F && (k < 0 || falta[i] < falta[k])) k = i; falta[k]++; franco[k]++; }
    return { F, P: Math.max(Math.ceil(suma(falta) / 3), ...falta), falta, franco };
  }
  function contratos(nec, ausentismo) {
    const max = Math.max(...nec), bruto = n => Math.ceil(n / (1 - ausentismo / 100) - 1e-9), op = [];
    for (let F = 0; ; F++) { const c = completar(nec, F), x = { ...c, F48: bruto(c.F), P24: bruto(c.P) }; x.hs = x.F48 * 48 + x.P24 * 24; op.push(x); if (F >= max && !c.P) break; }
    const solo = op.find(o => !o.P), mejor = op.reduce((a, b) => b.hs < a.hs || (b.hs === a.hs && b.P < a.P) ? b : a);
    return { op, solo, mejor };
  }
  return { JORNADA, diaSem, suma, percentil, ritmo, cajas, presentes, turnos, dia, semana, completar, contratos };
})();
