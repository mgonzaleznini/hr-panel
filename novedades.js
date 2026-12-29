// ═══════════════════════════════════════════════════════════════
// NOVEDADES DEL PERSONAL (pantalla). Los permisos los controla el
// servidor (apps-script/Novedades.gs): acá solo se muestra lo que manda.
// ═══════════════════════════════════════════════════════════════
// Prueba: además de RRHH, solo estos sectores ven la pestaña. Vacío [] = todos los sectores y
// Dirección. Cambiarlo también en Novedades.gs (NOV.PILOTO), que es el que controla el permiso.
const NOV_PILOTO = ['LINEA DE CAJAS'];
const novVisible = () => !NOV_PILOTO.length || role === 'admin' || role === 'analyst' ||
  (role === 'supervisor' && getUserSectors().some(s => NOV_PILOTO.includes(s.toUpperCase())));

const NOV_INI = () => ({ datos:null, form:null, abierta:null, accion:null, hist:{}, b:{}, personas:[], sel:new Map(), error:'', msg:null, ocupado:false, q:'', sector:'', estado:'', periodo:'actual' });
let nov = NOV_INI();
function novReset(){ nov = NOV_INI(); }   // al salir, para que no quede nada del usuario anterior

const NOV_ESTADOS = ['Pendiente', 'Novedad mal cargada', 'Cargado', 'No se carga', 'Anulada'];
const NOV_DESCUENTA = { S:'¿Se descuenta?', O:'¿Se descuenta? (opcional)' };
const NOV_COLS_EXCEL = [
  { titulo:'Sucursal', campo:'Sucursal', ancho:11 }, { titulo:'Sector', campo:'Sector', ancho:20 },
  { titulo:'Fecha', campo:'Fecha', tipo:'fecha', ancho:12 }, { titulo:'Fecha hasta', campo:'Fecha hasta', tipo:'fecha', ancho:12 },
  { titulo:'Legajo', campo:'Legajo', tipo:'numero', ancho:9 }, { titulo:'Apellido y nombre', campo:'Empleado', ancho:32 },
  { titulo:'Tipo de Novedad', campo:'Tipo', ancho:22 }, { titulo:'Desde', campo:'Desde', ancho:8 }, { titulo:'Hasta', campo:'Hasta', ancho:8 },
  { titulo:'Tramo', campo:'tramo', ancho:11 }, { titulo:'Cantidad de horas', campo:'horasNum', tipo:'numero', ancho:12 },
  { titulo:'Descuenta', campo:'Descuenta', ancho:11 }, { titulo:'Comentario', campo:'Comentario', ancho:40 },
  { titulo:'Cargado por', campo:'Cargado por', ancho:24 }, { titulo:'Estado de carga', campo:'Estado', ancho:20 }, { titulo:'N° de novedad', campo:'ID', ancho:19 },
];

const novIso = d => dashMesKey(d) + '-' + String(d.getDate()).padStart(2, '0');
const novHoy = () => novIso(new Date());
const novF = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + (s.slice(0, 4) !== novHoy().slice(0, 4) ? '/' + s.slice(0, 4) : '') : '';
const novOpt = (v, t, sel) => `<option value="${escHtml(v)}"${v === sel ? ' selected' : ''}>${escHtml(t)}</option>`;
const novCant = n => n === 1 ? '1 novedad' : dashNum(n) + ' novedades';
const novTipo = t => nov.datos.tipos.find(x => x.tipo === t);
const novAbierta = n => n.Estado === 'Pendiente' || n.Estado === 'Novedad mal cargada';
const novDetalleTxt = n => [n.Desde && n.Hasta ? `${n.Desde} a ${n.Hasta}` : n.Desde || n.Hasta, n.Horas ? n.Horas + ' hs' : '', n.Descuenta ? (n.Descuenta === 'SI' ? 'se descuenta' : 'no se descuenta') : ''].filter(Boolean).join(', ');

