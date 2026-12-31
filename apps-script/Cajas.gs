// ═══════════════════════════════════════════════════════════════════
// HR NINI · TABLERO DE LA LÍNEA DE CAJAS
// Última actualización: 31/12/2026
//
// Guarda y entrega los datos del tablero (carpeta cajas/ del panel): horarios,
// cajas asignadas, personal y ventas.
//  - Solo entran el administrador y los supervisores con sector LINEA DE CAJAS
//    (sin sucursal cargada, o La Plata). Se controla acá, en cada pedido.
//  - Los datos van en una planilla propia, "Línea de Cajas - datos del tablero",
//    que se crea sola y queda privada. No toca ninguna hoja de Base Nini.
//  - Cada cambio queda en la hoja Cambios, con quién y cuándo.
//
// El repo es público: los datos iniciales NO van en este archivo. Los carga el
// administrador una sola vez desde el tablero. Ver INSTRUCTIVO-CAJAS.md.
// ═══════════════════════════════════════════════════════════════════

var CAJAS = {
  SECTOR: 'LINEA DE CAJAS',
  SUCURSAL: 'la plata',
  ARCHIVO: 'Línea de Cajas - datos del tablero',
  TZ: 'America/Argentina/Buenos_Aires',
  PROP_ID: 'CAJAS_SHEET_ID',
  PROP_CLAVE: 'CAJAS_CLAVE_DEMANDA',   // huella de la clave del envío automático; la clave no se guarda
  PROP_ENVIO: 'CAJAS_ULTIMO_ENVIO',
  PROP_CAMBIOS: 'CAJAS_CAMBIOS',     // { n: último número, l: [[número, ruta], ...] }
  RECORDAR: 80,
  HOJAS: {
    Personas: ['Persona', 'Legajo', 'Nombre', 'Nombre en Base Personal', 'Sector'],
    Planilla: ['Semana', 'Persona', 'Datos'],              // semanas que ya venían en la planilla
    Semanas:  ['Semana', 'Persona', 'Nombre', 'Datos'],    // lo armado en el tablero
    Dias:     ['Dia', 'Datos'],                            // número de caja puesto a mano
    Ventas:   ['Dia', 'Datos'],                            // hora:tickets,artículos,cajas;...
    Demanda:  ['Dia', 'Datos'],                            // hora:cajeros sugeridos,cajas activas,tope de cajas;...
    Ajustes:  ['Clave', 'Datos'],
    Cambios:  ['Cuándo', 'Usuario', 'Dónde', 'Persona', 'Nombre', 'Dato', 'Antes', 'Después']
  }
};


// ─── Entrada (la llama doPost de Seguridad.gs) ─────────────────────

function caj_accion_(usuario, accion, body) {
  if (!caj_puede_(usuario)) return { error: 'El tablero de cajas es solo para Línea de Cajas.', code: 'PERM' };
  var admin = usuario.rol === 'admin', id = PropertiesService.getScriptProperties().getProperty(CAJAS.PROP_ID);
  if (accion === 'cajasPermiso') return { ok: admin || !!id };
  if (accion === 'cajasImportar') {
    if (!admin) return { error: 'Solo el administrador puede cargar los datos iniciales.', code: 'PERM' };
    return caj_bloquear_(function () { return caj_importar_(usuario, body.planilla); });
  }
  if (!id) return admin ? { falta: true } : { error: 'El tablero todavía no tiene datos cargados.' };
  switch (accion) {
    case 'cajasAbrir':   return caj_abrir_(usuario);
    case 'cajasLeer':    return caj_leer_(body.rutas);
    case 'cajasCambios': return caj_desde_(body.desde);
    case 'cajasGuardar': return caj_bloquear_(function () { return caj_guardar_(usuario, String(body.ruta || ''), body.data); });
    case 'cajasTodo':    return caj_todo_(body.desde);
    case 'cajasClaveDemanda':
      if (!admin) return { error: 'Solo el administrador puede crear la clave del envío.', code: 'PERM' };
      return caj_claveNueva_();
  }
  return { error: 'Acción no reconocida: ' + accion };
}

