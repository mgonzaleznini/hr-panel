// ═══════════════════════════════════════════════════════════════════
// HR NINI · NOVEDADES DEL PERSONAL
// Última actualización: 29/12/2026 (prueba con Línea de Cajas)
//
// Reemplaza la carga en las planillas por sector, con el mismo circuito:
//  - Jefes y supervisores cargan las novedades de la gente de su sector y ven
//    todas las de su sector, también las que cargó otro responsable.
//  - RRHH (analista y administrador) descarga las pendientes en Excel, las
//    carga en el sistema y las marca "Cargado". Si algo está mal, la marca
//    "Novedad mal cargada" con una observación y el sector la corrige.
//  - Dirección ve solo cantidades por sector.
//  - Una vez por día sale un único mail con cantidades, sin nombres.
//  - Nada se borra: se anula con motivo. Todo queda en Novedades_Log.
//
// Los mails de destino NO van en este archivo (el repo es público): se cargan
// en Configuración del proyecto → Propiedades de la secuencia de comandos →
// NOV_MAILS. Ver apps-script/INSTRUCTIVO-NOVEDADES.md.
// ═══════════════════════════════════════════════════════════════════

var NOV = {
  HOJA: 'Novedades',
  HOJA_LOG: 'Novedades_Log',
  TZ: 'America/Argentina/Buenos_Aires',
  PROP_MAILS: 'NOV_MAILS',
  PROP_ULTIMO: 'NOV_ULTIMO_RESUMEN',
  HORA_RESUMEN: 18,                               // Google lo manda entre las 18 y las 19
  PANEL_URL: 'https://mgonzaleznini.github.io/hr-panel/',
  // Prueba: solo estos sectores usan Novedades (RRHH ve y carga todos). Vacío [] = todos los
  // sectores y Dirección. Cambiarlo también en novedades.js (NOV_PILOTO).
  PILOTO: ['LINEA DE CAJAS'],
  COLS: ['ID', 'Fecha carga', 'Sucursal', 'Sector', 'Legajo', 'Empleado', 'Tipo', 'Fecha', 'Fecha hasta', 'Desde', 'Hasta',
         'Horas', 'Descuenta', 'Comentario', 'Cargado por', 'Estado', 'Observación RRHH', 'Marcado por',
         'Fecha marcado', 'Motivo anulación', 'Versión'],
  ROLES_RRHH: ['admin', 'analyst'],
  ROLES_CARGA: ['admin', 'analyst', 'supervisor'],
  DIAS_LISTA: 400,       // cuánto para atrás se envía al panel
  DIAS_ATRAS: 60,        // el supervisor no carga fechas más viejas (evita 16/06 en vez de 16/12)
  MAX_PERSONAS: 80,      // en una misma carga
  // Lista única de tipos (la de la "Planilla única de novedades"). Para cada dato:
  // S = obligatorio · O = opcional · N = no va. Orden: desde, hasta, horas, descuenta, fechaHasta.
  // sistema: false = no se carga al sistema, nunca queda pendiente.
  TIPOS: [
    ['Ausencia con aviso',  'NNNNO', 'Faltó y avisó.'],
    ['Ausencia sin aviso',  'NNNNO', 'Faltó sin avisar.'],
    ['Cambio de horario',   'SSNNO', 'Trabaja en otro horario: entrada y salida.'],
    ['Compensatorio',       'NNONO', 'Día compensatorio por horas trabajadas de más.'],
    ['Curso',               'OONNO', 'Asiste a una capacitación.'],
    ['Donacion de sangre',  'NNNNN', 'Presentar certificado.'],
    ['Enfermedad',          'NNNNO', 'Solo aviso: la licencia la informa el centro médico.', false],
    ['Fallecimiento',       'NNNNS', 'Licencia por fallecimiento.'],
    ['Franco adelantado',   'NNNNN', 'Se toma el franco antes del domingo que va a trabajar.'],
    ['Franco adeudado',     'NNNNN', 'Franco que se le debía y se toma ahora.', false],
    ['Franco semanal',      'NNNNN', 'Trabajó el domingo y se toma el franco en la semana.'],
    ['Hora credito',        'OOSNN', 'Horas a favor.'],
    ['Hora debito',         'OOSNN', 'Horas en contra.'],
    ['Hora de compra',      'NNNNN', 'Hora de compra (art. 90).'],
    ['Hora extra',          'OOSNN', 'Horas extra autorizadas.'],
    ['Llegada tarde',       'SNNSN', 'Llegó después de su horario.'],
    ['Matrimonio',          'NNNNS', 'Licencia por matrimonio.'],
    ['Mudanza',             'NNNNN', 'Día por mudanza.'],
    ['Nacimiento',          'NNNNS', 'Licencia por nacimiento.'],
    ['Permiso de examen',   'NNNNO', 'Presentar certificado.'],
    ['Salida anticipada',   'SNNSN', 'Se va antes de terminar su horario.'],
    ['Salida con retorno',  'SSNSN', 'Sale durante la jornada y vuelve.'],
    ['Salida intermedia',   'OONON', 'Salida durante la jornada.'],
    ['Salida justificada',  'OONNN', 'Salida que no se descuenta.'],
    ['Suspension',          'NNNNO', 'Suspensión disciplinaria.', false],
    ['Tarea liviana',       'NNNNS', 'Indicación de tareas livianas.'],
    ['Vacaciones',          'NNNNS', 'Primer y último día.'],
    ['Otro',                'OOOOO', 'Explicar en Comentario.']
  ].map(function (t) {
    return { tipo: t[0], desde: t[1][0], hasta: t[1][1], horas: t[1][2], descuenta: t[1][3], fechaHasta: t[1][4], ayuda: t[2], sistema: t[3] !== false };
  })
};


