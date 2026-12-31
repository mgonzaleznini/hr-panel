// Datos de la planificación semanal: personas, semanas, lectura de horarios y reglas de la precarga.
// Lo cargado de base sale de planilla.js; lo que se arma acá se guarda en semanas/{domingo} como f: {persona: {...}} con
// 0..6: texto del día, o: observación, x0..x6: horas a mano (+ crédito, - débito), e0..e6: 'ini' o 'fin' del débito, n0..n6: horas ya cargadas como novedad.
window.Semanas = (() => {
  const L = PLANILLA, DIA = 864e5;
  const aF = s => new Date(s + 'T12:00Z'), aS = d => d.toISOString().slice(0, 10), mas = (s, n) => aS(new Date(+aF(s) + n * DIA));
  const domingo = s => mas(s, -aF(s).getUTCDay()), hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const corta = s => s.slice(8) + '/' + s.slice(5, 7), larga = (s, x = '/') => [s.slice(8), s.slice(5, 7), s.slice(0, 4)].join(x);

  // Misma lectura que el script de precarga: "9 a21", "13:45a21.45", "1900 a03:00" -> [entra, sale] en minutos
  function leer(t) {
    const m = /^(\d{1,2})(?:[:.;](\d{2})|(\d{2}))?\s*[.,]?\s*(?:a|-|\s)\s*[,.]?\s*(\d{1,2})(?:[:.;](\d{2})|(\d{2}))?(?!\d)/.exec(String(t || '').trim().toLowerCase()); if (!m) return null;
    const m1 = +(m[2] || m[3] || 0), m2 = +(m[5] || m[6] || 0), h1 = +m[1], h2 = +m[4]; if (h1 > 23 || h2 > 24 || m1 > 59 || m2 > 59) return null;
    const a = h1 * 60 + m1; let b = h2 * 60 + m2; if (b <= a) b += 1440; return [a, b];
  }
  const NO = /^(franco|feriado|vac|vcac|carpeta|lic|enf|susp|libre|baja|no trabaja|compens)/i;
  const fmt = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0'); };
  const lindo = m => { m %= 1440; return Math.floor(m / 60) + (m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''); };
  function clase(t) {
    if (!t) return 'vacia'; const h = leer(t);
    if (h) return h[1] - h[0] > 480 ? 'horas' : h[0] >= 720 ? 'tarde' : 'manana';
    return /^franco/i.test(t) ? 'franco' : /^(vac|vcac)/i.test(t) ? 'vacas' : /^feriado/i.test(t) ? 'feriado' : NO.test(t) ? 'otro' : 'raro';
  }

  // ---------- almacén
  let db = null, listo = true, personal = { a: {}, b: {} }, avisar = () => {}, estado = () => {}, cortarP = null; const sem = new Map();
  const nueva = d => ({ d, f: {}, pend: {}, vuelo: null, hay: false, listo: !db, cortar: null });
  const copia = o => JSON.parse(JSON.stringify(o));
  function juntar(a, b) { for (const p in b) a[p] = { ...a[p], ...b[p] }; return a; }
  function abrir(d) {
    let s = sem.get(d); if (!s) sem.set(d, s = nueva(d)); if (!db || s.cortar) return s;
    s.listo = false; s.cortar = db.doc('semanas/' + d).onSnapshot(x => {
      if (!x.metadata.fromCache) { s.listo = true; s.hay = x.exists; } else if (!x.exists) return;
      s.f = copia(x.exists ? x.data().f || {} : {}); if (s.vuelo) juntar(s.f, s.vuelo); juntar(s.f, s.pend); avisar(d);
      if (s.listo && Object.keys(s.pend).length) enviar(s);
    }, () => { s.listo = false; s.mal = true; estado('mal'); });
    return s;
  }
  async function enviar(s) {
    if (!db || s.vuelo || !s.listo || !Object.keys(s.pend).length) return; s.vuelo = s.pend; s.pend = {}; estado('guardando');
    const r = db.doc('semanas/' + s.d);
    try { if (s.hay) await r.update({ f: s.vuelo }); else { await r.set({ f: s.vuelo }); s.hay = true; } s.vuelo = null; estado('bien'); }
    catch { s.pend = juntar(s.vuelo, s.pend); s.vuelo = null; estado('mal'); clearTimeout(s.t); s.t = setTimeout(() => enviar(s), 8000); return; }
    if (Object.keys(s.pend).length) enviar(s);
  }
  function poner(d, cambios) {
    for (const p in cambios) for (let i = 0; i < 7; i++) if (i in cambios[p]) for (const k of ['x' + i, 'e' + i]) if (!(k in cambios[p]) && dato(d, p, k) != null) cambios[p][k] = null; // otro horario: vuelve a lo programado // cambios: {persona: {día: texto}}; devuelve lo que había, para deshacer
    const s = abrir(d), antes = {};
    for (const p in cambios) { antes[p] = {}; for (const i in cambios[p]) antes[p][i] = i === 'o' ? nota(d, p) : /^\d$/.test(i) ? texto(d, p, +i) : dato(d, p, i); }
    juntar(s.f, cambios); juntar(s.pend, cambios); clearTimeout(s.t); s.t = setTimeout(() => enviar(s), 350); avisar(d); return antes;
  }
  const dato = (d, p, k) => sem.get(d)?.f[p]?.[k] ?? null;
  const texto = (d, p, i) => sem.get(d)?.f[p]?.[i] ?? L.semanas[d]?.[p]?.[i] ?? '', nota = (d, p) => sem.get(d)?.f[p]?.o ?? '';
  const fila = (d, p) => [0, 1, 2, 3, 4, 5, 6].map(i => texto(d, p, i));
  const persona = p => personal.a[p] || L.personas[p];
  function gente(d) { // por sector, en el orden de la planilla; quien está dado de baja sólo aparece en las semanas donde tuvo horario
    const ids = [...Object.keys(L.personas), ...Object.keys(personal.a).filter(p => !L.personas[p])], sec = [...L.sectores], r = [];
    for (const s of sec) { const l = ids.filter(p => persona(p).s === s && ((!personal.b[p] && !(L.semanas[d] && L.personas[p] && !L.semanas[d][p])) || fila(d, p).some(Boolean))); if (l.some(p => personal.a[p])) l.sort((x, y) => persona(x).n.localeCompare(persona(y).n, 'es')); if (l.length) r.push({ s, l }); }
    return r;
  }
  async function guardarPersonal(c) { personal = { a: { ...personal.a, ...c.a }, b: { ...personal.b, ...c.b } }; avisar(null); if (db) try { await db.doc('config/personal').set(personal); } catch { estado('mal'); } }
  function conectar(x) {
    db = x; for (const s of sem.values()) { s.listo = false; abrir(s.d); }
    cortarP = db.doc('config/personal').onSnapshot(s => { if (s.exists) { const d = copia(s.data()); personal = { a: d.a || {}, b: d.b || {} }; avisar(null); } }, () => {});
  }
  const conDatos = () => [...new Set([...Object.keys(L.semanas), ...[...sem.values()].filter(s => Object.values(s.f).some(f => [0, 1, 2, 3, 4, 5, 6].some(i => f[i]))).map(s => s.d)])].sort();

  // ---------- reglas de la precarga (las del script "Precargar horarios Cajas")
  const TRES = ['DOM', 'LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'], esColab = p => /COLABORADORES/.test(persona(p).s);
  const excepcion = (l, dia, i, tr) => L.noPrecargar.find(e => e.l === l && (e.t === '*' || e.t === tr) && (e.d === dia || (e.d === 'LUN-SAB' && i) || e.d === TRES[i]))?.m || '';
  function precarga(d, desde) {
    const sube = [], revisar = [], no = {}, visto = new Set(), suma = k => no[k] = (no[k] || 0) + 1;
    for (const { l } of gente(d)) for (const p of l) fila(d, p).forEach((t, i) => {
      const dia = mas(d, i), q = persona(p), f = { p, l: q.l, n: q.n, dia, t }; if (desde && dia < desde) return; const h = leer(t), solo = esColab(p) && i > 0, mal = m => revisar.push({ ...f, m });
      if (!q.l) { if (t && h) mal('Sin legajo: no se puede cargar'); return; }
      if (!t) { if (!solo) mal('Celda vacía'); return; }
      if (NO.test(t)) return suma('Francos, feriados, vacaciones y licencias');
      if (!h) return mal('No se entiende el horario'); if (solo) return suma('Colaboradores de lunes a sábado (los carga su sector)');
      const dur = h[1] - h[0], tr = fmt(h[0]) + fmt(h[0] + 480);
      if (dur < 480) return mal(`Jornada de ${String(dur / 60).replace('.', ',').slice(0, 4)} h: definir el tramo a mano`); if (dur > 840) return mal('Jornada de más de 14 h: ¿está bien escrita?');
      const e = excepcion(q.l, dia, i, tr); if (e) return mal(e); const k = q.l + dia; if (visto.has(k)) return mal('Legajo repetido ese día'); visto.add(k);
      sube.push({ ...f, tr });
    });
    sube.sort((a, b) => a.dia.localeCompare(b.dia) || a.tr.localeCompare(b.tr) || a.l - b.l); return { sube, revisar, no };
  }
  function problemas(d, p) { // lo que conviene mirar antes de imprimir
    const f = fila(d, p), r = [], v = f.filter((t, i) => !t && !(esColab(p) && i)).length;
    if (v) r.push(v === 7 ? 'Semana sin cargar' : v === 1 ? '1 día sin cargar' : v + ' días sin cargar');
    if (f.some(t => clase(t) === 'raro')) r.push('Hay un horario que no se entiende'); if (f.some(t => { const h = leer(t); return h && (h[1] - h[0] < 480 || h[1] - h[0] > 840); })) r.push('Jornada de menos de 8 h o más de 14 h');
    if (!v && leer(f[0]) && !f.slice(1).some(t => t && !leer(t))) r.push('Trabaja el domingo y no tiene franco'); return r;
  }
  // ---------- horas crédito y débito: lo que pasa de 8 h es crédito programado; se corrige a mano y el débito siempre se carga a mano
  // Supervisor y auxiliares hacen 9 h sin crédito, y a los colaboradores de lunes a sábado los carga su sector.
  const programadas = (d, p, i) => { const h = leer(texto(d, p, i)); return !h || h[1] - h[0] <= 480 || h[1] - h[0] > 840 || /SUPERVISOR/.test(persona(p).s) || (esColab(p) && i) ? 0 : (h[1] - h[0] - 480) / 60; };
  const horas = (d, p, i) => { const x = dato(d, p, 'x' + i); return x ?? programadas(d, p, i); };
  const num = n => String(Math.round(Math.abs(n) * 100) / 100).replace('.', ','), hs = n => num(n) + (Math.abs(n) === 1 ? ' h' : ' hs');
  function real(d, p, i) { // entrada y salida contando el crédito y el débito cargados
    const h = leer(texto(d, p, i)); if (!h) return null; const x = horas(d, p, i), e = dato(d, p, 'e' + i); if (x > 0 && dato(d, p, 'x' + i) != null) return [h[0], h[0] + 480 + x * 60];
    if (x < 0) { if (-x * 60 >= Math.min(480, h[1] - h[0])) return null; return e === 'ini' ? [h[0] - x * 60, h[1]] : e === 'fin' ? [h[0], h[1] + x * 60] : h; } return h;
  }
  function detalle(d, p, i) { // renglón que va debajo del horario
    const x = horas(d, p, i); if (!x) return ''; if (x > 0) { const h = leer(texto(d, p, i)), r = real(d, p, i); return hs(x) + ' créd.' + (h && r[1] !== h[1] ? ' hasta ' + lindo(r[1]) : ''); }
    const r = real(d, p, i), e = dato(d, p, 'e' + i); return hs(x) + ' déb.' + (r && e === 'ini' ? ' entra ' + lindo(r[0]) : r && e === 'fin' ? ' sale ' + lindo(r[1]) : '');
  }
  function saldo(d, p) { let c = 0, b = 0; for (let i = 0; i < 7; i++) { const x = horas(d, p, i); if (x > 0) c += x; else b -= x; } return { c, b }; }
  function novedades(d) { // una por persona y día; "ya" si se marcó cargada con esas mismas horas
    const r = []; for (const { l } of gente(d)) for (const p of l) for (let i = 0; i < 7; i++) {
      const x = horas(d, p, i), n = dato(d, p, 'n' + i); if (!x && !n) continue; const q = persona(p), e = dato(d, p, 'e' + i), dia = mas(d, i);
      r.push({ p, i, l: q.l, n: q.b || q.n, dia, x, antes: n, ya: n === x, paso: dia < hoy(), com: x < 0 ? (-x >= 8 ? 'Día completo' : e === 'ini' ? 'Entra más tarde' : e === 'fin' ? 'Se retira antes' : '') : '' });
    } return r.sort((a, b) => a.dia.localeCompare(b.dia) || a.n.localeCompare(b.n, 'es'));
  }

  // horario de la línea de cajas para el tablero: sin tesorería ni turnos de noche, ni a quien tiene compensatorio
  function linea(f) {
    const d = domingo(f), i = aF(f).getUTCDay(), r = {}; abrir(d);
    for (const { s, l } of gente(d)) if (s === 'CAJAS' || /COLABORADORES/.test(s)) for (const p of l) { const t = texto(d, p, i), h = leer(t); if (h && !/teso/i.test(t) && h[0] < 1140 && !/compensatorio/.test(excepcion(persona(p).l, f, i, ''))) { const q = real(d, p, i); if (q) r[p] = q; } }
    return r;
  }
  function nombre(p) { const n = persona(p).n.replace(/\s+(Dep[oó]sito|Expedici[oó]n|Tr[aá]fico)$/i, ''); let a, b; if (n.includes(',')) [a, b] = n.split(','); else { const q = n.split(/\s+/), k = q[0] === 'DI' ? 2 : 1; a = q.slice(0, k).join(' '); b = q.slice(k).join(' '); } const T = s => s.trim().toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase()); return T(a) + (b?.trim() ? ' ' + b.trim()[0].toUpperCase() + '.' : ''); }
  return { dato, programadas, horas, hs, num, real, detalle, saldo, novedades, leer, clase, lindo, fmt, mas, aF, domingo, hoy, corta, larga, abrir, poner, texto, nota, fila, persona, gente, guardarPersonal, conectar, conDatos, precarga, problemas, linea, nombre, esColab, get personal() { return personal; }, lista: d => abrir(d).listo, alCambiar: f => avisar = f, alGuardar: f => estado = f, sectores: L.sectores };
})();