// Período de liquidación: del 21 al 20. atras = 0 el actual, 1 el anterior.
function novPeriodo(atras){
  const h = new Date(), m = h.getMonth() - (h.getDate() >= 21 ? 0 : 1) - atras;
  return { desde:novIso(new Date(h.getFullYear(), m, 21)), hasta:novIso(new Date(h.getFullYear(), m + 1, 20)) };
}

async function novedadesTab(el){
  novReset();
  el.innerHTML = `<div class="sec active nov" id="nov-sec"><div class="sh"><div><h2>Novedades</h2><p>Buscando las novedades...</p></div></div></div>`;
  const sec = document.getElementById('nov-sec');
  sec.addEventListener('click', novClick);
  sec.addEventListener('input', novInput);
  sec.addEventListener('change', novCambio);
  await novTraer();
  if(nov.datos.vista === 'rrhh'){ nov.estado = 'Pendiente'; novPintar(); }
}

async function novTraer(){
  const mio = nov; let d;
  try { d = await api({ action:'novedadesListar' }); } catch(e){ d = { error:e.message }; }
  if(nov !== mio) return;
  nov.datos = d; novPintar();
}

// ─── Pantalla ─────────────────────────────────────────────────
function novSedes(lista){   // [{ sede, cantidad, pendientes }]
  const suma = (s, c) => lista.filter(x => !s || x.sede === s).reduce((t, x) => t + x[c], 0);
  const caja = (s, t) => `<div><span>${t}</span><b>${dashNum(suma(s, 'cantidad'))}</b><small>${dashNum(suma(s, 'pendientes'))} sin cargar</small></div>`;
  return `<div class="nov-sedes">${caja('La Plata', 'La Plata')}${caja('Moreno', 'Moreno')}${caja('', 'Total')}</div>`;
}

// Lo que falta cargar aparece siempre, aunque la fecha sea de otro período (o esté mal escrita).
function novBase(){
  const sede = { 'la plata':'La Plata', 'moreno':'Moreno' }[adminSucursal], P = nov.periodo;
  const r = P === 'actual' ? novPeriodo(0) : P === 'anterior' ? novPeriodo(1) : null;
  return nov.datos.novedades.filter(n => (!sede || n.Sucursal === sede) &&
    (P === 'todo' || (P === 'hoy' ? n['Fecha carga'].slice(0, 10) === novHoy() : novAbierta(n) || (n.Fecha <= r.hasta && (n['Fecha hasta'] || n.Fecha) >= r.desde))));
}
function novFiltradas(){
  const q = nov.q.trim().toLowerCase();
  return novBase().filter(n => (!q || (n.Empleado + ' ' + n.Legajo).toLowerCase().includes(q)) && (!nov.sector || n.Sector === nov.sector) && (!nov.estado || n.Estado === nov.estado));
}

