// Pantalla "Horarios": armado semanal por persona, impresión y archivo para RRHH.
window.Horarios = (() => {
  const $ = s => document.querySelector(s), S = Semanas, esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const LET = 'DLMMJVS', DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], fino = matchMedia('(pointer: fine)').matches;
  const TURNOS = ['6 a 14', '7 a 15', '8 a 16', '9 a 17', '13:45 a 21:45', '14 a 22', '11 a 20', '12 a 21', '10 a 21', '13 a 21', '19 a 3'], OTROS = ['FRANCO', 'VACACIONES', 'FERIADO', 'COMPENSATORIO', 'LIBRE', 'CARPETA', 'LICENCIA'];
  let d = S.domingo(S.hoy()), sel = null, modo = 'uno', soloRev = false, solapa = 'turno', conecta = null, malG = false, estadoG = ''; if (S.aF(S.hoy()).getUTCDay() > 2) d = S.mas(d, 7);
  const historia = [], visible = () => !$('#horarios').hidden, T = $('#h-tabla');

  // ---------- grilla
  const corto = t => { const h = S.leer(t); return h ? `${S.lindo(h[0])} a ${S.lindo(h[1])}` : t; };
  const mini = t => /^vac|^vcac/i.test(t) ? 'Vac.' : /^compens/i.test(t) ? 'Comp.' : /^lic/i.test(t) ? 'Lic.' : /^feriado/i.test(t) ? 'Feriado' : t.slice(0, 7);
  function dentro(t) { const h = S.leer(t); return !t ? '<i>+</i>' : h ? `${S.lindo(h[0])} <em>a</em> ${S.lindo(h[1])}` : `<span class="l">${esc(t.length > 13 ? t.slice(0, 12) + '…' : t)}</span><span class="c">${esc(mini(t))}</span>`; }
  const celda = (p, i) => { const t = S.texto(d, p, i); return `<button class="t ${S.clase(t)}${sel && sel.p === p && sel.i === i ? ' ya' : ''}" data-i="${i}" title="${esc(t)}" aria-label="${DIAS[i]}: ${esc(t ? corto(t) : 'sin cargar')}${S.horas(d, p, i) ? ', ' + esc(S.detalle(d, p, i)) : ''}">${dentro(t)}${det(p, i)}</button>`; };
  function det(p, i) { const x = S.horas(d, p, i); return x ? `<small class="d ${x > 0 ? 'mas' : 'menos'}"><span class="l">${S.hs(x)} ${x > 0 ? 'créd.' : 'déb.'}</span><span class="c">${x > 0 ? '+' : '−'}${S.num(x)} h</span></small>` : ''; }
  function fila(p) { const q = S.persona(p), m = S.problemas(d, p); return `<div class="r" data-p="${esc(p)}"><div class="n"><small>${q.l || 's/leg.'}</small><b>${esc(q.n)}</b>${sal(p)}${m.length ? `<span class="pr">${esc(m.join('. '))}</span>` : ''}${S.nota(d, p) ? `<span class="ob">${esc(S.nota(d, p))}</span>` : ''}</div>${[0, 1, 2, 3, 4, 5, 6].map(i => celda(p, i)).join('')}</div>`; }
  function sal(p) { const { c, b } = S.saldo(d, p); return c || b ? `<span class="sal">Semana: ${[c && S.hs(c) + ' créd.', b && S.hs(b) + ' déb.'].filter(Boolean).join(' y ')}</span>` : ''; }
  const pasa = p => { const q = plano($('#h-buscar').value.trim()), x = S.persona(p); return (!q || plano(x.n).includes(q) || String(x.l || '').startsWith(q)) && (!soloRev || S.problemas(d, p).length || (sel && sel.p === p)); };
  function cabeza() {
    const g = S.gente(d), n = [0, 1, 2, 3, 4, 5, 6].map(i => g.reduce((a, { l }) => a + l.filter(p => S.leer(S.texto(d, p, i))).length, 0)), hoy = S.hoy();
    return `<div class="r cab"><div class="n">Trabajan por día</div>${n.map((c, i) => `<div class="${S.mas(d, i) === hoy ? 'hoy' : ''}">${LET[i]} ${S.corta(S.mas(d, i))}<b>${c}</b></div>`).join('')}</div>`;
  }
  function pintar() {
    if (!visible()) return; const s = S.abrir(d), g = S.gente(d), rev = g.reduce((a, { l }) => a + l.filter(p => S.problemas(d, p).length).length, 0), arriba = $('#h-zona').scrollTop, lleno = g.some(({ l }) => l.some(p => S.fila(d, p).some(Boolean)));
    $('#s-txt').textContent = `${S.corta(d)} al ${S.corta(S.mas(d, 6))}`; $('#h-rev').innerHTML = `Para revisar <b>${lleno ? rev : 0}</b>`; $('#h-rev').setAttribute('aria-pressed', soloRev); $('#h-rev').disabled = !lleno; $('#h-des').disabled = !historia.length;
    $('#h-imp').disabled = $('#h-nov').disabled = $('#h-rrhh').disabled = !lleno; nota(s);
    let h = ''; for (const { s, l } of g) { const v = l.filter(pasa); if (v.length) h += `<h2>${esc(s.toLowerCase().replace(/^\S/, c => c.toUpperCase()).replace(/nini on line/i, 'Nini online'))}<small>${v.length}</small></h2>` + v.map(fila).join(''); }
    T.innerHTML = cabeza() + (lleno || $('#h-buscar').value ? '' : `<div class="nueva"><b>Esta semana todavía no está armada.</b><p>Traé los horarios y francos de otra semana y cambiá sólo lo que sea distinto, o tocá un día para cargarlo a mano.</p><button class="pri" data-traer>Traer otra semana</button></div>`) + (h || '<p class="nada">No hay nadie con esa búsqueda.</p>'); $('#h-zona').scrollTop = arriba;
  }
  function nota(s) { $('#h-nota').textContent = conecta === null && window.claude?.use ? 'Conectando para guardar…' : !conecta ? 'Sin conexión para guardar: los cambios se pierden al cerrar.' : s.mal || malG ? 'No se pudo guardar el último cambio. Revisá la conexión o tu permiso de edición.' : !s.listo ? 'Cargando lo guardado…' : estadoG === 'guardando' ? 'Guardando…' : 'Los cambios se guardan solos.'; }
  function repintar(p) { const r = T.querySelector(`.r[data-p="${CSS.escape(p)}"]`); if (!r) return pintar(); const x = document.createElement('div'); x.innerHTML = fila(p); r.replaceWith(x.firstChild); const c = T.querySelector('.cab'); x.innerHTML = cabeza(); c.replaceWith(x.firstChild); }

  // ---------- cambios
  function poner(c, msg) { if (!S.lista(d)) return avisar('Esperá a que termine de cargar la semana.'); historia.push([d, S.poner(d, c)]); if (historia.length > 80) historia.shift(); if (msg) avisar(msg, true); return true; }
  function deshacer() { const h = historia.pop(); if (!h) return; if (h[0] !== d) { d = h[0]; cerrar(); } S.poner(...h); pintar(); if (sel) editor(); }
  let tA; function avisar(m, des) { const a = $('#aviso-mov'); a.innerHTML = `<span>${esc(m)}</span>${des ? '<button>Deshacer</button>' : ''}`; a.hidden = false; a.querySelector('button')?.addEventListener('click', () => { a.hidden = true; deshacer(); }); clearTimeout(tA); tA = setTimeout(() => a.hidden = true, 5000); }
  function aplicar(t) {
    const { p, i } = sel, dd = modo === 'uno' ? [i] : modo === 'lab' ? [1, 2, 3, 4, 5, 6] : [0, 1, 2, 3, 4, 5, 6]; if (!poner({ [p]: Object.fromEntries(dd.flatMap(x => [[x, t], ['x' + x, null], ['e' + x, null]])) })) return;
    if (modo === 'uno') mover(1); else { modo = 'uno'; const l = orden(); elegir(l[l.indexOf(p) + 1] || p, 0); }
  }
  const orden = () => [...T.querySelectorAll('.r[data-p]')].map(r => r.dataset.p);
  function mover(n, abajo) { let { p, i } = sel; const l = orden(), k = l.indexOf(p); if (abajo) p = l[k + abajo] || p; else { i += n; if (i > 6) { if (!l[k + 1]) i = 6; else { i = 0; p = l[k + 1]; } } if (i < 0) { if (!k) i = 0; else { i = 6; p = l[k - 1]; } } } elegir(p, i); }

  // ---------- panel para cargar
  function elegir(p, i) {
    const a = sel; sel = { p, i }; if (a) T.querySelector('.ya')?.classList.remove('ya'); const c = T.querySelector(`.r[data-p="${CSS.escape(p)}"] [data-i="${i}"]`); c?.classList.add('ya'); editor(); document.body.classList.add('ed');
    const r = c?.closest('.r'); if (r) { const z = $('#h-zona').getBoundingClientRect(), b = r.getBoundingClientRect(); if (innerWidth <= 820) $('#h-zona').scrollTop += b.top - z.top - 54; else if (b.top < z.top + 52) $('#h-zona').scrollTop += b.top - z.top - 60; else if (b.bottom > z.bottom) $('#h-zona').scrollTop += b.bottom - z.bottom + 12; }
  }
  function cerrar() { sel = null; $('#h-ed').hidden = true; document.body.classList.remove('ed'); T.querySelector('.ya')?.classList.remove('ya'); }
  function editor() {
    const { p, i } = sel, q = S.persona(p), t = S.texto(d, p, i), h = S.leer(t), E = $('#h-ed'), hm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), igual = x => t && (S.leer(x) ? h && String(S.leer(x)) === String(h) : plano(x) === plano(t));
    const b = x => `<button data-t="${x}" class="${S.clase(x)}" aria-pressed="${!!igual(x)}">${x[0] > '9' ? x[0] + x.slice(1).toLowerCase() : x}</button>`;
    E.innerHTML = `<div class="tit"><h2>${esc(q.n)}<small>${DIAS[i]} ${S.corta(S.mas(d, i))}${t ? ' · ' + esc(corto(t)) : ''}</small></h2><button data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="sol" role="tablist">${[['turno', 'Turno'], ['horas', 'Crédito y débito'], ['mas', 'Observación']].map(([k, n]) => `<button role="tab" data-s="${k}" aria-selected="${solapa === k}">${n}</button>`).join('')}</div>` + (solapa === 'horas' ? panelHoras(p, i) : solapa === 'mas' ? `<label>Observación (sale en la columna Firma)<input id="e-o" maxlength="80" value="${esc(S.nota(d, p))}"></label>
      <button class="lk pel" data-baja>Quitar de la planilla</button>` : `<div class="modo" role="group" aria-label="Aplicar a">${[['uno', 'Este día'], ['lab', 'Lunes a sábado'], ['sem', 'Toda la semana']].map(([k, n]) => `<button data-m="${k}" aria-pressed="${modo === k}">${n}</button>`).join('')}</div>
      <div class="ch">${TURNOS.map(b).join('')}</div><div class="ch">${OTROS.map(b).join('')}<button data-t="" class="vacia">Vaciar</button></div>
      <form id="e-otro"><label>Entra<input id="e-a" type="time" step="900" value="${h ? hm(h[0]) : ''}"></label><label>Sale<input id="e-b" type="time" step="900" value="${h ? hm(h[1]) : ''}"></label><button>Poner</button></form>`); E.hidden = false; if (fino) (E.querySelector('[aria-pressed=true][data-t]') || E.querySelector('[data-t], [aria-selected=true]')).focus({ preventScroll: true });
  }
  function panelHoras(p, i) {
    const x = S.horas(d, p, i), h = S.leer(S.texto(d, p, i)), r = S.real(d, p, i), e = S.dato(d, p, 'e' + i), t = x > 0 ? 'c' : x < 0 ? 'd' : '', n = S.dato(d, p, 'n' + i), pr = S.programadas(d, p, i), l = S.lindo;
    const b = (v, k, q) => `<button data-e="${k}" aria-pressed="${v}">${q}</button>`;
    return `<div class="modo" role="group" aria-label="Tipo de horas">${[['', 'Sin horas'], ['c', 'Crédito'], ['d', 'Débito']].map(([k, q]) => `<button data-h="${k}" aria-pressed="${t === k}">${q}</button>`).join('')}</div>` +
      (t ? `<div class="paso"><button data-p="-0.5" aria-label="Media hora menos">−</button><output>${S.hs(x)}</output><button data-p="0.5" aria-label="Media hora más">+</button><label>Exacto<input id="e-x" type="number" inputmode="decimal" min="0.25" max="12" step="0.25" value="${Math.abs(x)}"></label></div>` : '') +
      (t === 'd' ? `<div class="modo" role="group" aria-label="Cuándo">${b(e === 'ini' && x > -8, 'ini', 'Entra más tarde')}${b(e === 'fin' && x > -8, 'fin', 'Se va antes')}${b(x <= -8, 'dia', 'Día completo')}</div>` : '') +
      `<p>${t === 'c' && h ? `Tramo ${l(h[0])} a ${l(h[0] + 480)} y ${S.hs(x)} de crédito, de ${l(h[0] + 480)} a ${l(h[0] + 480 + x * 60)}.` : t === 'd' && h ? `Tramo ${l(h[0])} a ${l(h[0] + 480)}. ${r ? (e ? `Trabaja de ${l(r[0])} a ${l(r[1])}.` : 'Indicá si entra más tarde o se va antes.') : 'No trabaja ese día.'}` : t ? 'Ese día no tiene horario cargado.' : 'Ese día no tiene horas crédito ni débito.'}</p>` +
      (S.dato(d, p, 'x' + i) != null && pr ? `<button class="lk" data-auto>Volver a lo programado: ${S.hs(pr)} de crédito</button>` : '') + (n != null ? `<p class="tam">${n === x ? 'Ya está marcada como cargada.' : `Se marcó como cargada con ${n ? S.hs(n) + (n > 0 ? ' créd.' : ' déb.') : '0 hs'} y después cambió: vuelve a salir en Novedades.`}</p>` : '');
  }
  function ponerHoras(x, e) { const { p, i } = sel, c = { ['x' + i]: x }; if (e !== undefined) c['e' + i] = e; if (poner({ [p]: c })) editor(); }
  $('#h-ed').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; if ('x' in b.dataset) return cerrar(); if (b.dataset.m) { modo = b.dataset.m; return editor(); } if ('t' in b.dataset) return aplicar(b.dataset.t); if (b.dataset.s) { solapa = b.dataset.s; return editor(); }
    const x = S.horas(d, sel.p, sel.i), g = x < 0 ? -1 : 1;
    if ('h' in b.dataset) { const pr = S.programadas(d, sel.p, sel.i); return b.dataset.h === '' ? ponerHoras(pr ? 0 : null, null) : b.dataset.h === 'c' ? ponerHoras(pr ? null : Math.abs(x) || 1, null) : ponerHoras(-(Math.abs(x < 0 ? x : 1))); }
    if (b.dataset.p) return ponerHoras(g * Math.max(.25, Math.min(12, Math.abs(x) + +b.dataset.p)));
    if (b.dataset.e) return b.dataset.e === 'dia' ? ponerHoras(-8, null) : ponerHoras(x <= -8 ? -1 : x, b.dataset.e); if ('auto' in b.dataset) return ponerHoras(null, null);
    if ('baja' in b.dataset) { const p = sel.p, n = S.persona(p).n; if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = `¿Quitar a ${n}? Tocá de nuevo para confirmar`; return; } cerrar(); S.guardarPersonal({ b: { [p]: true } }); pintar(); avisar(`${n} no aparece más en las semanas sin horarios cargados`); }
  };
  $('#h-ed').addEventListener('submit', e => { e.preventDefault(); const a = $('#e-a').value, b = $('#e-b').value; if (!a || !b) return avisar('Completá la entrada y la salida'); const m = s => { const [x, y] = s.split(':'); return +x * 60 + +y; }; aplicar(S.lindo(m(a)) + ' a ' + S.lindo(m(b))); });
  $('#h-ed').addEventListener('change', e => { if (e.target.id === 'e-x') { const v = Math.round(Math.abs(+e.target.value) * 4) / 4; return v && v <= 12 ? ponerHoras((S.horas(d, sel.p, sel.i) < 0 ? -1 : 1) * v) : editor(); } if (e.target.id === 'e-o') poner({ [sel.p]: { o: e.target.value.trim() } }); });
  T.onclick = e => { if (e.target.closest('[data-traer]')) return traer(); const c = e.target.closest('[data-i]'); if (c) elegir(c.closest('.r').dataset.p, +c.dataset.i); };
  addEventListener('keydown', e => {
    if (!visible() || $('#h-dlg').open) return; if (e.key === 'Escape' && sel) return cerrar(); const inp = /INPUT|SELECT/.test(document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !inp) { e.preventDefault(); return deshacer(); }
    if (!sel || inp) return; const f = { ArrowLeft: [-1], ArrowRight: [1], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (f) { e.preventDefault(); mover(...f); } else if (e.key === 'Delete') aplicar('');
  });

  // ---------- diálogos
  const D = $('#h-dlg'), abrirD = h => { D.innerHTML = h; if (!D.open) D.showModal(); }, titulo = (t, s) => `<div class="cab"><div><h2>${t}</h2><p>${s}</p></div><button data-x aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
  D.addEventListener('click', e => { if (e.target === D || e.target.closest('[data-x]')) D.close(); });
  function traer() {
    const l = S.conDatos().filter(x => x !== d && x !== '2026-12-20').reverse(), ant = l.find(x => x < d) || l[0], normal = '2026-11-29', pre = ant === '2026-12-27' ? normal : ant;
    abrirD(titulo('Traer otra semana', `Completa los días vacíos del ${S.corta(d)} al ${S.corta(S.mas(d, 6))}. Lo que ya cargaste no se toca.`) + `<label>Copiar de<select id="t-de">${l.map(x => `<option value="${x}" ${x === pre ? 'selected' : ''}>${S.larga(x)} al ${S.larga(S.mas(x, 6))}${x === '2026-12-27' ? ' (con feriado)' : ''}</option>`).join('')}</select></label><p>Trae horarios y francos. Vacaciones, feriados, licencias y compensatorios quedan vacíos para que los cargues.</p><div class="fila"><button class="pri" id="t-si">Traer horarios</button></div>`);
    $('#t-si').onclick = () => { const o = $('#t-de').value; S.abrir(o); const c = {}; let n = 0; for (const { l } of S.gente(d)) for (const p of l) for (let i = 0; i < 7; i++) { const t = S.texto(o, p, i); if (!S.texto(d, p, i) && (S.leer(t) || /^franco/i.test(t))) { (c[p] ||= {})[i] = t; n++; } } D.close(); if (!n) return avisar('No había nada para traer'); poner(c, `Se cargaron ${n} días`); pintar(); };
  }
  function agregar() {
    abrirD(titulo('Agregar persona', 'Aparece en todas las semanas desde ahora.') + `<form id="n-f"><div class="dos"><label>Legajo<input id="n-l" inputmode="numeric" pattern="[0-9]{1,8}" required></label><label>Apellido y nombre<input id="n-n" maxlength="60" required></label></div><label>Sector<select id="n-s">${S.sectores.map(s => `<option>${esc(s)}</option>`).join('')}</select></label><p class="error" id="n-e"></p><button class="pri">Agregar</button></form>`);
    $('#n-f').onsubmit = e => { e.preventDefault(); const l = +$('#n-l').value, p = 'p' + l, n = $('#n-n').value.trim().toUpperCase(), y = S.persona(p); if (y && !S.personal.b[p]) return $('#n-e').textContent = `Ese legajo ya es de ${y.n}.`; S.guardarPersonal({ a: { [p]: { l, n, s: $('#n-s').value } }, b: { [p]: false } }); D.close(); $('#h-buscar').value = n; pintar(); avisar(n + ' ya está en la planilla'); };
  }
  function boton(b, hacer) { b.onclick = async () => { const x = b.textContent; b.disabled = true; b.textContent = 'Preparando…'; let m; try { m = await hacer(); } catch (e) { console.error(e); m = 'No se pudo armar el archivo. Probá de nuevo.'; } b.disabled = false; b.textContent = x; const q = D.querySelector('.error'); if (q) q.textContent = m || ''; }; }
  function imprimir() {
    const g = S.gente(d), n = g.reduce((a, x) => a + x.l.length, 0), r = g.reduce((a, { l }) => a + l.filter(p => S.problemas(d, p).length).length, 0), w = d, nom = 'Planilla para firmar ' + Archivos.rango(w);
    abrirD(titulo('Planilla para firmar', `Semana del ${Archivos.rango(d, '/')}: ${n} personas.`) + (r ? `<p class="warn">Quedan ${r} personas para revisar.</p>` : '') + `<p>Abrí el PDF e imprimilo en A4 horizontal. El Excel tiene las mismas columnas que la planilla actual.</p><div class="fila"><button class="pri" id="i-p">Bajar PDF</button><button id="i-x">Bajar Excel</button></div><p class="error"></p>`);
    Archivos.precargar(['jspdf.umd.min.js', 'jspdf.autotable.min.js', 'exceljs.min.js']); boton($('#i-p'), async () => Archivos.guardar(nom + '.pdf', await Archivos.planillaPDF(w))); boton($('#i-x'), async () => Archivos.guardar(nom + '.xlsx', await Archivos.planillaExcel(w)));
  }
  function rrhh() {
    const h = S.hoy(), w = d, desde = h > d && h <= S.mas(d, 6) ? h : d, { sube, revisar, no } = S.precarga(d, desde), dm = f => `${LET[S.aF(f).getUTCDay()]} ${S.corta(f)}`;
    const nom = `Para subir - precarga Cajas ${S.larga(desde, '-')} al ${S.larga(S.mas(d, 6), '-')}.xlsx`, porP = {}; for (const x of revisar) (porP[x.n + '|' + x.m] ||= { ...x, dd: [] }).dd.push(dm(x.dia));
    abrirD(titulo('Archivo para RRHH', `Del ${S.larga(desde)} al ${S.larga(S.mas(d, 6))}: ${sube.length} horarios con legajo, tramo y día.`) + `<div class="fila"><button class="pri" id="r-x" ${sube.length ? '' : 'disabled'}>Bajar archivo</button></div><p class="error"></p>` +
      (revisar.length ? `<h3>No van en el archivo: ${revisar.length} para revisar</h3><ul class="rv">${Object.values(porP).map(x => `<li><b>${esc(x.n)}</b> ${x.dd.join(', ')}${x.t ? ' · ' + esc(corto(x.t)) : ''}<span>${esc(x.m)}</span></li>`).join('')}</ul>` : '') +
      Object.entries(no).map(([k, n]) => `<p class="tam">No se cargan: ${n}. ${esc(k)}.</p>`).join('') + `<details><summary>Ver los ${sube.length} horarios</summary><div class="tabla"><table><thead><tr><th>Legajo</th><th>Tramo</th><th>Día</th></tr></thead><tbody>${sube.map(x => `<tr><td>${x.l}</td><td>${x.tr}</td><td>${S.larga(x.dia)}</td></tr>`).join('')}</tbody></table></div></details>`);
    Archivos.precargar(['exceljs.min.js']); boton($('#r-x'), async () => Archivos.guardar(nom, await Archivos.rrhh(w, sube)));
  }

  let toda = false;
  function novedades() {
    const w = d, t = S.novedades(d).filter(x => x.l), hay = t.some(x => x.paso), todas = toda || !hay, v = t.filter(x => todas || x.paso), l = v.filter(x => !x.ya && x.x), saca = v.filter(x => !x.ya && !x.x), ya = v.filter(x => x.ya).length, sum = f => S.hs(l.filter(f).reduce((a, x) => a + Math.abs(x.x), 0)), dm = f => `${LET[S.aF(f).getUTCDay()]} ${S.corta(f)}`;
    abrirD(titulo('Novedades de horas', `Semana del ${Archivos.rango(d, '/')}. Salen con las columnas de Carga de Novedades.`) +
      `<div class="modo" role="group" aria-label="Qué días"><button data-q="" aria-pressed="${!todas}" ${hay ? '' : 'disabled'}>Días que ya pasaron</button><button data-q="1" aria-pressed="${todas}">Toda la semana</button></div>` + (hay ? '' : '<p>Todavía no pasó ningún día con horas: es lo programado.</p>') +
      `<p><b>${l.length} ${l.length === 1 ? 'novedad' : 'novedades'}</b>: ${sum(x => x.x > 0)} de crédito y ${sum(x => x.x < 0)} de débito.${ya ? ` Otras ${ya} ya están marcadas como cargadas.` : ''}</p><div class="fila"><button class="pri" id="n-x" ${l.length ? '' : 'disabled'}>Bajar novedades</button><button id="n-ok" ${l.length + saca.length ? '' : 'disabled'}>Marcar como cargadas</button></div><p class="error"></p>` +
      (saca.length ? `<h3>Se cargaron y ya no van</h3><ul class="rv">${saca.map(x => `<li><b>${esc(x.n)}</b> ${dm(x.dia)}<span>Estaba con ${S.hs(x.antes)} de ${x.antes > 0 ? 'crédito' : 'débito'}. Hay que sacarla a mano del sistema.</span></li>`).join('')}</ul>` : '') +
      `<ul class="rv nv">${l.map(x => `<li><button data-ir-a="${esc(x.p)}|${x.i}"><span>${dm(x.dia)}</span><b>${esc(x.n)}</b><em class="${x.x > 0 ? 'mas' : 'menos'}">${S.hs(x.x)} ${x.x > 0 ? 'créd.' : 'déb.'}</em>${x.antes != null ? '<small>Cambió después de cargarla</small>' : ''}</button></li>`).join('')}</ul>`);
    D.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { toda = !!b.dataset.q; novedades(); });
    D.querySelectorAll('[data-ir-a]').forEach(b => b.onclick = () => { const [p, i] = b.dataset.irA.split('|'); D.close(); $('#h-buscar').value = ''; soloRev = false; pintar(); solapa = 'horas'; elegir(p, +i); });
    Archivos.precargar(['exceljs.min.js']); boton($('#n-x'), async () => Archivos.guardar(`Novedades Cajas - horas ${Archivos.rango(w)}.xlsx`, await Archivos.novedades(l)));
    $('#n-ok').onclick = () => { const c = {}; for (const x of [...l, ...saca]) (c[x.p] ||= {})['n' + x.i] = x.x || null; D.close(); poner(c, `${l.length + saca.length} novedades marcadas como cargadas`); pintar(); };
  }

  // ---------- barra
  const ir = n => { d = S.mas(d, n * 7); cerrar(); $('#h-zona').scrollTop = 0; pintar(); };
  $('#s-ant').onclick = () => { if (d > '2026-11-29') ir(d === '2026-12-20' ? -3 : -1); }; $('#s-sig').onclick = () => ir(d === '2026-11-29' ? 3 : 1);
  $('#h-buscar').oninput = () => { cerrar(); pintar(); }; $('#h-rev').onclick = () => { soloRev = !soloRev; pintar(); }; $('#h-des').onclick = deshacer; $('#h-traer').onclick = traer; $('#h-mas').onclick = agregar; $('#h-imp').onclick = imprimir; $('#h-rrhh').onclick = rrhh; $('#h-nov').onclick = novedades;
  S.alGuardar(e => { estadoG = e; malG = e === 'mal'; if (visible()) nota(S.abrir(d)); });
  let tP; return {
    mostrar: pintar, ver(x) { d = x; pintar(); }, elegir, aplicar, get d() { return d; },
    cambio(x) { if (x && x !== d) return; if (!visible()) return; clearTimeout(tP); tP = setTimeout(() => { if (sel) repintar(sel.p); pintar(); }, 0); },
    conexion(v) { conecta = v; if (visible()) nota(S.abrir(d)); }
  };
})();