// Envío automático de la demanda horaria. Entra sin sesión, por eso Seguridad.gs lo llama aparte: la clave sólo
// sirve para cargar cajeros sugeridos por hora. No lee nada ni permite ninguna otra acción.
function caj_recibirDemanda_(body) {
  var props = PropertiesService.getScriptProperties(), huella = props.getProperty(CAJAS.PROP_CLAVE), clave = String(body.clave || '');
  if (!huella || clave.length < 40 || seg_sha256_(clave) !== huella) return { error: 'La clave del envío no es válida.', code: 'CLAVE' };
  if (!props.getProperty(CAJAS.PROP_ID)) return { error: 'El tablero todavía no tiene los datos iniciales cargados.', code: 'ESPERA' };
  if (body.prueba === true) return { ok: true };
  var d = body.d, dias = caj_objeto_(d) ? Object.keys(d) : [], anios = {};
  if (!dias.length || dias.length > 100 || !dias.every(function (f) { return caj_fecha_(f) && d[f] && caj_porHora_(d[f]); })) return { error: 'Los datos de la demanda no tienen el formato esperado.', code: 'DATO' };
  dias.forEach(function (f) { (anios[f.slice(0, 4)] = anios[f.slice(0, 4)] || {})[f] = d[f]; });
  return caj_bloquear_(function () {
    props.setProperty(CAJAS.PROP_ENVIO, Utilities.formatDate(new Date(), CAJAS.TZ, 'yyyy-MM-dd HH:mm'));
    Object.keys(anios).forEach(function (a) { caj_guardar_({ nombre: 'Envío automático' }, 'demanda/' + a, { d: anios[a] }); });
    return { ok: true, dias: dias.length };
  });
}

function caj_claveNueva_() {   // reemplaza a la anterior
  var clave = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty(CAJAS.PROP_CLAVE, seg_sha256_(clave));
  return { ok: true, clave: clave };
}

function caj_puede_(u) {
  if (u.rol === 'admin') return true;
  if (u.rol !== 'supervisor') return false;
  var suc = String(u.sucursal || '').trim().toLowerCase();
  if (suc && suc !== CAJAS.SUCURSAL) return false;
  return String(u.sector || '').split(',').some(function (s) { return s.trim().toUpperCase() === CAJAS.SECTOR; });
}


// ─── Lectura ───────────────────────────────────────────────────────

function caj_abrir_(usuario) {
  var personas = {}, semanas = {}, aj = caj_ajustes_();
  caj_filas_('Personas').forEach(function (f) {
    personas[f[0]] = { l: f[1] ? Number(f[1]) : null, n: f[2], s: f[4] };
    if (f[3]) personas[f[0]].b = f[3];
  });
  caj_filas_('Planilla').forEach(function (f) { (semanas[f[0]] = semanas[f[0]] || {})[f[1]] = JSON.parse(f[2]); });
  return {
    ok: true, admin: usuario.rol === 'admin', n: caj_cambios_().n, nombre: usuario.nombreReal || usuario.nombre,
    planilla: { sectores: aj.sectores || [], personas: personas, semanas: semanas, noPrecargar: aj.noPrecargar || [] }
  };
}

function caj_leer_(rutas) {
  if (!Array.isArray(rutas) || rutas.length > 60) return { error: 'Pedido inválido' };
  var n = caj_cambios_().n, docs = {}, hojas = {};   // n se lee antes: si entra un cambio en el medio, se vuelve a pedir
  var hoja = function (h) { return hojas[h] = hojas[h] || caj_filas_(h); };
  for (var i = 0; i < rutas.length; i++) {
    var r = String(rutas[i]), p = r.split('/'), d = {};
    if (p[0] === 'semanas' && caj_domingo_(p[1])) {
      hoja('Semanas').forEach(function (f) { if (f[0] === p[1]) d[f[1]] = JSON.parse(f[3]); }); docs[r] = { f: d };
    } else if (p[0] === 'dias' && caj_fecha_(p[1])) {
      hoja('Dias').forEach(function (f) { if (f[0] === p[1]) d = JSON.parse(f[1]); }); docs[r] = { c: d };
    } else if (p[0] === 'vendo' && /^20\d\d$/.test(p[1])) {
      hoja('Ventas').forEach(function (f) { if (f[1] && f[0].slice(0, 4) === p[1]) d[f[0]] = f[1]; }); docs[r] = { d: d };
    } else if (p[0] === 'demanda' && /^20\d\d$/.test(p[1])) {
      hoja('Demanda').forEach(function (f) { if (f[1] && f[0].slice(0, 4) === p[1]) d[f[0]] = f[1]; });
      docs[r] = { d: d, envio: PropertiesService.getScriptProperties().getProperty(CAJAS.PROP_ENVIO) || '' };
    } else if (r === 'vendo/calculo') docs[r] = caj_ajustes_().calculo || {};
    else if (r === 'config/personal') docs[r] = caj_ajustes_().personal || {};
    else return { error: 'No existe: ' + r };
  }
  return { n: n, docs: docs };
}