function novPintar(foco){
  const sec = document.getElementById('nov-sec'); if(!sec) return;
  const D = nov.datos;
  if(D.error){
    sec.innerHTML = `<div class="sh"><div><h2>Novedades</h2></div></div><div class="alert ad" role="alert">${escHtml(D.error)}</div><button class="btn bts" data-nov="reintentar">Volver a intentar</button>`;
    return;
  }
  if(D.vista === 'totales'){ sec.innerHTML = novDireccion(D.totales); return; }
  const rrhh = D.vista === 'rrhh', base = novBase().filter(n => n.Estado !== 'Anulada');
  const mal = D.novedades.filter(n => n.Estado === 'Novedad mal cargada').length;
  const per = i => { const p = novPeriodo(i); return `${i ? 'Período anterior' : 'Período actual'} (${novF(p.desde)} al ${novF(p.hasta)})`; };
  sec.innerHTML = `<div class="sh"><div><h2>Novedades</h2><p>${rrhh ? 'Lo que cargaron los responsables de cada sector' : 'Tu sector: ' + escHtml(D.sectores.join(', '))}</p></div>
    ${nov.form ? '' : `<div class="nov-bot">${rrhh ? '<button class="btn bts" data-nov="excel">Descargar Excel</button>' : ''}<button class="btn btp" data-nov="nueva">Cargar novedad</button></div>`}</div>
    ${nov.msg ? `<div class="alert ${nov.msg.mal ? 'aw' : 'ag'}" role="status">${escHtml(nov.msg.t)}</div>` : ''}
    ${!rrhh && mal ? `<div class="alert ad">${mal === 1 ? 'RRHH te devolvió 1 novedad' : `RRHH te devolvió ${mal} novedades`} para corregir.${nov.estado === 'Novedad mal cargada' ? '' : ' <button class="nov-link" data-nov="ver-mal">Ver</button>'}</div>` : ''}
    ${nov.form ? novForm() : ''}
    ${novSedes(base.map(n => ({ sede:n.Sucursal, cantidad:1, pendientes:novAbierta(n) ? 1 : 0 })))}
    <div class="nov-filtros">
      <input type="search" id="nov-q" placeholder="Buscar por nombre o legajo" aria-label="Buscar por nombre o legajo" value="${escHtml(nov.q)}">
      <select id="nov-sector" aria-label="Sector">${novOpt('', 'Sector: todos', nov.sector)}${[...new Set(D.novedades.map(n => n.Sector))].sort().map(s => novOpt(s, s, nov.sector)).join('')}</select>
      <select id="nov-estado" aria-label="Estado">${novOpt('', 'Estado: todos', nov.estado)}${NOV_ESTADOS.map(s => novOpt(s, s, nov.estado)).join('')}</select>
      <select id="nov-periodo" aria-label="Período">${novOpt('hoy', 'Cargadas hoy', nov.periodo)}${novOpt('actual', per(0), nov.periodo)}${novOpt('anterior', per(1), nov.periodo)}${novOpt('todo', 'Último año', nov.periodo)}</select>
    </div>
    <div id="nov-lista">${novLista()}</div>`;
  if(foco) sec.querySelector(foco)?.focus();
}

function novDireccion(tot){
  const n = (s, sede) => tot.filter(t => (!s || t.Sector === s) && (!sede || t.Sucursal === sede)).reduce((a, t) => a + t.cantidad, 0);
  return `<div class="sh"><div><h2>Novedades</h2><p>Cantidades por sector de los últimos 30 días</p></div></div>
    ${novSedes(tot.map(t => ({ sede:t.Sucursal, cantidad:t.cantidad, pendientes:t.pendientes })))}
    <div class="tcard"><table class="nov-tot"><thead><tr><th>Sector</th><th>La Plata</th><th>Moreno</th><th>Total</th></tr></thead><tbody>${
      [...new Set(tot.map(t => t.Sector))].sort().map(s => `<tr><td>${escHtml(s)}</td><td>${n(s, 'La Plata')}</td><td>${n(s, 'Moreno')}</td><td><strong>${n(s)}</strong></td></tr>`).join('') || '<tr><td colspan="4">No hubo novedades.</td></tr>'}</tbody></table></div>`;
}

