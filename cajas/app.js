{
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const S = Semanas, N = 50, DIAS = []; { const h = S.hoy(), a = S.mas(h, -7) > '2026-12-23' ? S.mas(h, -7) : '2026-12-23'; for (let f = a, z = S.mas(S.domingo(h), 27); f <= z; f = S.mas(f, 1)) DIAS.push(f); }
const hm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), min = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const lindo = f => new Date(f + 'T12:00').toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');

// ed = lo cambiado a mano en el día: c {persona: caja | 'sin' | 'no'}. Los horarios salen del armado semanal (semanas.js).
let dia = DIAS.find(f => f >= S.hoy() && Object.keys(S.linea(f)).length) || S.hoy(), t = 810, ed = { c: {} }, vista = 'linea', abierta = null, sel = null, D = null, db = null, cortar = null, listo = true, memoria = {}, plegadas = new Set(['luego', 'fin']);
const historia = [], escena = sin3D(() => Escena($('#c')));

// ---------- reparto inicial: quien entra toma la caja de quien sale dentro de 15 minutos; si no hay, abre la primera libre
function reparto(H) {
  const l = Object.keys(H).map(p => ({ p, a: H[p][0], b: H[p][1] })).sort((x, y) => x.a - y.a || y.b - x.b), fin = Array(N + 1).fill(0), r = {};
  for (const g of l) {
    let c = 0; for (let i = 1; i <= N && !c; i++) if (fin[i] && fin[i] >= g.a && fin[i] <= g.a + 15 && fin[i] < g.b) c = i;
    for (let i = 1; i <= N && !c; i++) if (fin[i] <= g.a) c = i;
    r[g.p] = c || 'sin'; if (c) fin[c] = g.b;
  }
  return r;
}
function derivar() {
  const H = S.linea(dia), base = reparto(H), per = {}, caja = {};
  for (let i = 1; i <= N; i++) caja[i] = [];
  for (const p in H) { const s = H[p], c = ed.c[p] ?? base[p] ?? 'sin'; per[p] = { p, n: S.nombre(p), col: S.esColab(p), a: s[0], b: s[1], c }; if (caja[c]) caja[c].push(per[p]); }
  for (const c in caja) { let fin = 0; for (const g of caja[c].sort((x, y) => x.a - y.a || x.b - y.b)) { g.desde = Math.max(g.a, fin); fin = Math.max(fin, g.b); } }
  const ult = Math.max(0, ...Object.values(per).filter(g => g.c !== 'no').map(g => g.b));
  D = { per, caja, ult };
}
const ahora = c => D.caja[c].find(g => g.desde <= t && t < g.b), sigue = c => D.caja[c].find(g => g.desde > t && g.desde < g.b);
function estado(c) { const g = ahora(c); if (!g) return 'cerrada'; const s = sigue(c); return g.b - t <= 30 && g.b < D.ult && !(s && s.desde <= g.b + 15) ? 'sale' : 'abierta'; }
const enBanca = g => g.c !== 'no' && t < g.b && g.a - t <= 60 && !(D.caja[g.c] && g.desde <= t);
const donde = g => g.c === 'no' ? 'no' : t >= g.b ? 'fin' : enBanca(g) ? (g.c === 'sin' && g.a <= t ? 'sin' : 'banca') : D.caja[g.c] && g.desde <= t ? 'caja' : g.c === 'sin' ? 'sin' : 'luego';