// Todo lo cargado desde una fecha, para armar el Excel en el tablero.
function caj_todo_(desde) {
  if (!caj_fecha_(desde)) return { error: 'Fecha inválida' };
  var sem = {}, dias = {}, ventas = {}, demanda = {};
  caj_filas_('Planilla').concat(caj_filas_('Semanas')).forEach(function (f) { if (f[0] >= desde) sem[f[0]] = true; });
  caj_filas_('Dias').forEach(function (f) { if (f[0] >= desde) dias[f[0]] = JSON.parse(f[1]); });
  caj_filas_('Ventas').forEach(function (f) { if (f[1] && f[0] >= desde) ventas[f[0]] = f[1]; });
  caj_filas_('Demanda').forEach(function (f) { if (f[1] && f[0] >= desde) demanda[f[0]] = f[1]; });
  return { semanas: Object.keys(sem).sort(), dias: dias, ventas: ventas, demanda: demanda };
}

function caj_desde_(desde) {
  var c = caj_cambios_(), d = Number(desde) || 0, rutas = {};
  if (d > c.n || (c.l.length && d < c.l[0][0] - 1)) return { n: c.n, rutas: ['*'] };   // faltan cambios viejos: que lea todo
  c.l.forEach(function (x) { if (x[0] > d) rutas[x[1]] = true; });
  return { n: c.n, rutas: Object.keys(rutas) };
}


// ─── Guardado ──────────────────────────────────────────────────────

function caj_guardar_(usuario, ruta, data) {
  var p = ruta.split('/'), anota = [], quien = usuario.nombre;
  if (!caj_objeto_(data)) throw new Error('Datos inválidos');
  if (p[0] === 'semanas' && caj_domingo_(p[1])) caj_guardarSemana_(p[1], data.f, anota);
  else if (p[0] === 'dias' && caj_fecha_(p[1])) caj_guardarDia_(p[1], data.c, anota);
  else if (p[0] === 'vendo' && /^20\d\d$/.test(p[1])) caj_guardarPorHora_('Ventas', p[1], data.d, anota);
  else if (p[0] === 'demanda' && /^20\d\d$/.test(p[1])) caj_guardarPorHora_('Demanda', p[1], data.d, anota);
  else if (ruta === 'vendo/calculo') caj_guardarCalculo_(data, anota);
  else if (ruta === 'config/personal') caj_guardarPersonal_(data, anota);
  else throw new Error('No existe: ' + ruta);
  if (!anota.length) return { n: caj_cambios_().n };

  var gente = caj_gente_(), cuando = Utilities.formatDate(new Date(), CAJAS.TZ, 'yyyy-MM-dd HH:mm:ss');
  caj_escribir_('Cambios', {}, anota.map(function (a) {   // a: [persona, dato, antes, después]
    return [cuando, quien, ruta, a[0] || '', a[0] && gente[a[0]] ? gente[a[0]].n : '', a[1], caj_txt_(a[2]), caj_txt_(a[3])];
  }));
  SpreadsheetApp.flush();
  return { n: caj_avisar_(ruta) };
}

// Horarios. Campos: 0..6 texto del día, o observación, x# horas a mano, e# débito al inicio o al fin, n# novedad ya cargada.
// null borra el dato y vuelve a lo que decía la planilla.
function caj_guardarSemana_(d, f, anota) {
  if (!caj_objeto_(f)) throw new Error('Semana inválida');
  var gente = caj_gente_(), filas = caj_filas_('Semanas'), donde = {}, cambia = {}, nuevas = [];
  filas.forEach(function (x, i) { if (x[0] === d) donde[x[1]] = i; });
  Object.keys(f).forEach(function (p) {
    if (!caj_tiene_(gente, p) || !caj_objeto_(f[p])) throw new Error('Persona desconocida');
    var hay = caj_tiene_(donde, p), o = hay ? JSON.parse(filas[donde[p]][3]) : {}, toco = false;
    Object.keys(f[p]).forEach(function (k) {
      var v = f[p][k], a = caj_tiene_(o, k) ? o[k] : null;
      if (!caj_valido_(k, v)) throw new Error('Dato inválido');
      if (v === a) return;
      if (v === null) delete o[k]; else o[k] = v;
      toco = true; anota.push([p, k, a, v]);
    });
    if (!toco) return;
    var fila = [d, p, gente[p].n, JSON.stringify(o)];
    if (hay) cambia[donde[p]] = fila; else nuevas.push(fila);
  });
  caj_escribir_('Semanas', cambia, nuevas);
}