function novLista(){
  const l = novFiltradas(), rrhh = nov.datos.vista === 'rrhh', dis = nov.ocupado ? ' disabled' : '';
  if(!l.length) return `<div class="nov-lista"><p class="nov-nada">${nov.datos.novedades.length ? 'No hay novedades con esos filtros.' : 'Todavía no hay novedades cargadas.'}</p></div>`;
  const elegibles = l.filter(novAbierta), todas = elegibles.length && elegibles.every(n => nov.sel.has(n.ID));
  const barra = rrhh && elegibles.length ? `<div class="nov-barra"><label class="nov-check"><input type="checkbox" id="nov-todas"${todas ? ' checked' : ''}> Elegir las ${elegibles.length} de la lista</label>
    ${nov.sel.size ? `<button class="btn btp" data-nov="cargadas"${dis}>Marcar ${nov.sel.size} como Cargado</button>` : ''}</div>` : '';
  return barra + `<div class="nov-lista${rrhh ? ' con-sel' : ''}"><div class="nov-g nov-cab"><span>Persona</span><span>Novedad</span><span>Fecha</span><span>Estado</span><span></span></div>` + l.map(n => {
    const ab = nov.abierta === n.ID, det = novDetalleTxt(n);
    return `<div class="nov-item">${rrhh ? `<span class="nov-sel">${novAbierta(n) ? `<input type="checkbox" data-sel="${escHtml(n.ID)}" aria-label="Elegir la novedad de ${escHtml(n.Empleado)}"${nov.sel.has(n.ID) ? ' checked' : ''}>` : ''}</span>` : ''}
      <button class="nov-g nov-fila" data-abrir="${escHtml(n.ID)}" aria-expanded="${ab}">
      <span><strong>${escHtml(n.Empleado)}</strong><small>Leg. ${escHtml(n.Legajo)}, ${escHtml(n.Sector)}, ${escHtml(n.Sucursal)}</small></span>
      <span>${escHtml(n.Tipo)}${det ? `<small>${escHtml(det)}</small>` : ''}</span>
      <span>${novF(n.Fecha)}${n['Fecha hasta'] && n['Fecha hasta'] !== n.Fecha ? ' al ' + novF(n['Fecha hasta']) : ''}</span>
      <span class="nov-est ${n.Estado === 'Pendiente' ? 'pend' : n.Estado === 'Novedad mal cargada' ? 'mal' : ''}">${escHtml(n.Estado)}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></div>${ab ? novDetalle(n) : ''}`;
  }).join('') + '</div>';
}

function novDetalle(n){
  const rrhh = nov.datos.vista === 'rrhh', h = nov.hist[n.ID], dis = nov.ocupado ? ' disabled' : '';
  const err = nov.error && !nov.form ? `<p class="nov-err" role="alert">${escHtml(nov.error)}</p>` : '';
  const pedir = (id, titulo, boton, accion, ayuda = '') => `<div class="full"><label for="${id}">${titulo}</label><input id="${id}" maxlength="200" value="${escHtml(nov.b[id])}">${ayuda ? `<p class="nov-ayuda">${ayuda}</p>` : ''}${err}
    <div class="nov-bot"><button class="btn btp" data-nov="${accion}"${dis}>${boton}</button><button class="btn bts" data-nov="volver">Volver</button></div></div>`;
  const botones = [
    rrhh && novAbierta(n) ? `<button class="btn btp" data-nov="cargada"${dis}>Marcar como Cargado</button>` : '',
    n.puedeCorregir ? `<button class="btn ${rrhh ? 'bts' : 'btp'}" data-nov="corregir">Corregir</button>` : '',
    rrhh && (n.Estado === 'Pendiente' || n.Estado === 'Cargado') ? '<button class="btn bts" data-nov="pedir-mal">Devolver al sector</button>' : '',
    n.puedeAnular ? '<button class="btn bts" data-nov="pedir-anular">Anular</button>' : ''].join('');
  return `<div class="nov-det">
    <div>${n['Observación RRHH'] ? `<h4>Observación de RRHH</h4><p>${escHtml(n['Observación RRHH'])}</p>` : ''}<h4>Comentario</h4><p>${escHtml(n.Comentario || 'Sin comentario.')}</p>${n['Motivo anulación'] ? `<h4>Motivo de la anulación</h4><p>${escHtml(n['Motivo anulación'])}</p>` : ''}</div>
    <div><h4>Historial</h4>${!h ? '<p>Buscando...</p>' : h.error ? `<p>${escHtml(h.error)}</p>` : `<ul>${h.map(x => `<li>${novF(x.fecha)} ${escHtml(x.fecha.slice(11, 16))}, ${escHtml(x.usuario)}: ${escHtml(x.accion)}${x.accion === 'Corregida' ? ` (${escHtml(x.detalle)})` : ''}</li>`).join('')}</ul>`}</div>
    ${nov.accion === 'anular' ? pedir('nov-b-anular', 'Motivo de la anulación', 'Confirmar anulación', 'anular', n.Estado === 'Cargado' ? 'Ya está cargada: corregila también en el sistema.' : '')
    : nov.accion === 'mal' ? pedir('nov-b-mal', '¿Qué tiene que corregir el sector?', 'Devolver al sector', 'mal', n.Estado === 'Cargado' ? 'Ya está cargada: corregila también en el sistema.' : '')
    : botones ? `<div class="full">${err}<div class="nov-bot">${botones}</div></div>` : ''}
  </div>`;
}