// ---------- dibujo
function pintar() {
  derivar(); const ids = Array.from({ length: N }, (_, i) => String(i + 1));
  const lista = ids.map(id => { const g = ahora(id), s = sigue(id); return { id, estado: estado(id), h: g ? hm(g.b) : '', gente: [g && { n: g.n, col: g.col, sel: g.p === sel, t: `${hm(g.a)} a ${hm(g.b)}` }, s && { n: s.n, col: s.col, sel: s.p === sel, t: `entra ${hm(s.a)}` }] }; });
  const gr = [{ ids }]; gr.linea = vista !== 'filas'; escena.unidades(lista, gr);
  const b = Object.values(D.per).filter(enBanca).sort((x, y) => x.a - y.a || x.n.localeCompare(y.n)); escena.banca(b.map(g => ({ id: g.p, n: g.n, h: hm(g.a), sel: g.p === sel })));
  $('#reloj').textContent = hm(t); $('#hora').value = t; $('#hora').setAttribute('aria-valuetext', hm(t)); $('#dia').value = dia;
  document.querySelectorAll('#vista button').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === vista)); $('#deshacer').disabled = !historia.length;
  const e = ids.map(estado), n = x => e.filter(y => y === x).length;
  $('#cuentas').innerHTML = [['abierta', n('abierta') + n('sale'), 'Abiertas'], ['banca', b.length, 'En la banca'], ['sale', n('sale'), 'Sin relevo', n('sale')], ['cerrada', n('cerrada'), 'Cerradas']].map(([k, c, q, mal]) => `<button data-c="${k}" class="k-${k} ${mal ? 'mal' : ''}">${q}<b>${c}</b></button>`).join('');
  bandeja(); if (abierta) ficha();
}
const AREAS = { banca: 'Banca de relevo', sin: 'Sin caja', luego: 'Entran más tarde', fin: 'Ya salieron', no: 'No vienen' };
const detalle = (g, a) => a === 'fin' ? 'salió ' + hm(g.b) : a === 'no' ? '' : hm(g.a) + (D.caja[g.c] ? ` · caja ${g.c}` : '');
const chip = (g, a) => `<button class="chip ${g.col ? 'col' : ''} ${g.p === sel ? 'sel' : ''}" data-p="${esc(g.p)}"><span>${esc(g.n)}</span><small>${detalle(g, a)}</small></button>`;
function bandeja() {
  const B = $('#bandeja'), top = B.scrollTop, l = Object.values(D.per).sort((x, y) => x.a - y.a || x.n.localeCompare(y.n));
  B.innerHTML = Object.entries(AREAS).map(([a, q]) => { const g = l.filter(x => donde(x) === a); return `<section class="area ${a === 'sin' ? 'sin' : ''} ${g.length ? 'hay' : ''}" ${a === 'sin' || a === 'no' ? `data-area="${a}"` : ''}><h2><button aria-expanded="${!plegadas.has(a)}" data-pl="${a}">${q}<span>${g.length}</span></button></h2>${plegadas.has(a) ? '' : g.map(x => chip(x, a)).join('') || `<p class="nada">${a === 'banca' ? 'Nadie entra en la próxima hora' : a === 'no' ? 'Soltá acá a quien falta' : a === 'sin' ? 'Todos tienen caja' : 'Nadie'}</p>`}</section>`; }).join('');
  B.scrollTop = top;
}
let vuelta = {};
$('#cuentas').onclick = e => { const k = e.target.closest('button')?.dataset.c; if (!k) return; if (k === 'banca') return ver('banca'); const l = Object.keys(D.caja).filter(c => estado(c) === k || (k === 'abierta' && estado(c) === 'sale')); if (!l.length) return; vuelta[k] = ((vuelta[k] ?? -1) + 1) % l.length; escena.ir(l[vuelta[k]]); abrir(l[vuelta[k]]); };