function caj_valido_(k, v) {
  if (!/^([0-6]|o|[xen][0-6])$/.test(k)) return false;
  if (v === null) return true;
  if (k === 'o') return typeof v === 'string' && v.length <= 200;
  if (k[0] === 'e') return v === 'ini' || v === 'fin';
  if (k[0] === 'x' || k[0] === 'n') return typeof v === 'number' && Math.abs(v) <= 16;
  return typeof v === 'string' && v.length <= 60;
}

function caj_guardarDia_(d, c, anota) {
  if (!caj_objeto_(c)) throw new Error('Día inválido');
  var gente = caj_gente_();
  caj_juntar_('Dias', d, function (o) {
    Object.keys(c).forEach(function (p) {
      var v = c[p], a = caj_tiene_(o, p) ? o[p] : null;
      if (!caj_tiene_(gente, p)) throw new Error('Persona desconocida');
      if (!(v === null || v === 'sin' || v === 'no' || (typeof v === 'number' && v % 1 === 0 && v >= 1 && v <= 50))) throw new Error('Caja inválida');
      if (v === a) return;
      if (v === null) delete o[p]; else o[p] = v;
      anota.push([p, 'caja', a, v]);
    });
  }, anota);
}

function caj_porHora_(v) { return typeof v === 'string' && /^(\d{1,2}:-?[\d.]+,-?[\d.]+,-?[\d.]+(;|$))*$/.test(v); }

function caj_guardarPorHora_(hoja, anio, d, anota) {   // Ventas o Demanda: solo los días que cambian; null borra el día
  if (!caj_objeto_(d)) throw new Error(hoja + ': datos inválidos');
  var filas = caj_filas_(hoja), donde = {}, cambia = {}, nuevas = [], pone = [], saca = [];
  filas.forEach(function (f, i) { donde[f[0]] = i; });
  Object.keys(d).forEach(function (f) {
    var v = d[f] || '';
    if (!caj_fecha_(f) || f.slice(0, 4) !== anio || !caj_porHora_(v)) throw new Error(hoja + ': datos inválidos');
    var hay = caj_tiene_(donde, f);
    if (v === (hay ? filas[donde[f]][1] : '')) return;
    if (hay) cambia[donde[f]] = [f, v]; else nuevas.push([f, v]);
    (v ? pone : saca).push(f);
  });
  caj_escribir_(hoja, cambia, nuevas);
  var r = function (l) { l.sort(); return l.length + (l.length === 1 ? ' día' : ' días') + ', del ' + l[0] + ' al ' + l[l.length - 1]; };
  if (pone.length) anota.push(['', hoja.toLowerCase() + ': días cargados', null, r(pone)]);
  if (saca.length) anota.push(['', hoja.toLowerCase() + ': días borrados', r(saca), null]);
}

function caj_guardarCalculo_(x, anota) {
  var n = function (v, a, b) { return typeof v === 'number' && v >= a && v <= b; };
  var OK = {
    unidad: function (v) { return v === null || v === 0 || v === 1; },
    ritmo: function (v) { return v === null || (caj_objeto_(v) && Object.keys(v).every(function (k) { return /^[01]$/.test(k) && n(v[k], 0, 1e6); })); },
    nivel: function (v) { return ['prom', 'cargado', 'pico'].indexOf(v) >= 0; },
    margen: function (v) { return n(v, 0, 100); }, descanso: function (v) { return n(v, 0, 120); }, minimo: function (v) { return n(v, 1, 50); },
    ausentismo: function (v) { return v === null || n(v, 0, 60); }
  };
  if (!Object.keys(x).every(function (k) { return caj_tiene_(OK, k) && OK[k](x[k]); })) throw new Error('Datos del cálculo inválidos');
  caj_juntar_('Ajustes', 'calculo', function (o) {
    var a = JSON.stringify(o), b = JSON.stringify(x);
    if (a === b) return;
    Object.keys(o).forEach(function (k) { delete o[k]; }); Object.keys(x).forEach(function (k) { o[k] = x[k]; });
    anota.push(['', 'datos del cálculo', a, b]);
  }, anota);
}