// ─── Formulario (nueva o corrección) ──────────────────────────
const novPersona = e => `${String(e['Nombre']||'').trim()} (Leg. ${String(e['Legajo']||'').trim()})`;
function novGente(){
  const D = nov.datos;
  return getActiveEmployees().filter(e => D.vista === 'rrhh' || D.sectores.includes(String(e['Sector']||'').trim()))
    .sort((x, y) => String(x['Nombre']).localeCompare(String(y['Nombre']), 'es'));
}

function novForm(){
  const b = nov.b, ed = nov.form !== 'nueva' && nov.datos.novedades.find(n => n.ID === nov.form), t = novTipo(b.tipo);
  const v = k => escHtml(b[k]);
  const campo = (k, tipo, titulo, exige) => !exige || exige === 'N' ? '' : `<div class="fg"><label for="nov-c-${k}">${titulo}${exige === 'O' ? ' (opcional)' : ''}</label><input type="${tipo}" id="nov-c-${k}" value="${v(k)}"${k === 'horas' ? ' placeholder="Ej.: 2:30 (dos horas y media)"' : ''}></div>`;
  const hora = t && { 'Llegada tarde':['Hora en que llegó'], 'Salida anticipada':['Hora en que se retira'], 'Salida con retorno':['Sale a las','Vuelve a las'], 'Cambio de horario':['Entra a las','Sale a las'] }[t.tipo] || ['Desde (hora)','Hasta (hora)'];
  return `<div class="fcard"><h3>${ed ? 'Corregir novedad de ' + escHtml(ed.Empleado) : 'Cargar novedad'}</h3><div class="fgrid">
    ${ed ? '' : `<div class="fg full"><label for="nov-persona">Persona (nombre o legajo)</label>
      <input id="nov-persona" list="nov-gente" autocomplete="off" placeholder="Escribí y elegí de la lista" value="${escHtml(b.persona)}">
      <datalist id="nov-gente">${novGente().map(e => `<option value="${escHtml(novPersona(e))}">${escHtml(e['Sector'])}</option>`).join('')}</datalist>
      ${nov.personas.length ? `<div class="nov-chips">${nov.personas.map(p => `<span>${escHtml(p.nombre)}<button data-quitar="${escHtml(p.leg)}" aria-label="Quitar a ${escHtml(p.nombre)}">×</button></span>`).join('')}</div>` : ''}
      <p class="nov-ayuda">Si es la misma novedad para varias personas, agregalas a todas.</p></div>`}
    <div class="fg"><label for="nov-c-tipo">Tipo de novedad</label><select id="nov-c-tipo">${novOpt('', 'Elegí el tipo', b.tipo || '')}${nov.datos.tipos.map(x => novOpt(x.tipo, x.tipo, b.tipo)).join('')}</select>${t ? `<p class="nov-ayuda">${escHtml(t.ayuda)}</p>` : ''}</div>
    <div class="fg"><label for="nov-c-fecha">${t && t.fechaHasta !== 'N' ? 'Primer día' : 'Fecha'}</label><input type="date" id="nov-c-fecha" value="${v('fecha')}"></div>
    ${t ? campo('fechaHasta', 'date', 'Último día', t.fechaHasta) + campo('desde', 'time', hora[0], t.desde) + campo('hasta', 'time', hora[1], t.hasta) + campo('horas', 'text', 'Cantidad de horas', t.horas) : ''}
    ${t && t.descuenta !== 'N' ? `<div class="fg"><label for="nov-c-descuenta">${NOV_DESCUENTA[t.descuenta]}</label><select id="nov-c-descuenta">${novOpt('', 'Elegí', b.descuenta || '')}${novOpt('SI', 'Sí', b.descuenta)}${novOpt('NO', 'No', b.descuenta)}</select></div>` : ''}
    <div class="fg full"><label for="nov-c-comentario">Comentario${t && t.tipo === 'Otro' ? '' : ' (opcional)'}</label><textarea id="nov-c-comentario" maxlength="500">${v('comentario')}</textarea>
      <p class="nov-ayuda">No escribas diagnósticos ni datos de salud.</p></div></div>
    ${nov.error ? `<p class="nov-err" role="alert">${escHtml(nov.error)}</p>` : ''}
    <div class="nov-bot"><button class="btn btp" data-nov="guardar"${nov.ocupado ? ' disabled' : ''}>${nov.ocupado ? 'Guardando...' : nov.personas.length > 1 && !ed ? `Guardar para ${nov.personas.length} personas` : ed ? 'Guardar corrección' : 'Guardar novedad'}</button><button class="btn bts" data-nov="cerrar">Cancelar</button></div></div>`;
}