// ---------- cambios y guardado
let tG = null, guardando = false;
function guardar() { memoria[dia] = ed; if (!db) return; const f = dia, d = JSON.parse(JSON.stringify(ed)); clearTimeout(tG); guardando = true; tG = setTimeout(async () => { try { await db.doc('dias/' + f).set(d); nota(); } catch { nota('No se pudo guardar el último cambio. Tu acceso puede ser de solo lectura.'); } guardando = false; }, 300); }
function nota(m) { $('#nota').textContent = (m || (db ? 'Los cambios se guardan solos.' : 'Sin conexión para guardar: los cambios se pierden al cerrar.')) + ' Los horarios salen del armado semanal (menú Horarios). El número de caja es un reparto automático hasta que lo cambies.'; }
function cambiar(f, msg) { if (!listo) return avisar('Esperá a que termine de cargar el día.'); historia.push({ dia, ed }); if (historia.length > 60) historia.shift(); ed = JSON.parse(JSON.stringify(ed)); f(ed); guardar(); pintar(); if (msg) avisar(msg, true); }
function deshacer() { const h = historia.pop(); if (!h) return; if (h.arm) { S.poner(...h.arm); return pintar(); } if (h.dia !== dia) { avisar('Ese cambio era de otro día'); return pintar(); } ed = h.ed; guardar(); pintar(); }
let tA; function avisar(m, des) { const a = $('#aviso-mov'); a.innerHTML = `<span>${esc(m)}</span>${des ? '<button>Deshacer</button>' : ''}`; a.hidden = false; a.querySelector('button')?.addEventListener('click', () => { a.hidden = true; deshacer(); }); clearTimeout(tA); tA = setTimeout(() => a.hidden = true, 5000); }
const choca = (x, y) => Math.min(x.b, y.b) - Math.max(x.a, y.a) > 15;
function mover(p, c) {
  const g = D.per[p]; if (!g || String(g.c) === String(c)) return;
  if (c === 'sin' || c === 'no') return cambiar(e => { e.c[p] = c; }, c === 'no' ? `${g.n} no viene` : `${g.n} quedó sin caja`);
  const otros = D.caja[c].filter(x => choca(x, g)), vieja = D.caja[g.c] ? g.c : 'sin', quedan = vieja === 'sin' ? [] : D.caja[vieja].filter(x => x !== g), van = [], fuera = [];
  for (const o of otros) if (vieja !== 'sin' && ![...quedan, ...van].some(x => choca(x, o))) van.push(o); else fuera.push(o);
  cambiar(e => { e.c[p] = +c; van.forEach(o => e.c[o.p] = +vieja); fuera.forEach(o => e.c[o.p] = 'sin'); }, `${g.n} va a la caja ${c}` + (van.length ? `; ${van.map(o => o.n).join(' y ')} a la ${vieja}` : '') + (fuera.length ? `; ${fuera.map(o => o.n).join(' y ')} sin caja` : ''));
}

// ---------- globo: quién es y a qué hora entra
function quien(h) { return h?.p ? D.per[h.p] : h?.j === 0 && ahora(h.u) || h?.j === 1 && sigue(h.u) || null; }
function globo(g, x, y) {
  const e = $('#globo'); if (!g) return e.hidden = true; const a = donde(g);
  e.innerHTML = `<b>${esc(g.n)}</b>${g.a > t ? 'Entra' : 'Entró'} ${hm(g.a)}, sale ${hm(g.b)}<br>${a === 'caja' ? 'En la caja ' + g.c : D.caja[g.c] ? 'Va a la caja ' + g.c + (g.desde > t ? ' a las ' + hm(g.desde) : '') : 'Sin caja asignada'}${g.col ? '<br>Colaborador de otro sector' : ''}`; e.hidden = false;
  const w = e.offsetWidth, h = e.offsetHeight; e.style.transform = `translate(${Math.max(6, Math.min(innerWidth - w - 6, x - w / 2))}px,${y - h - 18 < 6 ? y + 22 : y - h - 18}px)`;
}