function caj_guardarPersonal_(x, anota) {   // a: personas agregadas o corregidas; b: dadas de baja
  var a = x.a || {}, b = x.b || {}, gente = caj_gente_(), sectores = caj_ajustes_().sectores || [];
  if (!caj_objeto_(a) || !caj_objeto_(b)) throw new Error('Datos inválidos');
  caj_juntar_('Ajustes', 'personal', function (o) {
    o.a = o.a || {}; o.b = o.b || {};
    Object.keys(a).forEach(function (p) {
      var q = a[p], y = caj_tiene_(o.a, p) ? o.a[p] : null;
      if (!caj_objeto_(q) || typeof q.l !== 'number' || q.l % 1 || q.l < 1 || q.l > 99999999 || p !== 'p' + q.l || typeof q.n !== 'string' || !q.n.trim() || q.n.length > 80 || sectores.indexOf(q.s) < 0) throw new Error('Persona inválida');
      if (y && y.n === q.n && y.s === q.s) return;
      o.a[p] = { l: q.l, n: q.n, s: q.s }; if (typeof q.b === 'string' && q.b.length <= 80) o.a[p].b = q.b;
      gente[p] = o.a[p]; anota.push([p, 'persona', y && y.n + ' · ' + y.s, q.n + ' · ' + q.s]);
    });
    Object.keys(b).forEach(function (p) {
      if (!caj_tiene_(gente, p)) throw new Error('Persona desconocida');
      if (!!b[p] === !!o.b[p]) return;
      anota.push([p, 'baja', !!o.b[p], !!b[p]]); o.b[p] = !!b[p];
    });
  }, anota);
}


// ─── Datos iniciales (una sola vez) ────────────────────────────────

function caj_importar_(usuario, L) {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty(CAJAS.PROP_ID)) throw new Error('Los datos iniciales ya estaban cargados.');
  if (!caj_objeto_(L) || !Array.isArray(L.sectores) || !caj_objeto_(L.personas) || !caj_objeto_(L.semanas) || !Array.isArray(L.noPrecargar) || !Object.keys(L.personas).length) throw new Error('Ese archivo no es el de los datos iniciales.');
  var filas = { Personas: [], Planilla: [], Ajustes: [['sectores', JSON.stringify(L.sectores)], ['noPrecargar', JSON.stringify(L.noPrecargar)]] };
  Object.keys(L.personas).forEach(function (p) { var x = L.personas[p]; filas.Personas.push([p, x.l == null ? '' : x.l, x.n, x.b || '', x.s]); });
  Object.keys(L.semanas).forEach(function (d) {
    if (!caj_domingo_(d)) throw new Error('Semana inválida en el archivo');
    Object.keys(L.semanas[d]).forEach(function (p) { filas.Planilla.push([d, p, JSON.stringify(L.semanas[d][p])]); });
  });
  var ss = SpreadsheetApp.create(CAJAS.ARCHIVO), vieja = ss.getSheets()[0];
  Object.keys(CAJAS.HOJAS).forEach(function (h) {
    var enc = CAJAS.HOJAS[h], sh = ss.insertSheet(h);
    sh.getRange(1, 1, 1, enc.length).setNumberFormat('@').setValues([enc]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (filas[h]) sh.getRange(2, 1, filas[h].length, enc.length).setNumberFormat('@').setValues(filas[h].map(function (f) { return f.map(caj_celda_); }));
  });
  ss.deleteSheet(vieja);
  SpreadsheetApp.flush();
  props.setProperty(CAJAS.PROP_ID, ss.getId());
  return { ok: true, personas: filas.Personas.length, semanas: Object.keys(L.semanas).length };
}


// ─── Ayudas ────────────────────────────────────────────────────────