// "2" → 02:00 · "2:30" → 02:30. Los decimales no se aceptan: 0,30 puede ser media hora o 18 minutos.
function novHoras(txt){
  const t = String(txt || '').trim(), m = t.match(/^(\d{1,2})(?::([0-5]\d))?$/);
  return !t ? '' : m && +m[1] < 24 ? m[1].padStart(2, '0') + ':' + (m[2] || '00') : null;
}

// Suma a la persona si el texto coincide con una de la lista (o es un legajo exacto).
function novSumarPersona(txt, exacto){
  const t = String(txt).trim(); if(!t) return false;
  const e = novGente().find(x => novPersona(x) === t || (!exacto && String(x['Legajo']).trim() === t)); if(!e) return false;
  const leg = String(e['Legajo']).trim();
  if(!nov.personas.some(p => p.leg === leg)) nov.personas.push({ leg, nombre:String(e['Nombre']).trim() });
  nov.b.persona = ''; return true;
}

// ─── Eventos ──────────────────────────────────────────────────
function novRepintarLista(){ const l = document.getElementById('nov-lista'); if(l) l.innerHTML = novLista(); }

function novInput(ev){
  const { id, value } = ev.target;
  if(id === 'nov-persona'){ nov.b.persona = value; if(novSumarPersona(value, true)){ nov.error = ''; novPintar('#nov-persona'); } }
  else if(id.startsWith('nov-c-')){ nov.b[id.slice(6)] = value; if(id === 'nov-c-tipo'){ nov.error = ''; novPintar('#nov-c-tipo'); } }
  else if(id.startsWith('nov-b-')) nov.b[id] = value;
  else if(id === 'nov-q'){ nov.q = value; novRepintarLista(); }
}
function novCambio(ev){
  const { id, value, checked, dataset } = ev.target;
  if(['nov-sector','nov-estado','nov-periodo'].includes(id)){ nov[id.slice(4)] = value; nov.sel.clear(); novPintar('#' + id); }
  else if(id === 'nov-persona'){ if(novSumarPersona(value, false)){ nov.error = ''; novPintar('#nov-persona'); } }
  else if(id === 'nov-todas'){ novFiltradas().filter(novAbierta).forEach(n => checked ? nov.sel.set(n.ID, n['Versión']) : nov.sel.delete(n.ID)); novRepintarLista(); document.getElementById('nov-todas')?.focus(); }
  else if(dataset.sel){ const n = nov.datos.novedades.find(x => x.ID === dataset.sel); checked ? nov.sel.set(n.ID, n['Versión']) : nov.sel.delete(n.ID); novRepintarLista(); document.querySelector(`[data-sel="${dataset.sel}"]`)?.focus(); }
}