// ─── Entrada (la llama doPost de Seguridad.gs) ─────────────────────

function nov_accion_(usuario, accion, body) {
  switch (accion) {
    case 'novedadesListar':   return nov_listar_(usuario);
    case 'novedadesCrear':    return nov_crear_(usuario, body);
    case 'novedadCorregir':   return nov_corregir_(usuario, body);
    case 'novedadAnular':     return nov_anular_(usuario, body);
    case 'novedadesMarcar':   return nov_marcar_(usuario, body);
    case 'novedadHistorial':  return nov_historial_(usuario, body);
  }
  return { error: 'Acción no reconocida: ' + accion };
}


// ─── Hojas ─────────────────────────────────────────────────────────

// Todas las celdas son texto: así Google no cambia fechas ni legajos.
function nov_crearHoja_(nombre, cols) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(nombre);
  if (!sh) {
    sh = ss.insertSheet(nombre);
    sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function nov_hoja_() { return nov_crearHoja_(NOV.HOJA, NOV.COLS); }
function nov_hojaLog_() { return nov_crearHoja_(NOV.HOJA_LOG, ['Fecha', 'Usuario', 'ID', 'Acción', 'Detalle']); }

// Un texto que empieza con = + - @ se guardaría como fórmula: se le antepone un apóstrofo.
function nov_celda_(v) {
  var s = String(v == null ? '' : v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function nov_agregar_(sh, filas) {
  sh.getRange(sh.getLastRow() + 1, 1, filas.length, filas[0].length).setNumberFormat('@')
    .setValues(filas.map(function (f) { return f.map(nov_celda_); }));
}

// items: [[ID, detalle], ...]
function nov_log_(usuario, accion, items) {
  var ahora = nov_ahora_(), quien = usuario.nombreReal || usuario.nombre;
  nov_agregar_(nov_hojaLog_(), items.map(function (x) { return [ahora, quien, x[0], accion, x[1] || '']; }));
}

function nov_leer_() {
  var sh = nov_hoja_();
  var val = sh.getDataRange().getDisplayValues();
  var enc = val[0].map(function (h) { return String(h).trim(); });
  var filas = [];
  for (var i = 1; i < val.length; i++) {
    if (!String(val[i][0]).trim()) continue;
    var o = { _fila: i + 1 };
    enc.forEach(function (h, j) { o[h] = String(val[i][j]).trim(); });
    filas.push(o);
  }
  return { sh: sh, enc: enc, filas: filas };
}

function nov_guardar_(d, nov, cambios) {
  Object.keys(cambios).forEach(function (k) { nov[k] = cambios[k]; });
  nov['Versión'] = String((parseInt(nov['Versión'], 10) || 0) + 1);
  d.sh.getRange(nov._fila, 1, 1, d.enc.length).setValues([d.enc.map(function (h) { return nov_celda_(nov[h]); })]);
}

function nov_conCandado_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { lock.releaseLock(); }
}


// ─── Utilidades ────────────────────────────────────────────────────

function nov_ahora_() { return Utilities.formatDate(new Date(), NOV.TZ, 'yyyy-MM-dd HH:mm:ss'); }
function nov_hoy_() { return nov_ahora_().slice(0, 10); }
function nov_dia_(iso) { var p = iso.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000; }
function nov_legajo_(v) { var s = String(v == null ? '' : v).trim().replace(/\.0+$/, ''); return /^\d+$/.test(s) ? String(parseInt(s, 10)) : s; }

function nov_fechaOk_(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return new Date(nov_dia_(s) * 86400000).toISOString().slice(0, 10) === s;
}

function nov_sucursal_(v) {
  var u = String(v || '').trim(), l = u.toLowerCase();
  return l.indexOf('moreno') >= 0 ? 'Moreno' : l.indexOf('plata') >= 0 ? 'La Plata' : u;
}

function nov_esRrhh_(u) { return NOV.ROLES_RRHH.indexOf(u.rol) >= 0; }

function nov_sectores_(u) {
  return String(u.sector || '').split(',').map(function (s) { return s.trim(); })
    .filter(function (s) { return s && (!NOV.PILOTO.length || NOV.PILOTO.indexOf(s.toUpperCase()) >= 0); });
}

// ¿El usuario alcanza a este sector y sucursal? Si falta el dato, NO ve nada:
// un supervisor sin sector cargado no puede terminar viendo a toda la empresa.
function nov_alcanza_(u, sector, sucursal) {
  var suc = nov_sucursal_(u.sucursal);
  if (u.rol === 'admin') return true;
  if (u.rol === 'analyst') return !suc || nov_sucursal_(sucursal) === suc;
  if (u.rol === 'supervisor') return nov_sectores_(u).indexOf(String(sector || '').trim()) >= 0 && (!suc || nov_sucursal_(sucursal) === suc);
  return false;
}

function nov_sinPermiso_(u) {
  if (NOV.ROLES_CARGA.indexOf(u.rol) < 0) return { error: 'Sin permiso', code: 'PERM' };
  if (u.rol === 'supervisor' && u.sector && !nov_sectores_(u).length) return { error: 'Novedades está en prueba con otro sector. Seguí usando la planilla.', code: 'PERM' };
  if (u.rol === 'supervisor' && !nov_sectores_(u).length) return { error: 'Tu usuario no tiene sector asignado. Pedile a RRHH que lo cargue.', code: 'PERM' };
  return null;
}

function nov_vista_(u, n) {
  var o = {};
  NOV.COLS.forEach(function (c) { o[c] = n[c]; });
  o.puedeCorregir = nov_puedeCorregir_(n);
  o.puedeAnular = nov_puedeAnular_(u, n);
  return o;
}

// Mientras no esté cargada en el sistema, la corrige o anula cualquier responsable
// del sector (igual que en la planilla compartida). Queda registrado quién fue.
function nov_puedeCorregir_(n) { return n.Estado !== 'Cargado' && n.Estado !== 'Anulada'; }
function nov_puedeAnular_(u, n) { return nov_puedeCorregir_(n) || (n.Estado === 'Cargado' && nov_esRrhh_(u)); }

// Busca la novedad y revisa que el usuario la alcance y que nadie la haya cambiado mientras tanto.
function nov_buscar_(d, u, id, version) {
  var n = d.filas.filter(function (f) { return f.ID === String(id || '').trim(); })[0];
  if (!n || !nov_alcanza_(u, n.Sector, n.Sucursal)) return { error: 'No encontré esa novedad' };
  if (version !== undefined && String(version) !== n['Versión']) return { error: 'La novedad ' + n.ID + ' cambió recién. Volvé a mirarla antes de seguir.', code: 'CAMBIO' };
  return { nov: n };
}

// Revisa los datos según el tipo. Devuelve { error } o { datos } listos para guardar.
function nov_validar_(u, b) {
  var t = NOV.TIPOS.filter(function (x) { return x.tipo === b.tipo; })[0];
  if (!t) return { error: 'Elegí el tipo de novedad' };
  var txt = function (k) { return String(b[k] == null ? '' : b[k]).trim(); };
  var fecha = txt('fecha'), hasta = t.fechaHasta === 'N' ? '' : txt('fechaHasta');
  if (!nov_fechaOk_(fecha)) return { error: 'Falta la fecha' };
  if (t.fechaHasta === 'S' && !hasta) return { error: 'Falta el último día (Fecha hasta)' };
  if (hasta && !nov_fechaOk_(hasta)) return { error: 'La fecha hasta no es válida' };
  if (hasta && hasta < fecha) return { error: 'La fecha hasta no puede ser anterior a la fecha' };
  var dif = nov_dia_(fecha) - nov_dia_(nov_hoy_());
  if (dif > 365 || (hasta && nov_dia_(hasta) - nov_dia_(fecha) > 400)) return { error: 'Las fechas están a más de un año. Revisalas.' };
  if (!nov_esRrhh_(u) && dif < -NOV.DIAS_ATRAS) return { error: 'La fecha tiene más de ' + NOV.DIAS_ATRAS + ' días. Revisá el mes o pedile a RRHH que la cargue.' };

  var o = { 'Tipo': t.tipo, 'Fecha': fecha, 'Fecha hasta': hasta }, falta = '';
  [['desde', 'Desde', 'la hora de inicio'], ['hasta', 'Hasta', 'la hora de fin'], ['horas', 'Horas', 'la cantidad de horas']].forEach(function (c) {
    var v = t[c[0]] === 'N' ? '' : txt(c[0]);
    if (!v && t[c[0]] === 'S') falta = falta || 'Falta ' + c[2];
    if (v && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) falta = falta || 'Revisá ' + c[2] + ': va como 06:30';
    o[c[1]] = v;
  });
  if (o.Horas === '00:00') falta = falta || 'La cantidad de horas no puede ser cero';
  o['Descuenta'] = t.descuenta === 'N' ? '' : txt('descuenta');
  if (o['Descuenta'] && ['SI', 'NO'].indexOf(o['Descuenta']) < 0) falta = falta || 'Indicá si se descuenta';
  if (t.descuenta === 'S' && !o['Descuenta']) falta = falta || 'Indicá si se descuenta';
  o['Comentario'] = txt('comentario').slice(0, 500);
  if (t.tipo === 'Otro' && !o['Comentario']) falta = falta || 'Explicá la novedad en el comentario';
  if (falta) return { error: falta };
  o['Estado'] = t.sistema ? 'Pendiente' : 'No se carga';
  return { datos: o };
}

function nov_repetida_(filas, leg, o, menosId) {
  return filas.filter(function (n) {
    return n.ID !== menosId && n.Legajo === leg && n.Tipo === o.Tipo && n.Fecha === o.Fecha && n.Desde === o.Desde && n.Estado !== 'Anulada';
  })[0];
}


// ─── Acciones ──────────────────────────────────────────────────────

function nov_listar_(u) {
  if (u.rol === 'director') {
    if (NOV.PILOTO.length) return { error: 'Novedades está en prueba con un sector.', code: 'PERM' };
    var desde30 = nov_dia_(nov_hoy_()) - 30, tot = {};
    nov_leer_().filas.forEach(function (n) {
      if (n.Estado === 'Anulada' || nov_dia_(n['Fecha carga'].slice(0, 10)) < desde30) return;
      var k = n.Sector + '|' + n.Sucursal;
      if (!tot[k]) tot[k] = { Sector: n.Sector, Sucursal: n.Sucursal, cantidad: 0, pendientes: 0 };
      tot[k].cantidad++;
      if (n.Estado === 'Pendiente') tot[k].pendientes++;
    });
    return { vista: 'totales', totales: Object.keys(tot).map(function (k) { return tot[k]; }) };
  }
  var no = nov_sinPermiso_(u); if (no) return no;
  var rrhh = nov_esRrhh_(u), desde = nov_dia_(nov_hoy_()) - NOV.DIAS_LISTA;
  return {
    vista: rrhh ? 'rrhh' : 'sector',
    sectores: rrhh ? [] : nov_sectores_(u),
    tipos: NOV.TIPOS,
    novedades: nov_leer_().filas.filter(function (n) {
      return nov_dia_(n['Fecha carga'].slice(0, 10)) >= desde && nov_alcanza_(u, n.Sector, n.Sucursal);
    }).map(function (n) { return nov_vista_(u, n); }).reverse()
  };
}

// Una misma novedad para una o varias personas (por ejemplo, los compensatorios de Tráfico).
// O se guardan todas o no se guarda ninguna.
function nov_crear_(u, body) {
  var no = nov_sinPermiso_(u); if (no) return no;
  var legajos = (Array.isArray(body.legajos) ? body.legajos : []).map(nov_legajo_)
    .filter(function (l, i, a) { return l && a.indexOf(l) === i; });
  if (!legajos.length) return { error: 'Elegí al menos una persona' };
  if (legajos.length > NOV.MAX_PERSONAS) return { error: 'Hasta ' + NOV.MAX_PERSONAS + ' personas por carga' };
  var v = nov_validar_(u, body); if (v.error) return v;

  var nomina = {};
  seg_leerHoja_(SEG.HOJA_NOMINA, 'texto').forEach(function (e) { nomina[nov_legajo_(e['Legajo'])] = e; });
  var personas = [];
  for (var i = 0; i < legajos.length; i++) {
    var e = nomina[legajos[i]];
    if (!e) return { error: 'No encontré el legajo ' + legajos[i] + ' en la nómina' };
    var p = { leg: legajos[i], nombre: String(e['Nombre'] || '').trim(), sector: String(e['Sector'] || '').trim(), suc: nov_sucursal_(e['Ubicación'] || e['Ubicacion']) };
    if (!nov_alcanza_(u, p.sector, p.suc)) return { error: 'El legajo ' + p.leg + ' no es de tu sector', code: 'PERM' };
    personas.push(p);
  }

  return nov_conCandado_(function () {
    var d = nov_leer_(), ya = personas.filter(function (p) { return nov_repetida_(d.filas, p.leg, v.datos); });
    if (ya.length) return { error: 'Ya está cargada para: ' + ya.map(function (p) { return p.nombre + ' (' + p.leg + ')'; }).join(', '), repetidas: ya.map(function (p) { return p.leg; }) };
    var ahora = nov_ahora_(), anio = ahora.slice(0, 4), max = {};
    d.filas.forEach(function (n) { var m = n.ID.match(/^NOV-(LP|MO)-(\d{4})-(\d+)$/); if (m && m[2] === anio) max[m[1]] = Math.max(max[m[1]] || 0, +m[3]); });
    var filas = personas.map(function (p) {
      var s = p.suc === 'Moreno' ? 'MO' : 'LP';
      max[s] = (max[s] || 0) + 1;
      var f = { 'ID': 'NOV-' + s + '-' + anio + '-' + ('00000' + max[s]).slice(-5), 'Fecha carga': ahora, 'Sucursal': p.suc, 'Sector': p.sector,
                'Legajo': p.leg, 'Empleado': p.nombre, 'Cargado por': u.nombreReal || u.nombre, 'Versión': '1' };
      Object.keys(v.datos).forEach(function (k) { f[k] = v.datos[k]; });
      return f;
    });
    nov_agregar_(d.sh, filas.map(function (f) { return d.enc.map(function (h) { return f[h] === undefined ? '' : f[h]; }); }));
    nov_log_(u, 'Cargada', filas.map(function (f) { return [f.ID, nov_resumen_(f)]; }));
    return { ok: true, ids: filas.map(function (f) { return f.ID; }) };
  });
}

function nov_resumen_(f) {
  return [f.Tipo, f.Fecha + (f['Fecha hasta'] ? ' al ' + f['Fecha hasta'] : ''), [f.Desde, f.Hasta].filter(String).join(' a '),
          f.Horas ? f.Horas + ' hs' : '', f.Descuenta ? 'descuenta: ' + f.Descuenta : ''].filter(String).join(' · ');
}

// Corrige los datos (no la persona) y la vuelve a dejar pendiente.
function nov_corregir_(u, body) {
  var no = nov_sinPermiso_(u); if (no) return no;
  var v = nov_validar_(u, body); if (v.error) return v;
  return nov_conCandado_(function () {
    var d = nov_leer_(), r = nov_buscar_(d, u, body.id, body.version);
    if (r.error) return r;
    if (!nov_puedeCorregir_(r.nov)) return { error: 'Ya está cargada en el sistema. Pedile el cambio a RRHH.', code: 'PERM' };
    if (nov_repetida_(d.filas, r.nov.Legajo, v.datos, r.nov.ID)) return { error: 'Esa persona ya tiene la misma novedad en esa fecha' };
    var antes = nov_resumen_(r.nov);
    nov_guardar_(d, r.nov, v.datos);
    nov_log_(u, 'Corregida', [[r.nov.ID, 'antes: ' + antes + ' | ahora: ' + nov_resumen_(r.nov)]]);
    return { ok: true };
  });
}

function nov_anular_(u, body) {
  var no = nov_sinPermiso_(u); if (no) return no;
  var motivo = String(body.motivo || '').trim().slice(0, 200);
  if (motivo.length < 4) return { error: 'Escribí el motivo de la anulación' };
  return nov_conCandado_(function () {
    var d = nov_leer_(), r = nov_buscar_(d, u, body.id, body.version);
    if (r.error) return r;
    if (!nov_puedeAnular_(u, r.nov)) return { error: 'No podés anular esta novedad. Pedíselo a RRHH.', code: 'PERM' };
    var cargada = r.nov.Estado === 'Cargado';
    nov_guardar_(d, r.nov, { 'Estado': 'Anulada', 'Motivo anulación': motivo });
    nov_log_(u, 'Anulada', [[r.nov.ID, motivo]]);
    return { ok: true, cargada: cargada };
  });
}

// RRHH cambia el estado de carga de una o varias. Las que cambiaron desde que se
// miraron (o descargaron) no se tocan y se informan.
function nov_marcar_(u, body) {
  if (!nov_esRrhh_(u)) return { error: 'Solo RRHH cambia el estado de carga', code: 'PERM' };
  var estado = String(body.estado || ''), obs = String(body.obs || '').trim().slice(0, 300);
  if (['Cargado', 'Pendiente', 'Novedad mal cargada'].indexOf(estado) < 0) return { error: 'Estado no válido' };
  if (estado === 'Novedad mal cargada' && obs.length < 4) return { error: 'Escribí qué tiene que corregir el sector' };
  var items = Array.isArray(body.items) ? body.items.slice(0, 1000) : [];
  if (!items.length) return { error: 'Elegí al menos una novedad' };
  return nov_conCandado_(function () {
    var d = nov_leer_(), ok = [], no = [], ahora = nov_ahora_(), porId = {};
    d.filas.forEach(function (n) { porId[n.ID] = n; });
    items.forEach(function (it) {
      var n = porId[String(it.id)];
      if (!n || !nov_alcanza_(u, n.Sector, n.Sucursal) || String(it.version) !== n['Versión'] || ['Anulada', 'No se carga', estado].indexOf(n.Estado) >= 0) { no.push(String(it.id)); return; }
      nov_guardar_(d, n, { 'Estado': estado, 'Observación RRHH': obs, 'Marcado por': u.nombreReal || u.nombre, 'Fecha marcado': ahora });
      ok.push([n.ID, obs]);
    });
    if (ok.length) nov_log_(u, estado, ok);
    return { ok: true, marcadas: ok.length, sinMarcar: no };
  });
}

function nov_historial_(u, body) {
  var no = nov_sinPermiso_(u); if (no) return no;
  var r = nov_buscar_(nov_leer_(), u, body.id);
  if (r.error) return r;
  return nov_hojaLog_().getDataRange().getDisplayValues().slice(1)
    .filter(function (f) { return f[2] === r.nov.ID; })
    .map(function (f) { return { fecha: f[0], usuario: f[1], accion: f[3], detalle: f[4] }; });
}


// ─── Mails ─────────────────────────────────────────────────────────
// Nunca llevan nombres, legajos, tipos de novedad ni comentarios.

function nov_destinos_() {
  var m = String(PropertiesService.getScriptProperties().getProperty(NOV.PROP_MAILS) || '').split(/[,;]/)
    .map(function (s) { return s.trim(); }).filter(String);
  if (!m.length) throw new Error('Falta cargar NOV_MAILS en las propiedades del proyecto');
  return m.join(',');
}

function nov_esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function nov_enviar_(asunto, cuerpoHtml, texto) {
  MailApp.sendEmail({
    to: nov_destinos_(), subject: asunto, name: 'HRnini', body: texto + '\n\n' + NOV.PANEL_URL,
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:15px;color:#1F2937;max-width:560px">' + cuerpoHtml +
      '<p style="margin-top:22px"><a href="' + NOV.PANEL_URL + '" style="background:#002E9D;color:#fff;text-decoration:none;display:inline-block;margin-bottom:16px;padding:12px 18px;border-radius:8px;font-weight:bold">Abrir HRnini</a></p>' +
      '<p style="color:#5B6474;font-size:13px">Para ver el detalle, entrá al panel y abrí Novedades.</p></div>'
  });
}

// La ejecuta el activador diario. Cuenta lo cargado desde el resumen anterior;
// si no hubo nada, no manda mail. Si el envío falla, entra en el del día siguiente.
function novedadesResumenDiario() {
  var props = PropertiesService.getScriptProperties();
  var ahora = nov_ahora_(), ultimo = props.getProperty(NOV.PROP_ULTIMO) || nov_hoy_() + ' 00:00:00';
  var nuevas = nov_leer_().filas.filter(function (n) {
    return n['Fecha carga'] > ultimo && n['Fecha carga'] <= ahora && n.Estado !== 'Anulada';
  });
  if (nuevas.length) {
    var tabla = {};
    nuevas.forEach(function (n) {
      if (!tabla[n.Sector]) tabla[n.Sector] = { 'La Plata': 0, 'Moreno': 0, total: 0 };
      if (tabla[n.Sector][n.Sucursal] !== undefined) tabla[n.Sector][n.Sucursal]++;
      tabla[n.Sector].total++;
    });
    var sum = { 'La Plata': 0, 'Moreno': 0, total: 0 };
    var fila = function (nom, v, b) {
      var td = '<td style="padding:8px;border-bottom:1px solid #E3E8F2;text-align:right' + (b ? ';font-weight:bold' : '') + '">';
      return '<tr>' + td.replace('right', 'left') + nov_esc_(nom) + '</td>' + td + v['La Plata'] + '</td>' + td + v['Moreno'] + '</td>' + td + v.total + '</td></tr>';
    };
    var filas = Object.keys(tabla).sort().map(function (s) {
      Object.keys(sum).forEach(function (k) { sum[k] += tabla[s][k]; });
      return fila(s, tabla[s]);
    }).join('');
    var cant = nuevas.length === 1 ? '1 novedad cargada' : nuevas.length + ' novedades cargadas';
    var dia = ahora.slice(8, 10) + '/' + ahora.slice(5, 7);
    var th = '<th style="padding:8px;text-align:right;color:#5B6474;font-size:13px;border-bottom:1px solid #B9C3D8">';
    nov_enviar_('Novedades del ' + dia + ': ' + cant,
      '<p>Hay <strong>' + cant + '</strong> desde el resumen anterior.</p>' +
      '<table style="border-collapse:collapse;width:100%;font-size:15px"><tr>' + th.replace('right', 'left') + 'Sector</th>' + th + 'La Plata</th>' + th + 'Moreno</th>' + th + 'Total</th></tr>' + filas + fila('Total', sum, true) + '</table>',
      cant + '. La Plata: ' + sum['La Plata'] + '. Moreno: ' + sum['Moreno'] + '.');
  }
  props.setProperty(NOV.PROP_ULTIMO, ahora);
}


// ─── Ejecutar a mano UNA vez después de pegar este código ──────────
// Crea las hojas y programa el mail diario. Google pide permiso para enviar
// mails y para los activadores. Se puede volver a ejecutar sin duplicar nada.
function novedadesInstalar() {
  var destinos = nov_destinos_();   // si falta NOV_MAILS, avisa y no sigue
  nov_hoja_(); nov_hojaLog_();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'novedadesResumenDiario') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('novedadesResumenDiario').timeBased().everyDays(1).atHour(NOV.HORA_RESUMEN).inTimezone(NOV.TZ).create();
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty(NOV.PROP_ULTIMO)) props.setProperty(NOV.PROP_ULTIMO, nov_ahora_());
  Logger.log('Listo. Mails a: ' + destinos + '. Permiso de correo, envíos disponibles hoy: ' + MailApp.getRemainingDailyQuota());
}