function caj_hoja_(nombre) {
  var ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty(CAJAS.PROP_ID)), sh = ss.getSheetByName(nombre);
  if (!sh && nombre === 'Demanda') {   // las planillas creadas antes de esta hoja no la tienen
    var enc = CAJAS.HOJAS.Demanda;
    sh = ss.insertSheet(nombre); sh.getRange(1, 1, 1, enc.length).setNumberFormat('@').setValues([enc]).setFontWeight('bold'); sh.setFrozenRows(1);
  }
  if (!sh) throw new Error('Falta la hoja ' + nombre + ' en la planilla del tablero de cajas');
  return sh;
}
function caj_filas_(nombre) {   // sin encabezado, todo como texto
  var sh = caj_hoja_(nombre), n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, CAJAS.HOJAS[nombre].length).getDisplayValues() : [];
}
// cambia: { número de fila de datos (desde 0): fila }. Se escribe de una sola vez, siempre dentro del bloqueo.
function caj_escribir_(nombre, cambia, nuevas) {
  var sh = caj_hoja_(nombre), cols = CAJAS.HOJAS[nombre].length, idx = Object.keys(cambia).map(Number);
  if (idx.length) {
    var a = Math.min.apply(null, idx), b = Math.max.apply(null, idx), rango = sh.getRange(a + 2, 1, b - a + 1, cols), v = rango.getDisplayValues();
    idx.forEach(function (i) { v[i - a] = cambia[i]; });
    rango.setNumberFormat('@').setValues(v.map(function (f) { return f.map(caj_celda_); }));
  }
  if (nuevas.length) sh.getRange(sh.getLastRow() + 1, 1, nuevas.length, cols).setNumberFormat('@').setValues(nuevas.map(function (f) { return f.map(caj_celda_); }));
}
function caj_juntar_(hoja, clave, f, anota) {   // hojas de dos columnas: clave y datos
  var filas = caj_filas_(hoja), i = filas.map(function (x) { return x[0]; }).indexOf(clave), o = i >= 0 ? JSON.parse(filas[i][1]) : {}, cambia = {};
  f(o);
  if (!anota.length) return;
  var fila = [clave, JSON.stringify(o)];
  if (fila[1].length > 45000) throw new Error('Son demasiados datos para guardar');
  if (i >= 0) { cambia[i] = fila; caj_escribir_(hoja, cambia, []); } else caj_escribir_(hoja, {}, [fila]);
}
function caj_ajustes_() { var o = {}; caj_filas_('Ajustes').forEach(function (f) { o[f[0]] = JSON.parse(f[1]); }); return o; }
function caj_gente_() {
  var o = {}, a = (caj_ajustes_().personal || {}).a || {};
  caj_filas_('Personas').forEach(function (f) { o[f[0]] = { n: f[2] }; });
  Object.keys(a).forEach(function (p) { o[p] = { n: a[p].n }; });
  return o;
}

// Aviso de cambios, para que lo que carga una persona les aparezca a las demás.
function caj_cambios_() {
  var cache = CacheService.getScriptCache(), t = cache.get(CAJAS.PROP_CAMBIOS);
  if (!t) { t = PropertiesService.getScriptProperties().getProperty(CAJAS.PROP_CAMBIOS); if (t) cache.put(CAJAS.PROP_CAMBIOS, t, 21600); }
  return t ? JSON.parse(t) : { n: 0, l: [] };
}
function caj_avisar_(ruta) {
  var props = PropertiesService.getScriptProperties(), c = JSON.parse(props.getProperty(CAJAS.PROP_CAMBIOS) || '{"n":0,"l":[]}');
  c.n++; c.l.push([c.n, ruta]); c.l = c.l.slice(-CAJAS.RECORDAR);
  var t = JSON.stringify(c);
  props.setProperty(CAJAS.PROP_CAMBIOS, t); CacheService.getScriptCache().put(CAJAS.PROP_CAMBIOS, t, 21600);
  return c.n;
}
function caj_bloquear_(f) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return f(); } finally { lock.releaseLock(); }
}

function caj_objeto_(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
function caj_tiene_(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function caj_fecha_(s) { var d = /^20\d\d-\d\d-\d\d$/.test(s) ? new Date(s + 'T12:00:00Z') : null; return !!d && !isNaN(d) && d.toISOString().slice(0, 10) === s; }
function caj_domingo_(s) { return caj_fecha_(s) && new Date(s + 'T12:00:00Z').getUTCDay() === 0; }
function caj_txt_(v) { return v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); }
function caj_celda_(v) { v = String(v); return /^[=+'@-]/.test(v) ? "'" + v : v; }   // nunca como fórmula