// Manda un cambio al servidor. Si falla, muestra el error y no se pierde lo escrito.
async function novEnviar(payload, alTerminar){
  if(nov.ocupado) return;
  const mio = nov;
  Object.assign(nov, { ocupado:true, error:'', msg:null }); novPintar();
  try {
    const r = await api(payload); if(nov !== mio) return;
    nov.ocupado = false; alTerminar(r);
    nov.hist = {}; await novTraer();
    if(nov === mio && nov.abierta) novHist(nov.abierta);
  } catch(e){
    if(nov !== mio) return;
    nov.ocupado = false; nov.error = e.message || 'No se pudo conectar con el servidor';
    if(e.code === 'CAMBIO'){ nov.msg = { mal:true, t:nov.error }; nov.error = ''; nov.form = null; await novTraer(); }
    else novPintar();
  }
}

async function novHist(id){
  const mio = nov;
  try { mio.hist[id] = await api({ action:'novedadHistorial', id }); } catch(e){ mio.hist[id] = { error:'No se pudo traer el historial.' }; }
  if(nov === mio && nov.abierta === id && !nov.accion) novRepintarLista();
}

function novMarcar(items, estado, obs = ''){
  novEnviar({ action:'novedadesMarcar', estado, obs, items }, r => {
    nov.sel.clear(); nov.accion = null; delete nov.b['nov-b-mal'];
    const no = r.sinMarcar.length;
    nov.msg = { mal:no > 0, t:`${novCant(r.marcadas)} en estado "${estado}".` + (no ? ` ${no} no se ${no === 1 ? 'tocó' : 'tocaron'} porque ${no === 1 ? 'cambió' : 'cambiaron'} mientras tanto: ${r.sinMarcar.join(', ')}.` : '') };
  });
}

function novExcel(){
  const l = novFiltradas().filter(n => n.Estado !== 'Anulada');
  if(!l.length){ nov.msg = { mal:true, t:'No hay novedades en la lista para descargar. Revisá los filtros.' }; novPintar(); return; }
  const hs = h => { if(!h) return ''; const [a, m] = h.split(':').map(Number); return Math.round((a + m / 60) * 100) / 100; };
  EXCEL.descargar(`Novedades ${novHoy()}.xlsx`, 'Novedades', NOV_COLS_EXCEL, l.map(n => ({ ...n, horasNum:hs(n.Horas), tramo:n.Desde && n.Hasta ? (n.Desde + n.Hasta).replace(/:/g, '') : '' }))
    .sort((a, b) => a.Fecha.localeCompare(b.Fecha) || a.Sector.localeCompare(b.Sector) || a.Tipo.localeCompare(b.Tipo) || a.Legajo - b.Legajo));
  nov.sel.clear(); l.filter(novAbierta).forEach(n => nov.sel.set(n.ID, n['Versión']));
  nov.msg = { t:`Excel descargado con ${novCant(l.length)}.` + (nov.sel.size ? ' Quedaron elegidas las que faltan cargar: cuando las pases al sistema, tocá "Marcar como Cargado".' : '') };
  novPintar();
}