// ---------- arrastre
let arr = null, g = null; const F = $('#fantasma'), can = $('#c'), pts = new Map(), B = $('#bandeja');
function empezar(p, x, y) { globo(); arr = { p }; F.innerHTML = `<div>${esc(D.per[p].n)}</div>`; F.hidden = false; document.body.style.cursor = 'grabbing'; seguir(x, y); }
function destino(x, y) { const el = document.elementFromPoint(x, y); if (el === can) { const h = escena.tocar(x, y); return h?.u ? { c: h.u } : null; } const a = el?.closest('[data-area]'); return a ? { c: a.dataset.area, el: a } : null; }
function seguir(x, y) { arr.x = x; arr.y = y; F.style.transform = `translate(${x}px,${y}px)`; const d = destino(x, y); arr.d = d; escena.resaltar(d && !d.el ? d.c : null); document.querySelectorAll('.sobre').forEach(e => e.classList.remove('sobre')); d?.el?.classList.add('sobre'); }
function soltar(ok) { const a = arr; arr = null; F.hidden = true; document.body.style.cursor = ''; escena.resaltar(null); document.querySelectorAll('.sobre').forEach(e => e.classList.remove('sobre')); if (ok && a.d) { sel = null; mover(a.p, a.d.c); } pintar(); }
setInterval(() => { if (!arr) return; const b = can.getBoundingClientRect(), m = 46, { x, y } = arr; if (x < b.left || x > b.right || y < b.top || y > b.bottom) return; const dx = x < b.left + m ? 14 : x > b.right - m ? -14 : 0; if (dx) { escena.mover(dx, 0); seguir(x, y); } }, 30);
can.addEventListener('contextmenu', e => e.preventDefault());
can.addEventListener('pointerdown', e => {
  can.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); document.activeElement?.blur?.(); globo();
  if (pts.size === 2) { clearTimeout(g?.t); if (arr) soltar(false); const [a, b] = [...pts.values()]; g = { dos: Math.hypot(a[0] - b[0], a[1] - b[1]) }; return; }
  const h = escena.tocar(e.clientX, e.clientY), q = quien(h); g = { x: e.clientX, y: e.clientY, ux: e.clientX, uy: e.clientY, h, q, gira: e.button > 0 || e.shiftKey, toque: e.pointerType === 'touch' };
  if (g.toque && q) g.t = setTimeout(() => { if (g && !g.movio) { navigator.vibrate?.(15); empezar(q.p, g.ux, g.uy); } }, 300);
});
can.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) { if (!arr && e.pointerType === 'mouse') { const h = escena.tocar(e.clientX, e.clientY); can.classList.toggle('mano', !!h); globo(quien(h), e.clientX, e.clientY); } return; }
  pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (g?.dos) { if (pts.size < 2) return; const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); escena.zoom(g.dos / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.dos = d; return; }
  if (arr) return seguir(e.clientX, e.clientY); if (!g) return;
  if (!g.movio && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 6) return;
  if (!g.movio) { g.movio = true; clearTimeout(g.t); if (g.q && !g.toque && !g.gira) return empezar(g.q.p, e.clientX, e.clientY); can.classList.add('pan'); }
  g.gira ? escena.girar(e.clientX - g.ux, e.clientY - g.uy) : escena.mover(e.clientX - g.ux, e.clientY - g.uy); g.ux = e.clientX; g.uy = e.clientY;
});
can.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') globo(); });
function fin(e) {
  if (!pts.delete(e.pointerId)) return; can.classList.remove('pan'); clearTimeout(g?.t); if (arr) { soltar(e.type === 'pointerup'); g = null; return; }
  const k = g; if (!pts.size) g = null; if (!k || k.dos || k.movio || k.gira || e.type !== 'pointerup') return;
  if (sel && k.h?.u) { const s = sel; sel = null; mover(s, k.h.u); return pintar(); }
  if (k.q && (k.h.p || k.h.cara)) return globo(k.q, e.clientX, e.clientY);
  if (!k.h?.u) { sel = null; cerrar(); return pintar(); } abrir(k.h.u);
}
can.addEventListener('pointerup', fin); can.addEventListener('pointercancel', fin);
can.addEventListener('wheel', e => { e.preventDefault(); globo(); escena.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 30 : 1))) * .0032), e.clientX, e.clientY); }, { passive: false });
let gb = null;
B.addEventListener('pointerdown', e => { const c = e.target.closest('.chip'); if (!c) return; gb = { id: e.pointerId, x: e.clientX, y: e.clientY, p: c.dataset.p, toque: e.pointerType === 'touch' }; if (gb.toque) gb.t = setTimeout(() => { if (gb) { navigator.vibrate?.(15); gb.act = true; empezar(gb.p, gb.x, gb.y); } }, 300); });
addEventListener('pointermove', e => { if (!gb || e.pointerId !== gb.id) return; if (gb.act) return seguir(e.clientX, e.clientY); if (Math.hypot(e.clientX - gb.x, e.clientY - gb.y) > 6) { if (gb.toque) { clearTimeout(gb.t); gb = null; } else { gb.act = true; empezar(gb.p, e.clientX, e.clientY); } } });
const finB = e => { if (!gb || e.pointerId !== gb.id) return; clearTimeout(gb.t); if (gb.act) { soltar(e.type === 'pointerup'); B.dataset.no = 1; setTimeout(() => delete B.dataset.no, 0); } gb = null; };
addEventListener('pointerup', finB); addEventListener('pointercancel', finB); B.addEventListener('touchmove', e => { if (arr) e.preventDefault(); }, { passive: false }); B.addEventListener('contextmenu', e => { if (e.target.closest('.chip')) e.preventDefault(); });
B.addEventListener('click', e => {
  if (B.dataset.no) return; const c = e.target.closest('.chip'), pl = e.target.closest('[data-pl]'), a = e.target.closest('[data-area]');
  if (sel && a && c?.dataset.p !== sel) { const s = sel; sel = null; mover(s, a.dataset.area); return pintar(); }
  if (c) { sel = sel === c.dataset.p ? null : c.dataset.p; if (sel) avisar(`${D.per[sel].n}: tocá la caja de destino`); return pintar(); }
  if (pl) { const k = pl.dataset.pl; plegadas.has(k) ? plegadas.delete(k) : plegadas.add(k); bandeja(); B.querySelector(`[data-pl="${k}"]`)?.focus(); }
});
addEventListener('keydown', e => {
  if ($('#todo').hidden) return;
  if (e.key === 'Escape') { if (arr) soltar(false); else if (sel) { sel = null; pintar(); } else cerrar(); globo(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !/INPUT|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); deshacer(); }
  const fl = { ArrowLeft: [70, 0], ArrowRight: [-70, 0], ArrowUp: [0, 70], ArrowDown: [0, -70] }[e.key]; if (fl && /BODY|CANVAS/.test(document.activeElement.tagName)) { e.preventDefault(); escena.mover(...fl); }
});

