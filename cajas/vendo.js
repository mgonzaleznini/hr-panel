// Pantalla "VenDo" (venta y dotación): cruza las ventas por hora con los horarios armados y calcula cuántos cajeros hacen falta.
window.Vendo = (() => {
  const C = Calculo, S = Semanas, $ = i => document.getElementById('v-' + i), DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], UN = ['tickets', 'artículos'];
  const num = (n, d = 0) => n.toLocaleString('es-AR', { maximumFractionDigits: d }), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), larga = f => f.split('-').reverse().join('/'), pl = (n, a, b) => `${num(n)} ${n === 1 ? a : b}`;
  const BASE = { unidad: null, ritmo: null, nivel: 'cargado', margen: 15, descanso: 30, minimo: 2, ausentismo: null };
  let ventas = {}, dem = {}, envio = '', muestra = false, par = { ...BASE }, ver = 'hay', sel = null, base = null, R = null, db = null, semana = Horarios.d, P = null, listo = false, espera = null, abierto = null;

  // ---------- dotación: sale de los horarios del tablero, con crédito y débito
  function planificado(d) {
    const dias = [0, 1, 2, 3, 4, 5, 6].map(i => { const r = Object.values(S.linea(S.mas(d, i))), h = Array(24).fill(0); for (const [a, b] of r) for (let q = 0; q < 24; q++) h[q] += Math.max(0, Math.min(b, q * 60 + 60) - Math.max(a, q * 60)) / 60; return { n: r.length, h }; });
    const de = re => S.gente(d).filter(x => re.test(x.s)).flatMap(x => x.l).filter(p => S.fila(d, p).some(Boolean)).length; return { d, dias, cajeros: de(/^CAJAS$/), colab: de(/COLABORADORES/) };
  }
  function ausencias() { // vacaciones, carpetas y licencias de los cajeros, en todas las semanas con horarios
    let a = 0, t = 0; for (const d of S.conDatos()) for (const { s, l } of S.gente(d)) if (s === 'CAJAS') for (const p of l) for (const x of S.fila(d, p)) if (x) { t++; if (/^(vac|vcac|carpeta|lic|enf|susp)/i.test(x)) a++; } return t ? Math.round(a / t * 1000) / 10 : 0;
  }

  // ---------- cálculo
  const hayArt = v => Object.values(v).some(d => Object.values(d).some(c => c[1] > 0));
  function parametros() {
    const u = hayArt(ventas) ? +(par.unidad ?? 1) : 0, medido = C.ritmo(ventas, u), propio = par.ritmo?.[u];
    const aus = ausencias(); return { ...par, ausentismo: par.ausentismo ?? aus, aus, unidad: u, medido, propio, ritmo: propio > 0 ? propio : medido };
  }
  function calcular() {
    P = planificado(semana); const p = parametros(), conDem = !muestra && Object.keys(dem).length > 0, hay = conDem || Object.keys(ventas).length > 0; R = { p, hay, dem: conDem };
    if (conDem) { // los cajeros sugeridos ya son la necesidad de cada hora: no se recalcula nada. Si la semana elegida tiene su propio dato, se usa ése
      const tipo = C.semana(Object.fromEntries(Object.keys(dem).sort().slice(-56).map(f => [f, dem[f]])), { ...p, unidad: 0, ritmo: 1, margen: 0, descanso: 0, minimo: 1 });
      R.sem = tipo.map((x, d) => { const f = S.mas(semana, d), o = dem[f]; if (!o) return x; const nec = [...Array(24).keys()].map(h => o[h]?.[0] || 0); return { fechas: 1, propia: f, trabajo: nec, cajas: nec, nec, ...C.turnos(nec) }; });
      R.tipo = tipo; R.nec = R.sem.map(d => d.n); R.con = C.contratos(tipo.map(d => d.n), p.ausentismo); if (base != null && !R.con.op[base]) base = null; return;
    }
    if (hay && p.ritmo > 0) { R.sem = C.semana(ventas, p); R.tipo = R.sem; R.nec = R.sem.map(d => d.n); R.con = C.contratos(R.nec, p.ausentismo); if (base != null && !R.con.op[base]) base = null; }
  }

  // ---------- pantalla
  const plan = () => P, planDia = d => plan().dias[d].n ? plan().dias[d].h : null;
  function color(v, max) { // un solo azul para cantidades; rojo o azul para la diferencia
    if (ver === 'dif') { if (Math.abs(v) < 1) return ''; const k = Math.min(1, Math.abs(v) / 12), c = v < 0 ? '#c8150e' : '#1f4fc0'; return `background:color-mix(in oklab,${c} ${Math.round(18 + k * 82)}%,var(--sup));color:${k > .7 ? '#fff' : 'var(--ink)'}`; }
    if (!v) return ''; const k = v / max; return `background:color-mix(in oklab,#1f4fc0 ${Math.round(10 + k * 90)}%,var(--sup));color:${k > .72 ? '#fff' : 'var(--ink)'}`;
  }
  const valor = (d, h) => { const n = R.sem?.[d].nec[h] ?? 0, a = planDia(d)?.[h]; return ver === 'nec' ? n : ver === 'hay' ? a ?? null : a == null || !R.sem[d].fechas ? null : a - n; };
  function grilla() {
    const hs = [...Array(24).keys()].filter(h => (h >= 6 && h < 22) || P.dias.some(d => d.h[h]) || R.sem?.some(d => d.nec[h])), max = Math.max(1, ...DIAS.flatMap((_, d) => hs.map(h => valor(d, h) || 0)));
    $('grilla').innerHTML = `<thead><tr><th class="name">Hora</th>${hs.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${DIAS.map((n, d) => `<tr><th class="name">${n.slice(0, 3)}</th>${hs.map(h => { const v = valor(d, h), r = v == null ? null : Math.round(v), vacia = !r && !(R.sem?.[d].nec[h]) && !(planDia(d)?.[h]); const t = r == null || vacia ? '' : ver === 'dif' && r > 0 ? '+' + r : r < 0 ? '−' + -r : r; return `<td style="${v == null ? '' : color(v, max)}" class="${sel && sel[0] === d && sel[1] === h ? 'on' : ''}"><button data-c="${d},${h}" aria-label="${n} de ${h} a ${h + 1}${t === '' ? '' : ': ' + t}">${t}</button></td>`; }).join('')}</tr>`).join('')}</tbody>`;
    $('g-tit').textContent = ver === 'dif' ? 'Dónde faltan y dónde sobran cajeros' : ver === 'nec' ? R.dem ? 'Cajeros sugeridos por hora' : 'Cajeros necesarios por hora' : 'Cajeros planificados por hora';
    let t = ver === 'dif' ? 'Rojo: faltan. Azul: sobran. Tocá una hora para ver la cuenta.' : ver === 'hay' ? 'Incluye a los cajeros y a los colaboradores de otros sectores que figuran en la planilla. Tocá una hora para ver el detalle.' : R.dem ? 'Los calcula el sistema de la empresa. Tocá una hora para ver el detalle.' : 'Personas presentes, contando los descansos. Tocá una hora para ver la cuenta.';
    if (sel) { const [d, h] = sel, s = R.sem?.[d], a = planDia(d)?.[h], o = s?.propia && dem[s.propia][h]; t = `${DIAS[d]} de ${h} a ${h + 1}: `;
      if (R.dem) t += s.nec[h] ? `la demanda sugiere ${pl(s.nec[h], 'cajero', 'cajeros')}${o ? `${o[0] >= o[2] ? ', el tope de cajas' : ''}. Ese día hubo ${pl(o[1], 'caja activa', 'cajas activas')}` : ', según semanas anteriores'}. ` : 'sin demanda informada. '; else if (s?.nec[h]) t += `${num(s.trabajo[h])} ${UN[R.p.unidad]} piden ${pl(s.cajas[h], 'caja abierta', 'cajas abiertas')}, o sea ${pl(s.nec[h], 'persona presente', 'personas presentes')} con los descansos. `; else if (s) t += 'sin ventas en el archivo. '; t += a == null ? 'Ese día no hay nadie planificado.' : `En la semana elegida hay ${pl(Math.round(a), 'planificada', 'planificadas')}.`; }
    $('celda').textContent = t; for (const b of $('ver').children) { b.setAttribute('aria-pressed', b.dataset.v === ver); b.disabled = b.dataset.v !== 'hay' && !R.sem; }
  }
  function dias() {
    const max = Math.max(1, ...R.nec, ...plan().dias.map(d => d.n));
    $('dias').innerHTML = DIAS.map((n, d) => { const s = R.sem[d], a = plan().dias[d].n, x = a - s.n, nada = !s.fechas; return `<div class="d"><b>${innerWidth < 600 ? n.slice(0, 3) : n}</b><div><p><i class="n" style="width:${s.n / max * 100}%"></i><span>${nada ? '' : s.n}</span></p><p><i style="width:${a / max * 100}%"></i><span>${a || ''}</span></p></div><strong class="${nada || !a || !x ? '' : x < 0 ? 'falta' : 'sobra'}">${nada ? R.dem ? 'Sin datos' : 'Sin ventas' : !a ? 'Sin planificar' : !x ? 'Justo' : x < 0 ? (x === -1 ? 'Falta 1' : 'Faltan ' + -x) : x === 1 ? 'Sobra 1' : 'Sobran ' + x}</strong></div>`; }).join('') + '<p class="pie" style="margin-top:10px">Barra oscura: necesarias. Barra clara: planificadas. Un día puede tener gente de sobra en el total y faltar en una hora puntual; eso se ve en la grilla.</p>';
  }
  function contratos() {
    const { op, solo, mejor } = R.con, o = op[base ?? mejor.F], ah = solo.hs - mejor.hs, pc = ah / solo.hs * 100, falta = R.tipo.some(d => !d.fechas), q = R.dem ? 'la demanda' : 'las ventas';
    $('c-tit').textContent = falta ? `Faltan días de la semana en ${q}` : mejor.P && pc >= 3 ? `Con ${pl(mejor.P24, 'persona', 'personas')} de 24 hs se cubre lo mismo con menos horas` : 'Los contratos de 24 hs casi no cambian la cuenta';
    $('c-txt').textContent = falta ? `Para comparar contratos hacen falta datos de ${q} de los siete días.` : `Sólo con gente de 48 hs harían falta ${solo.F48}, que son ${num(solo.hs)} horas por semana. ` + (mejor.P && ah ? `Con ${mejor.F48} de 48 y ${mejor.P24} de 24 son ${num(mejor.hs)}: ${num(ah)} horas menos (${num(pc, 1)} %).` : 'Sumar gente de 24 no baja esas horas.') + (R.dem && Object.keys(dem).length < 24 ? ' Todavía hay pocas semanas cargadas: no alcanza para decidir contrataciones.' : '');
    const r = $('base'); r.max = solo.F; r.value = Math.min(o.F, solo.F); r.setAttribute('aria-valuetext', `${o.F} de 48 horas y ${o.P} de 24`);
    $('c-num').innerHTML = [[o.F48, `de 48 hs en nómina, para tener ${o.F} trabajando`], [o.P24, `de 24 hs en nómina, para tener ${o.P} trabajando`], [num(o.hs), 'horas contratadas por semana'], [plan().cajeros, `cajeros en la planilla actual, más ${plan().colab} colaboradores de otros sectores`]].map(([a, b]) => `<p><b>${a}</b>${b}</p>`).join('');
    $('c-dias').innerHTML = DIAS.map((n, d) => `<p>${n.slice(0, 3)}<b>${o.falta[d] || '–'}</b></p>`).join('');
  }
  function fuertes() {
    if (R.dem) { const pico = k => Math.max(...Object.values(dem[k]).map(c => c[0])), n = k => C.turnos([...Array(24).keys()].map(h => dem[k][h]?.[0] || 0)).n, f = Object.keys(dem).map(k => ({ k, n: n(k), p: pico(k) })).sort((a, b) => b.n - a.n || b.p - a.p).slice(0, 10); $('fuertes').innerHTML = '<tr><th>Fecha</th><th>Hora pico</th><th>Personas</th></tr>' + f.map(x => `<tr><td>${DIAS[C.diaSem(x.k)]} ${larga(x.k)}</td><td>${pl(x.p, 'cajero', 'cajeros')}</td><td>${x.n}</td></tr>`).join(''); return; }
    const u = R.p.unidad, f = Object.keys(ventas).map(k => ({ k, t: C.suma(Object.values(ventas[k]).map(c => c[u])) })).sort((a, b) => b.t - a.t).slice(0, 10);
    $('fuertes').innerHTML = `<tr><th>Fecha</th><th>${UN[u][0].toUpperCase() + UN[u].slice(1)}</th><th>Personas</th></tr>` + f.map(({ k, t }) => `<tr><td>${DIAS[C.diaSem(k)]} ${larga(k)}</td><td>${num(t)}</td><td>${C.dia([...Array(24).keys()].map(h => ventas[k][h]?.[u] || 0), R.p).n}</td></tr>`).join('');
  }
  function cabecera() {
    const fs = Object.keys(ventas).sort(), ds = Object.keys(dem).sort(), t = $('titulo'), b = $('bajada');
    if (!R.hay) { t.textContent = 'Falta la demanda por hora para saber cuántos cajeros hacen falta'; b.textContent = 'Por ahora se ve la dotación planificada, que es la mitad de la cuenta. Al cargar los cajeros sugeridos por la empresa, o las ventas por hora, aparece cuántos cajeros pide cada día.'; }
    else if (!R.sem) { t.textContent = 'Falta el ritmo de atención'; b.textContent = `El archivo no dice qué caja hizo cada venta, así que hay que indicar abajo cuántos ${UN[R.p.unidad]} por hora atiende un cajero.`; }
    else { const m = R.nec.indexOf(Math.max(...R.nec)), x = R.nec.map((n, d) => R.sem[d].fechas ? n : Infinity), q = x.indexOf(Math.min(...x)); t.textContent = `El ${DIAS[m].toLowerCase()} pide ${pl(R.nec[m], 'persona', 'personas')} y el ${DIAS[q].toLowerCase()}, ${R.nec[q]}`; b.textContent = R.dem ? `Según los cajeros sugeridos por la empresa: ${pl(ds.length, 'día', 'días')}, del ${larga(ds[0])} al ${larga(ds.at(-1))}.${envio ? ` Último envío automático: ${larga(envio.slice(0, 10))} a las ${envio.slice(11)}.` : ''}` : `Según ${pl(fs.length, 'día', 'días')} de ventas, del ${larga(fs[0])} al ${larga(fs.at(-1))}, a ${num(R.p.ritmo, 1)} ${UN[R.p.unidad]} por hora y por caja.`; }
    $('cinta').hidden = !muestra; $('ejemplo').textContent = muestra ? 'Salir del ejemplo' : 'Ver un ejemplo'; $('ejemplo').hidden = !muestra && R.hay; $('borrar').hidden = muestra || R.dem || !R.hay; $('auto').hidden = !window.SESION?.admin;
  }
  function campos() {
    for (const k of ['unidad', 'ritmo', 'margen', 'descanso', 'minimo']) $(k).closest('label').hidden = R.dem;
    const p = R.p, art = hayArt(ventas), pon = (i, v) => { if (document.activeElement !== $(i)) $(i).value = v; };
    pon('unidad', p.unidad); $('unidad').disabled = !art; $('u-nota').textContent = !R.hay ? 'Se elige al cargar las ventas.' : art ? 'Artículos refleja mejor los tickets grandes.' : 'El archivo no trae artículos.';
    $('r-txt').textContent = `${UN[p.unidad][0].toUpperCase() + UN[p.unidad].slice(1)} por hora que atiende un cajero`; pon('ritmo', p.propio > 0 ? p.propio : p.medido ? Math.round(p.medido * 10) / 10 : '');
    $('r-nota').textContent = p.propio > 0 ? (p.medido ? `Puesto a mano. Medido en las ventas: ${num(p.medido, 1)}. Borralo para usar el medido.` : 'Puesto a mano.') : p.medido ? 'Medido en las ventas, en las horas movidas.' : R.hay ? 'Hay que completarlo.' : 'Se mide solo si las ventas traen la caja.';
    for (const k of ['nivel', 'margen', 'descanso', 'minimo', 'ausentismo']) pon(k, p[k]); $('a-nota').textContent = par.ausentismo == null ? 'Vacaciones, carpetas y licencias de los cajeros en las semanas cargadas.' : `Puesto a mano. En las semanas cargadas fue ${num(p.aus, 1)} %. Borralo para usar ese.`;
  }
  const visible = () => !document.getElementById('vendo').hidden;
  function pintar() { if (!visible()) return; S.abrir(semana); $('sem').textContent = S.corta(semana) + ' al ' + S.corta(S.mas(semana, 6)); calcular(); if (!R.sem) ver = 'hay'; cabecera(); campos(); grilla(); $('supuestos').hidden = !R.hay; $('resultados').hidden = !R.sem; if (R.sem) { dias(); contratos(); fuertes(); } }

  // ---------- guardado compartido: vendo/{AAAA} con un texto por día, "hora:tickets,artículos,cajas;...", y vendo/calculo
  const aTexto = d => Object.entries(d).map(([h, c]) => h + ':' + c.join(',')).join(';');
  const deTexto = s => Object.fromEntries(String(s).split(';').filter(Boolean).map(x => { const [h, c] = x.split(':'); return [+h, c.split(',').map(n => +n || 0)]; }));
  const estado = t => $('estado').textContent = t;
  const anios = {}, ANIOS = []; for (let a = 2025; a <= +S.hoy().slice(0, 4) + 1; a++) ANIOS.push(String(a)); // lo último que llegó de cada año
  async function guardarVentas(v) {
    if (!db) return estado('No se pudieron guardar: las ventas quedan sólo hasta que cierres la página.');
    if (!listo) return estado('Las ventas guardadas todavía no terminaron de cargar, así que éstas no se guardaron. Esperá un momento y volvé a subir el archivo.');
    estado('Guardando las ventas…'); const c = {}; for (const f in v) (c[f.slice(0, 4)] ||= {})[f] = aTexto(v[f]);
    try { for (const a in c) { if (!ANIOS.includes(a)) throw 0; await db.doc('vendo/' + a).set({ d: { ...anios[a], ...c[a] } }); } estado('Ventas guardadas. Las ven quienes pueden armar horarios.'); }
    catch { estado('No se pudieron guardar. Las ves en esta pantalla, pero se pierden al cerrarla. Puede que no tengas permiso para editar.'); }
  }
  function guardarPar() { if (!db || muestra) return; clearTimeout(espera); espera = setTimeout(async () => { try { await db.doc('vendo/calculo').set({ ...par }); estado('Datos del cálculo guardados.'); } catch { estado('El cambio se ve sólo en tu pantalla: no se pudo guardar.'); } espera = null; }, 700); }
  function llegaron() { const v = {}; for (const a in anios) for (const f in anios[a]) v[f] = deTexto(anios[a][f]); if (muestra) { guardadas = v; return; } const antes = Object.keys(ventas).length; ventas = v; if (!antes && Object.keys(v).length) ver = 'dif'; pintar(); }
  function conectar(x) {
    db = x; if (!db) return; conectarDemanda(); const falla = () => estado('No se pudieron leer las ventas guardadas. Volvé a abrir la página.');
    db.doc('vendo/calculo').onSnapshot(s => { if (s.exists && !espera && !muestra) { par = { ...BASE, ...s.data() }; pintar(); } }, () => {});
    const faltan = new Set(ANIOS); for (const a of ANIOS) db.doc('vendo/' + a).onSnapshot(s => { const nuevo = (s.exists && s.data().d) || {}, igual = JSON.stringify(nuevo) === JSON.stringify(anios[a] || {}); anios[a] = nuevo; if (!s.metadata.fromCache) { faltan.delete(a); listo = !faltan.size; } if (!igual) llegaron(); }, falla);
  }
  let guardadas = {};
  const demAnios = {};
  function conectarDemanda() { for (const a of ANIOS) db.doc('demanda/' + a).onSnapshot(s => { const x = s.data() || {}, antes = Object.keys(dem).length; demAnios[a] = x.d || {}; envio = x.envio || ''; dem = {}; for (const y in demAnios) for (const f in demAnios[y]) dem[f] = deTexto(demAnios[y][f]); if (!antes && Object.keys(dem).length) ver = 'dif'; pintar(); }, () => {}); }
  async function guardarDemanda(d) {
    if (!db) return estado('No se pudo guardar la demanda.'); estado('Guardando la demanda…'); const c = {}; for (const f in d) (c[f.slice(0, 4)] ||= {})[f] = aTexto(d[f]);
    try { for (const a in c) { if (!demAnios[a]) throw 0; await db.doc('demanda/' + a).set({ d: { ...demAnios[a], ...c[a] } }); } estado('Demanda guardada.'); } catch { estado('No se pudo guardar la demanda. Esperá un momento y volvé a subir el archivo.'); }
  }
  $('clave').onclick = async () => { const m = $('clave-r'); $('clave').disabled = true; m.textContent = 'Creando la clave…'; try { const { clave } = await Datos.pedir('cajasClaveDemanda'); await Archivos.guardar('clave.txt', clave); m.textContent = 'Se descargó clave.txt. Guardalo en la carpeta del programa de envío y no lo compartas. La clave anterior ya no sirve.'; } catch (x) { m.textContent = x.message; } $('clave').disabled = false; };

  // ---------- cargar archivo
  function revisar() {
    const col = abierto.col, r = abierto.r = col.fecha < 0 ? { v: {}, usadas: 0, mal: { fecha: 0, hora: 0 } } : Lector.juntar(abierto), fs = Object.keys(r.v).sort(); let t = 0, a = 0, c = 0; for (const f of fs) for (const x of Object.values(r.v[f])) { t += x[0]; a += x[1]; c = Math.max(c, x[2]); }
    const horas = new Set(fs.flatMap(f => Object.keys(r.v[f]))).size, av = [];
    if (r.mal.fecha) av.push(`${pl(r.mal.fecha, 'fila', 'filas')} sin fecha válida (los totales quedan afuera)`); if (r.mal.hora) av.push(`${pl(r.mal.hora, 'fila', 'filas')} sin hora válida`); if (fs.length && horas < 2) av.push('todas las ventas caen en la misma hora: hace falta la hora de cada venta');
    if (!c) av.push('sin la caja no se puede medir el ritmo de atención'); $('d-ok').disabled = !fs.length || horas < 2;
    $('d-res').textContent = fs.length ? `Entendí ${pl(fs.length, 'día', 'días')}, del ${larga(fs[0])} al ${larga(fs.at(-1))}: ${num(t)} tickets${a ? `, ${num(a)} artículos` : ''}${c ? ` y hasta ${c} cajas a la vez` : ''}.${av.length ? ' Atención: ' + av.join('; ') + '.' : ''}` : 'Con estas columnas no encontré ninguna venta.';
  }
  $('archivo').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; estado('Leyendo el archivo…');
    try { abierto = await Lector.abrir(f); estado(''); } catch (x) { return estado(/^No /.test(x.message) ? x.message : 'No pude leer el archivo. Tiene que ser .xlsx, .xls, .csv o .json.'); }
    $('d-ok').textContent = abierto.demanda ? 'Usar esta demanda' : 'Usar estas ventas'; $('d-tit').textContent = abierto.demanda ? 'Demanda horaria de La Plata' : 'Revisá las columnas';
    if (abierto.demanda) { const fs = Object.keys(abierto.demanda).sort(); $('d-hoja').textContent = 'Son los cajeros sugeridos por hora. No se cargan legajos ni nombres.'; $('d-col').innerHTML = ''; $('d-ok').disabled = false; $('d-res').textContent = `${pl(fs.length, 'día', 'días')}, del ${larga(fs[0])} al ${larga(fs.at(-1))}. Reemplaza lo que hubiera de esas fechas.`; return $('dlg').showModal(); }
    $('d-hoja').textContent = `Hoja “${abierto.hoja}”. Fijate que cada dato salga de la columna correcta.`;
    $('d-col').innerHTML = Lector.CAMPOS.map(([k, n]) => `<label>${n}<select id="c-${k}" data-k="${k}"><option value="-1">No está</option>${abierto.cab.map((c, i) => `<option value="${i}" ${abierto.col[k] === i ? 'selected' : ''}>${esc(c || 'Columna ' + (i + 1))}</option>`).join('')}</select></label>`).join('');
    revisar(); $('dlg').showModal();
  };
  $('d-col').onchange = e => { abierto.col[e.target.dataset.k] = +e.target.value; revisar(); };
  $('d-ok').onclick = () => { $('dlg').close(); if (abierto.demanda) { if (muestra) $('ejemplo').onclick(); return guardarDemanda(abierto.demanda); } const v = abierto.r.v; ventas = { ...(muestra ? guardadas : ventas), ...v }; muestra = false; ver = 'dif'; base = sel = null; pintar(); guardarVentas(v); };
  $('ejemplo').onclick = () => { muestra = !muestra; if (muestra) { guardadas = ventas; ventas = ventasEjemplo(); ver = 'dif'; } else ventas = guardadas; base = sel = null; estado(''); pintar(); };
  $('borrar').onclick = () => $('dlg-b').showModal();
  $('b-ok').onclick = async () => { $('dlg-b').close(); try { if (db) for (const a of ANIOS) if (Object.keys(anios[a] || {}).length) await db.doc('vendo/' + a).set({ d: {} }); ventas = {}; ver = 'hay'; base = sel = null; pintar(); estado('Ventas borradas.'); } catch { estado('No se pudieron borrar.'); } };

  // ---------- controles
  const irSemana = n => { semana = S.mas(semana, n * 7); base = null; pintar(); };
  $('ant').onclick = () => { if (semana > '2026-11-29') irSemana(semana === '2026-12-20' ? -3 : -1); }; $('sig').onclick = () => irSemana(semana === '2026-11-29' ? 3 : 1); // entre esas dos no hay horarios, igual que en Horarios
  $('ver').onclick = e => { const v = e.target.dataset.v; if (v) { ver = v; grilla(); } };
  $('grilla').onclick = e => { const c = e.target.dataset.c; if (c) { sel = c.split(',').map(Number); grilla(); $('grilla').querySelector(`[data-c="${c}"]`).focus(); } };
  $('base').oninput = e => { base = +e.target.value; contratos(); };
  $('supuestos').addEventListener('input', e => {
    const k = e.target.id.slice(2), v = e.target.value; if (k === 'nivel') par.nivel = v; else if (k === 'unidad') par.unidad = +v; else if (k === 'ritmo') par.ritmo = { ...(par.ritmo || {}), [R.p.unidad]: +v > 0 ? +v : 0 };
    else if (k === 'ausentismo' && v === '') par.ausentismo = null; else { if (v === '' || !(+v >= +e.target.min && +v <= +e.target.max)) return; par[k] = +v; } base = null; pintar(); guardarPar();
  });
  $('supuestos').addEventListener('focusout', () => setTimeout(campos));
  let tP, visto = false; return {
    mostrar() { if (!visto) { visto = true; semana = Horarios.d; } pintar(); }, conectar,
    cambio(d) { if (d && d !== semana || !visible()) return; clearTimeout(tP); tP = setTimeout(pintar, 0); }
  };
})();