function novClick(ev){
  const btn = ev.target.closest('button'); if(!btn) return;
  const { abrir, quitar } = btn.dataset;
  if(abrir){
    Object.assign(nov, { abierta:nov.abierta === abrir ? null : abrir, accion:null }); if(!nov.form) nov.error = '';
    novRepintarLista(); document.querySelector(`[data-abrir="${abrir}"]`)?.focus();
    if(nov.abierta && !nov.hist[abrir]) novHist(abrir);
    return;
  }
  if(quitar){ nov.personas = nov.personas.filter(p => p.leg !== quitar); novPintar('#nov-persona'); return; }
  const n = nov.datos.novedades?.find(x => x.ID === nov.abierta), uno = n && [{ id:n.ID, version:n['Versión'] }];
  switch(btn.dataset.nov){
    case 'reintentar': novTraer(); break;
    case 'ver-mal': Object.assign(nov, { estado:'Novedad mal cargada', periodo:'actual', q:'', sector:'' }); novPintar('#nov-estado'); break;
    case 'nueva': Object.assign(nov, { form:'nueva', b:{ fecha:novHoy() }, personas:[], error:'', msg:null }); novPintar('#nov-persona'); break;
    case 'corregir': Object.assign(nov, { form:n.ID, error:'', msg:null, b:{ tipo:n.Tipo, fecha:n.Fecha, fechaHasta:n['Fecha hasta'], desde:n.Desde, hasta:n.Hasta, horas:n.Horas, descuenta:n.Descuenta, comentario:n.Comentario, version:n['Versión'] } });
      novPintar('#nov-c-tipo'); document.getElementById('nov-sec').scrollIntoView({ block:'start' }); break;
    case 'cerrar': Object.assign(nov, { form:null, b:{}, personas:[], error:'' }); novPintar('[data-nov=nueva]'); break;
    case 'guardar': {
      const b = nov.b, ed = nov.form !== 'nueva';
      if(!ed){
        if(b.persona) novSumarPersona(b.persona, false);
        const falta = b.persona ? 'No encontré a esa persona: elegila de la lista.' : !nov.personas.length ? 'Elegí a la persona de la lista.' : '';
        if(falta){ nov.error = falta; novPintar('#nov-persona'); break; }
      }
      if(b.horas && novHoras(b.horas) === null){ nov.error = 'Escribí la cantidad de horas así: 2:30 (dos horas y media).'; novPintar('#nov-c-horas'); break; }
      const datos = {}; ['tipo','fecha','fechaHasta','desde','hasta','horas','descuenta','comentario'].forEach(k => datos[k] = b[k] || ''); datos.horas = novHoras(b.horas);
      novEnviar(ed ? { action:'novedadCorregir', id:nov.form, version:b.version, ...datos } : { action:'novedadesCrear', legajos:nov.personas.map(p => p.leg), ...datos }, r => {
        nov.msg = { t:ed ? 'Novedad corregida.' : r.ids.length === 1 ? `Novedad ${r.ids[0]} guardada.` : `${novCant(r.ids.length)} guardadas.` };
        Object.assign(nov, { form:null, b:{}, personas:[], q:'', sector:'' });
      });
      break;
    }
    case 'excel': novExcel(); break;
    case 'cargadas': novMarcar([...nov.sel].map(([id, version]) => ({ id, version })), 'Cargado'); break;
    case 'cargada': novMarcar(uno, 'Cargado'); break;
    case 'pedir-mal': case 'pedir-anular': nov.accion = btn.dataset.nov.slice(6); nov.error = ''; novRepintarLista(); document.getElementById('nov-b-' + nov.accion)?.focus(); break;
    case 'volver': nov.accion = null; nov.error = ''; novRepintarLista(); break;
    case 'mal': novMarcar(uno, 'Novedad mal cargada', nov.b['nov-b-mal'] || ''); break;
    case 'anular': novEnviar({ action:'novedadAnular', id:n.ID, version:n['Versión'], motivo:nov.b['nov-b-anular'] || '' }, r => {
      nov.accion = null; delete nov.b['nov-b-anular'];
      nov.msg = { mal:r.cargada, t:'Novedad anulada.' + (r.cargada ? ' Ya estaba cargada: corregila también en el sistema.' : '') };
    }); break;
  }
}