// ---------- ficha de la caja
function abrir(c) { abierta = c; escena.seleccionar(c); ficha(); }
function cerrar() { abierta = null; $('#ficha').hidden = true; escena.seleccionar(null); }
function ficha() {
  const c = abierta, el = $('#ficha'), op = Array.from({ length: N }, (_, i) => i + 1).filter(i => i != c).map(i => `<option value="${i}">Caja ${i}</option>`).join(''), libres = Object.values(D.per).filter(g => g.c != c).sort((x, y) => (x.c === 'sin' ? 0 : 1) - (y.c === 'sin' ? 0 : 1) || x.n.localeCompare(y.n));
  el.innerHTML = `<h2>Caja ${c}<small></small><button id="f-x" aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></h2>${D.caja[c].map(g => `<div class="per" data-p="${esc(g.p)}"><b>${esc(g.n)}</b><div class="dos"><label>Entra<input type="time" step="900" data-h="0" value="${hm(g.a)}"></label><label>Sale<input type="time" step="900" data-h="1" value="${hm(g.b)}"></label></div>${g.desde - g.a > 15 ? '<p class="warn">Se pisa con el turno anterior</p>' : ''}<label>Mover a<select data-m><option value="">Elegir…</option><option value="sin">Sin caja</option><option value="no">No viene</option>${op}</select></label></div>`).join('') || '<p class="nada">Nadie asignado en el día.</p>'}<label>Agregar persona<select id="f-mas"><option value="">Elegir…</option>${libres.map(g => `<option value="${esc(g.p)}">${esc(g.n)}, ${hm(g.a)} a ${hm(g.b)}${D.caja[g.c] ? ' (caja ' + g.c + ')' : ''}</option>`).join('')}</select></label>`;
  el.hidden = false;
}
$('#ficha').onclick = e => { if (e.target.closest('#f-x')) cerrar(); };
$('#ficha').onchange = e => {
  const x = e.target, p = x.closest('.per')?.dataset.p; if (x.id === 'f-mas') return x.value && mover(x.value, abierta); if (!p) return; if ('m' in x.dataset) return x.value && mover(p, x.value);
  const q = D.per[p], h = [q.a, q.b]; if (!x.value) return ficha(); h[+x.dataset.h] = min(x.value); if (h[1] <= h[0]) { avisar('La salida tiene que ser después de la entrada'); return ficha(); } const d = S.domingo(dia), i = S.aF(dia).getUTCDay(); if (!S.lista(d)) return avisar('Esperá a que termine de cargar la semana.'); historia.push({ arm: [d, S.poner(d, { [p]: { [i]: S.lindo(h[0]) + ' a ' + S.lindo(h[1]) } })] }); pintar(); avisar(`${q.n}: ${hm(h[0])} a ${hm(h[1])}`, true);
};

// ---------- día, hora y vista
function irDia(f) {
  if (cortar && guardando) return setTimeout(() => irDia(f), 200); dia = f; sel = null; vuelta = {}; cortar?.(); cortar = null; ed = memoria[f] || { c: {} }; listo = !db;
  if (db) { const a = setTimeout(() => nota('La conexión para guardar está tardando.'), 10000); cortar = db.doc('dias/' + f).onSnapshot(s => { if (f !== dia || (!s.exists && s.metadata.fromCache) || guardando) return; if (!s.metadata.fromCache) { listo = true; clearTimeout(a); nota(); } const d = s.exists ? s.data() : {}; ed = { c: { ...d.c } }; if (!arr) pintar(); }, () => { clearTimeout(a); nota('Se cortó la conexión con los datos guardados. Volvé a abrir la página.'); }); }
  pintar();
}
$('#dia').innerHTML = DIAS.map(f => `<option value="${f}">${lindo(f)}</option>`).join(''); $('#dia').onchange = e => irDia(e.target.value);
const paso = n => { const f = DIAS[DIAS.indexOf(dia) + n]; if (f) irDia(f); }; $('#dia-ant').onclick = () => paso(-1); $('#dia-sig').onclick = () => paso(1);
$('#hora').oninput = e => { t = +e.target.value; globo(); pintar(); };
$('#ahora').onclick = () => { const d = new Date(), f = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; t = Math.max(360, Math.min(1305, Math.floor((d.getHours() * 60 + d.getMinutes()) / 15) * 15)); if (DIAS.includes(f)) { if (f !== dia) return irDia(f); } else avisar('Hoy no tiene planificación cargada; te muestro la hora actual en este día.'); pintar(); };
let rep = null; $('#play').onclick = () => { if (rep) { clearInterval(rep); rep = null; } else { if (t >= 1305) t = 360; rep = setInterval(() => { if (arr) return; t += 15; if (t >= 1305) { t = 1305; clearInterval(rep); rep = null; ico(); } pintar(); }, 900); } ico(); };
const ico = () => { $('#play path').setAttribute('d', rep ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z'); $('#play').setAttribute('aria-label', rep ? 'Pausar' : 'Pasar el día'); };
function ver(v) { vista = v; cerrar(); globo(); pintar(); v === 'filas' ? escena.encuadrar() : v === 'banca' ? escena.aBanca() : escena.calle(); }
$('#vista').onclick = e => { if (e.target.dataset.v) ver(e.target.dataset.v); };
$('#cam').onclick = e => { const z = +e.target.dataset.z; if (z) escena.zoom(z); };
$('#deshacer').onclick = deshacer;

// ---------- buscar
$('#buscar').oninput = e => { const q = plano(e.target.value.trim()), ul = $('#halla'); if (!q) return ul.hidden = true; const n = q.replace(/^caja\s*/, ''); ul.innerHTML = (D.caja[n] ? `<li><button data-u="${esc(n)}">Caja ${esc(n)}</button></li>` : '') + Object.values(D.per).filter(g => plano(g.n).includes(q)).slice(0, 10).map(g => `<li><button data-q="${esc(g.p)}">${esc(g.n)}<small>${hm(g.a)}${D.caja[g.c] ? ' · caja ' + g.c : ''}</small></button></li>`).join('') || '<li class="nada">Sin resultados para este día</li>'; ul.hidden = false; };
$('#buscar').onkeydown = e => { if (e.key === 'Enter') $('#halla button')?.click(); };
$('#halla').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#halla').hidden = true; $('#buscar').value = ''; if (vista === 'banca') vista = 'linea'; let u = b.dataset.u; if (!u) { sel = b.dataset.q; const c = D.per[sel].c; if (D.caja[c]) u = String(c); } pintar(); if (u) { escena.ir(u); abrir(u); } };
addEventListener('pointerdown', e => { if (!e.target.closest('.buscar')) $('#halla').hidden = true; });

// ---------- mapa de la línea
const mapaC = $('#mapa'), COL = { abierta: '#002e9d', sale: '#e81911', cerrada: '#aab3c2' }; let mk = null;
let charlas = null;
escena.alMapa(() => {
  charlas?.ubicar();
  const m = escena.mapa(), w = mapaC.clientWidth, h = mapaC.clientHeight, r = Math.min(devicePixelRatio || 1, 2), x = mapaC.getContext('2d'); mapaC.classList.toggle('no', vista === 'filas'); if (!w || !h || vista === 'filas') return;
  if (mapaC.width !== Math.round(w * r)) { mapaC.width = Math.round(w * r); mapaC.height = Math.round(h * r); }
  const e = (w - 18) / m.w; mk = { e, w }; x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); for (const c of m.cajas) { x.fillStyle = COL[c.e]; x.fillRect(w / 2 + c.x * e - 1.2, 12, 2.4, h - 24); }
  if (m.vista) { const a = Math.max(3, w / 2 + Math.min(m.vista[2][0], m.vista[3][0]) * e), b = Math.min(w - 3, w / 2 + Math.max(m.vista[2][0], m.vista[3][0]) * e); x.strokeStyle = '#002e9d'; x.lineWidth = 1.6; x.fillStyle = '#002e9d1a'; x.beginPath(); x.rect(a, 5, b - a, h - 10); x.fill(); x.stroke(); }
});
const enMapa = e => { if (mk) escena.irA((e.clientX - mapaC.getBoundingClientRect().left - mk.w / 2) / mk.e, 4); };
mapaC.onpointerdown = e => { mapaC.setPointerCapture(e.pointerId); if (vista === 'banca') { vista = 'linea'; pintar(); } enMapa(e); }; mapaC.onpointermove = e => { if (e.buttons) enMapa(e); };

// ---------- charlas de la banca
charlas = Charlas({ lona: $('#lona'), escena, datos: () => ({ dia, t, per: D.per, hm }) });
$('#charla').onclick = () => { const v = $('#charla').getAttribute('aria-pressed') !== 'true'; $('#charla').setAttribute('aria-pressed', v); charlas.prender(v); };

// ---------- arranque
irDia(dia); nota(window.claude?.use ? 'Conectando para guardar los cambios…' : ''); $('#puerta').hidden = true;
document.fonts?.load('700 40px Poppins').then(() => document.fonts.load('600 40px Poppins')).then(() => { escena.redibujar(); pintar(); }).catch(() => {});
S.alCambiar(d => { Horarios.cambio(d); Vendo.cambio(d); if (!d || d === S.domingo(dia)) { if (!arr) pintar(); } });
window.claude?.use?.('db').then(d => { db = d; Horarios.conexion(!!d); Vendo.conectar(d); if (!d) return nota(); S.conectar(d); if (historia.length) { const x = ed; irDia(dia); avisar('Se conectó el guardado: revisá los cambios hechos antes.'); void x; } else irDia(dia); }).catch(() => { nota(); Horarios.conexion(false); Vendo.conectar(null); });
// ---------- menú
function irA(v, ya) {
  const h = v === 'horarios', q = v === 'vendo'; $('#todo').hidden = h || q; $('#horarios').hidden = !h; $('#vendo').hidden = !q; document.querySelectorAll('[data-ir]').forEach(b => b.setAttribute('aria-current', b.dataset.ir === v ? 'page' : 'false')); menu(false); globo(); $('#aviso-mov').hidden = true; if (h) Horarios.mostrar(); else if (q) Vendo.mostrar(); else if (!ya) pintar(); if (!ya) location.hash = v;
}
function menu(v) { document.body.classList.toggle('riel', v); $('#velo').hidden = !v; }
document.querySelectorAll('.b-menu').forEach(b => b.onclick = () => menu(true)); $('#velo').onclick = () => menu(false);
$('#riel-l').onclick = e => { const b = e.target.closest('[data-ir]'); if (b) irA(b.dataset.ir); };
const ruta = () => irA(['#horarios', '#vendo'].includes(location.hash) ? location.hash.slice(1) : 'linea', true); addEventListener('hashchange', ruta); ruta();
// VenDo es para quien arma los horarios: a quien sólo puede ver no se le muestra (las ventas, además, no se le entregan)
window.claude?.use?.('user').then(async u => { if (u && await u.can('data.write') === false) { $('[data-ir=vendo]').remove(); if (location.hash === '#vendo') irA('linea'); } }).catch(() => {});
window.App = { escena, charlas, reparto, avisar, get D() { return D; }, set t(v) { t = v; pintar(); } };
}
