// ═══════════════════════════════════════════════════════════════════
// HR NINI · INFORMES DE EMPLEADOS
// Última actualización: 29/12/2026
//
// Qué hace:
//  - Los supervisores cargan desde el panel el informe de un empleado de su
//    sector, con fotos. El panel lo imprime con el formato del informe en papel
//    para que firme el jefe y el empleado escriba su descargo debajo.
//  - RRHH adjunta el papel firmado escaneado (PDF), decide la medida y cierra.
//  - Todo cambio queda en la hoja Informes_Log (quién, cuándo, qué).
//  - Fotos y PDF quedan en una carpeta de Drive privada. El panel nunca recibe
//    un link de Drive: pide el archivo al servidor, que primero revisa el permiso.
//
// Quién hace qué:
//  - Supervisor: carga informes de su gente. Después solo ve que se generó
//    (número, fecha, empleado y motivo); no ve el estado ni la medida.
//  - Analista / Administrador: bandeja completa (analista con sucursal: solo esa).
//  - Dirección: ve la bandeja, no modifica.
//
// Instalación: agregar este archivo al proyecto "Hr nini" (＋ → Secuencia de
// comandos → "Informes") y reemplazar Seguridad.gs por la versión del repo,
// que ya deriva estas acciones. Ver apps-script/INSTRUCTIVO-INFORMES.md.
// ═══════════════════════════════════════════════════════════════════

var INF = {
  HOJA: 'Informes',
  HOJA_LOG: 'Informes_Log',
  TZ: 'America/Argentina/Buenos_Aires',
  PROP_CARPETA: 'INF_CARPETA_ID',
  NOMBRE_CARPETA: 'HR Nini - Informes (no compartir)',
  COLS: ['ID', 'Fecha carga', 'Sucursal', 'Sector', 'Legajo', 'Empleado', 'Fecha hecho', 'Hora hecho',
         'Motivo', 'Detalle', 'Cargado por', 'Supervisor', 'Fotos', 'PDF firmado', 'Estado', 'Medida',
         'Días suspensión', 'Fecha resolución', 'Resuelto por', 'Notas RRHH', 'Última modificación'],
  ESTADOS: ['Generado', 'Recibido', 'Resuelto', 'Cerrado', 'Anulado'],
  MEDIDAS: ['', 'Sin medida', 'Charla', 'Llamado de atención', 'Amonestación', 'Suspensión'],
  ROLES_RRHH: ['admin', 'analyst'],             // pueden modificar
  ROLES_VER: ['admin', 'analyst', 'director'],  // ven la bandeja
  ROLES_CARGA: ['supervisor', 'admin'],         // admin solo para pruebas
  MAX_FOTOS: 4,
  MAX_BYTES_FOTO: 6 * 1024 * 1024,
  MAX_BYTES_PDF: 15 * 1024 * 1024
};


// ─── Entrada (la llama doPost de Seguridad.gs) ─────────────────────

function inf_accion_(usuario, accion, body) {
  switch (accion) {
    case 'informeCrear':      return inf_crear_(usuario, body);
    case 'informesListar':    return inf_listar_(usuario);
    case 'informeActualizar': return inf_actualizar_(usuario, body);
    case 'informeAdjuntarPdf':return inf_adjuntarPdf_(usuario, body);
    case 'informeArchivo':    return inf_archivo_(usuario, body);
    case 'informeHistorial':  return inf_historial_(usuario, body);
    case 'informesLegajo':    return inf_legajo_(usuario, body.legajo);
  }
  return { error: 'Acción no reconocida: ' + accion };
}


// ─── Hojas y carpeta ───────────────────────────────────────────────

function inf_hoja_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(INF.HOJA);
  if (!sh) {
    sh = ss.insertSheet(INF.HOJA);
    sh.getRange(1, 1, 1, INF.COLS.length).setValues([INF.COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('E:E').setNumberFormat('@');   // legajo como texto
  }
  return sh;
}

function inf_hojaLog_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(INF.HOJA_LOG);
  if (!sh) {
    sh = ss.insertSheet(INF.HOJA_LOG);
    sh.getRange(1, 1, 1, 5).setValues([['Fecha', 'Usuario', 'ID', 'Acción', 'Detalle']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

// Un texto que empieza con = + - @ se guardaría como fórmula, y una hora suelta como fecha: van como texto.
function inf_txt_(v) {
  var s = String(v == null ? '' : v);
  return /^[=+\-@]|^\d{1,2}:\d{2}$/.test(s) ? "'" + s : s;
}

function inf_log_(usuario, id, accion, detalle) {
  inf_hojaLog_().appendRow([new Date(), usuario.nombreReal || usuario.nombre, id, accion, detalle || '']);
}

function inf_carpeta_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(INF.PROP_CARPETA);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var c = DriveApp.createFolder(INF.NOMBRE_CARPETA);
  props.setProperty(INF.PROP_CARPETA, c.getId());
  return c;
}

function inf_subcarpeta_(legajo) {
  var raiz = inf_carpeta_();
  var nombre = 'Legajo ' + legajo;
  var it = raiz.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : raiz.createFolder(nombre);
}

function inf_guardarArchivo_(legajo, nombre, mime, b64, maxBytes) {
  var bytes = Utilities.base64Decode(String(b64 || '').replace(/^data:[^,]+,/, ''));
  if (!bytes.length) throw new Error('Archivo vacío');
  if (bytes.length > maxBytes) throw new Error('El archivo supera el tamaño permitido');
  var blob = Utilities.newBlob(bytes, mime, nombre);
  return inf_subcarpeta_(legajo).createFile(blob).getId();
}


// ─── Lectura ───────────────────────────────────────────────────────

function inf_norm_(v) {
  var s = String(v == null ? '' : v).trim().replace(/\.0+$/, '');
  var n = parseInt(s, 10);
  return isNaN(n) ? s : String(n);
}

function inf_fmt_(v, patron) {
  return (v instanceof Date) ? Utilities.formatDate(v, INF.TZ, patron || 'yyyy-MM-dd') : String(v == null ? '' : v).trim();
}

// Devuelve { sh, filas: [{_fila, ID, ...}] }
function inf_leer_() {
  var sh = inf_hoja_();
  var val = sh.getDataRange().getValues();
  var enc = val[0].map(function (h) { return String(h).trim(); });
  var filas = [];
  for (var i = 1; i < val.length; i++) {
    if (!String(val[i][0]).trim()) continue;
    var o = { _fila: i + 1 };
    enc.forEach(function (h, j) {
      var v = val[i][j];
      if (h === 'Fecha carga' || h === 'Última modificación') o[h] = inf_fmt_(v, 'yyyy-MM-dd HH:mm');
      else if (h === 'Fecha hecho' || h === 'Fecha resolución') o[h] = inf_fmt_(v, 'yyyy-MM-dd');
      else if (h === 'Hora hecho') o[h] = inf_fmt_(v, 'HH:mm');
      else o[h] = (typeof v === 'string') ? v.trim() : v;
    });
    o['Fotos'] = String(o['Fotos'] || '').split(',').map(function (s) { return s.trim(); }).filter(String);
    filas.push(o);
  }
  return { sh: sh, enc: enc, filas: filas };
}

function inf_empleado_(legajo) {
  var leg = inf_norm_(legajo);
  var nom = seg_leerHoja_(SEG.HOJA_NOMINA, 'texto');
  for (var i = 0; i < nom.length; i++) if (inf_norm_(nom[i]['Legajo']) === leg) return nom[i];
  return null;
}

function inf_sucursalDe_(e) {
  var u = String(e['Ubicación'] || e['Ubicacion'] || '').toLowerCase();
  if (u.indexOf('moreno') >= 0) return 'Moreno';
  if (u.indexOf('plata') >= 0) return 'La Plata';
  return String(e['Ubicación'] || e['Ubicacion'] || '').trim();
}

// ¿El usuario de RRHH puede ver este informe? (analista con sucursal: solo esa)
function inf_rrhhVe_(usuario, inf) {
  if (INF.ROLES_VER.indexOf(usuario.rol) < 0) return false;
  var suc = String(usuario.sucursal || '').trim().toLowerCase();
  if (usuario.rol === 'analyst' && suc) return String(inf['Sucursal']).toLowerCase() === suc;
  return true;
}

function inf_esAutor_(usuario, inf) {
  return String(inf['Cargado por']).toLowerCase() === String(usuario.nombre).toLowerCase();
}

// Lo que ve el supervisor: solo que se generó.
function inf_vistaSupervisor_(inf) {
  return { ID: inf.ID, 'Fecha carga': inf['Fecha carga'], Legajo: inf.Legajo, Empleado: inf.Empleado, Sector: inf.Sector,
           Sucursal: inf.Sucursal, 'Fecha hecho': inf['Fecha hecho'], 'Hora hecho': inf['Hora hecho'], Motivo: inf.Motivo,
           Detalle: inf.Detalle, Supervisor: inf.Supervisor, Fotos: inf.Fotos };
}

function inf_vistaRrhh_(inf) {
  var o = {}; Object.keys(inf).forEach(function (k) { if (k !== '_fila') o[k] = inf[k]; });
  return o;
}


// ─── Acciones ──────────────────────────────────────────────────────

function inf_crear_(usuario, body) {
  if (INF.ROLES_CARGA.indexOf(usuario.rol) < 0) return { error: 'Solo los supervisores cargan informes', code: 'PERM' };

  var leg = inf_norm_(body.legajo);
  if (!leg) return { error: 'Elegí al empleado' };
  var e = inf_empleado_(leg);
  if (!e) return { error: 'No encontré ese legajo en la nómina' };
  if (usuario.rol === 'supervisor') {
    if (!String(usuario.sector || '').trim()) return { error: 'Tu usuario no tiene sector asignado. Pedile a RRHH que lo cargue.', code: 'PERM' };
    var alc = seg_alcance_(usuario);
    if (alc && !alc.empleado(e)) return { error: 'Ese empleado no es de tu sector', code: 'PERM' };
  }

  var m = String(body.fechaHecho || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return { error: 'Falta la fecha del hecho' };
  var fHecho = new Date(+m[1], +m[2] - 1, +m[3]);
  var hoy = new Date();
  if (fHecho > hoy) return { error: 'La fecha del hecho no puede ser futura' };
  if ((hoy - fHecho) > 60 * 86400000) return { error: 'El hecho tiene más de 60 días. Consultalo con RRHH antes de cargarlo.' };
  var hora = String(body.horaHecho || '').trim();
  if (hora && !/^\d{1,2}:\d{2}$/.test(hora)) return { error: 'La hora no es válida' };
  var motivo = String(body.motivo || '').trim().slice(0, 80);
  if (!motivo) return { error: 'Elegí el motivo' };
  var detalle = String(body.detalle || '').trim().slice(0, 4000);
  if (detalle.length < 30) return { error: 'Contá el hecho con más detalle (qué pasó, dónde, a qué hora)' };
  var fotos = Array.isArray(body.fotos) ? body.fotos : [];
  if (fotos.length > INF.MAX_FOTOS) return { error: 'Máximo ' + INF.MAX_FOTOS + ' fotos' };

  var suc = inf_sucursalDe_(e);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var datos = inf_leer_();
    var anio = Utilities.formatDate(hoy, INF.TZ, 'yyyy');
    var pref = 'INF-' + (suc === 'Moreno' ? 'MO' : 'LP') + '-' + anio + '-';
    var max = 0;
    datos.filas.forEach(function (f) {
      var s = String(f.ID);
      if (s.indexOf(pref) === 0) max = Math.max(max, parseInt(s.slice(pref.length), 10) || 0);
    });
    var id = pref + ('000' + (max + 1)).slice(-Math.max(4, String(max + 1).length));

    var idsFotos = fotos.map(function (f, i) {
      var mime = /^image\/(jpeg|png|webp)$/.test(f.mime) ? f.mime : 'image/jpeg';
      return inf_guardarArchivo_(leg, id + '_foto' + (i + 1) + '.jpg', mime, f.b64, INF.MAX_BYTES_FOTO);
    });

    var fila = {
      'ID': id, 'Fecha carga': hoy, 'Sucursal': suc, 'Sector': String(e['Sector'] || '').trim(), 'Legajo': leg,
      'Empleado': String(e['Nombre'] || '').trim(), 'Fecha hecho': fHecho, 'Hora hecho': inf_txt_(hora), 'Motivo': inf_txt_(motivo),
      'Detalle': inf_txt_(detalle), 'Cargado por': usuario.nombre, 'Supervisor': usuario.nombreReal || usuario.nombre,
      'Fotos': idsFotos.join(','), 'PDF firmado': '', 'Estado': 'Generado', 'Medida': '', 'Días suspensión': '',
      'Fecha resolución': '', 'Resuelto por': '', 'Notas RRHH': '', 'Última modificación': hoy
    };
    datos.sh.appendRow(datos.enc.map(function (h) { return fila[h] === undefined ? '' : fila[h]; }));
    inf_log_(usuario, id, 'Generado', leg + ' · ' + motivo + (idsFotos.length ? ' · ' + idsFotos.length + ' foto(s)' : ''));
    var guardado = inf_leer_().filas.filter(function (f) { return f.ID === id; })[0];
    return { ok: true, informe: inf_vistaSupervisor_(guardado) };
  } finally {
    lock.releaseLock();
  }
}

function inf_listar_(usuario) {
  var filas = inf_leer_().filas;
  if (usuario.rol === 'supervisor') {
    return { rol: 'supervisor', informes: filas.filter(function (f) { return inf_esAutor_(usuario, f); }).map(inf_vistaSupervisor_).reverse() };
  }
  if (INF.ROLES_VER.indexOf(usuario.rol) < 0) return { error: 'Sin permiso', code: 'PERM' };
  return { rol: 'rrhh', puedeEditar: INF.ROLES_RRHH.indexOf(usuario.rol) >= 0,
           informes: filas.filter(function (f) { return inf_rrhhVe_(usuario, f); }).map(inf_vistaRrhh_).reverse() };
}

function inf_legajo_(usuario, legajo) {
  if (INF.ROLES_VER.indexOf(usuario.rol) < 0) return { error: 'Sin permiso', code: 'PERM' };
  var leg = inf_norm_(legajo);
  return inf_leer_().filas.filter(function (f) { return inf_norm_(f.Legajo) === leg && inf_rrhhVe_(usuario, f); }).map(inf_vistaRrhh_).reverse();
}

function inf_buscar_(id) {
  var d = inf_leer_();
  for (var i = 0; i < d.filas.length; i++) if (d.filas[i].ID === String(id || '').trim()) return { d: d, inf: d.filas[i] };
  return null;
}

function inf_actualizar_(usuario, body) {
  if (INF.ROLES_RRHH.indexOf(usuario.rol) < 0) return { error: 'Solo RRHH modifica informes', code: 'PERM' };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var r = inf_buscar_(body.id);
    if (!r || !inf_rrhhVe_(usuario, r.inf)) return { error: 'No encontré ese informe' };
    var inf = r.inf, d = r.d;
    var cambios = {};

    if (body.estado !== undefined && body.estado !== inf.Estado) {
      if (INF.ESTADOS.indexOf(body.estado) < 0) return { error: 'Estado no válido' };
      if ((inf.Estado === 'Cerrado' || inf.Estado === 'Anulado') && usuario.rol !== 'admin') return { error: 'Solo el administrador puede reabrir un informe cerrado o anulado' };
      if ((inf.Estado === 'Cerrado' || inf.Estado === 'Anulado') && !String(body.motivoCambio || '').trim()) return { error: 'Para reabrir, escribí el motivo del cambio' };
      if (body.estado === 'Anulado' && !String(body.motivoCambio || '').trim()) return { error: 'Para anular, escribí el motivo' };
      cambios['Estado'] = body.estado;
    }
    var bloqueado = (inf.Estado === 'Cerrado' || inf.Estado === 'Anulado') && !cambios['Estado'];
    if (!bloqueado) {
      if (body.medida !== undefined && body.medida !== inf.Medida) {
        if (INF.MEDIDAS.indexOf(body.medida) < 0) return { error: 'Medida no válida' };
        cambios['Medida'] = body.medida;
      }
      var medidaFinal = cambios['Medida'] !== undefined ? cambios['Medida'] : inf.Medida;
      if (body.diasSusp !== undefined || cambios['Medida'] !== undefined) {
        var dias = medidaFinal === 'Suspensión' ? (parseInt(body.diasSusp, 10) || 0) : '';
        if (medidaFinal === 'Suspensión' && (dias < 1 || dias > 30)) return { error: 'Indicá los días de suspensión (1 a 30)' };
        if (String(dias) !== String(inf['Días suspensión'])) cambios['Días suspensión'] = dias;
      }
    }
    if (body.notaNueva && String(body.notaNueva).trim()) {
      var sello = Utilities.formatDate(new Date(), INF.TZ, 'dd/MM/yyyy HH:mm') + ' · ' + (usuario.nombreReal || usuario.nombre);
      cambios['Notas RRHH'] = (inf['Notas RRHH'] ? inf['Notas RRHH'] + '\n' : '') + '[' + sello + '] ' + String(body.notaNueva).trim().slice(0, 1500);
    }

    // Reglas del circuito
    var estadoFinal = cambios['Estado'] || inf.Estado;
    var medidaF = cambios['Medida'] !== undefined ? cambios['Medida'] : inf.Medida;
    if ((estadoFinal === 'Resuelto' || estadoFinal === 'Cerrado') && !medidaF) return { error: 'Para resolver o cerrar, elegí la medida (puede ser "Sin medida")' };
    if (cambios['Estado'] === 'Cerrado' && !inf['PDF firmado']) return { error: 'Para cerrar, primero adjuntá el informe firmado con el descargo' };
    if (cambios['Medida'] !== undefined && medidaF && (inf.Estado === 'Generado' || inf.Estado === 'Recibido') && !cambios['Estado']) {
      cambios['Estado'] = estadoFinal = 'Resuelto';
    }
    if (cambios['Medida'] !== undefined || (cambios['Estado'] === 'Resuelto')) {
      cambios['Fecha resolución'] = new Date();
      cambios['Resuelto por'] = usuario.nombreReal || usuario.nombre;
    }

    var claves = Object.keys(cambios);
    if (!claves.length) return { ok: true, informe: inf_vistaRrhh_(inf), sinCambios: true };
    cambios['Última modificación'] = new Date();
    Object.keys(cambios).forEach(function (h) {
      var c = d.enc.indexOf(h);
      if (c >= 0) d.sh.getRange(inf._fila, c + 1).setValue(cambios[h]);
    });
    var det = claves.filter(function (k) { return k !== 'Notas RRHH' && k !== 'Fecha resolución' && k !== 'Resuelto por'; })
      .map(function (k) { return k + ': ' + (inf[k] === '' ? '—' : inf[k]) + ' → ' + (cambios[k] === '' ? '—' : cambios[k]); });
    if (cambios['Notas RRHH']) det.push('Nota agregada');
    if (body.motivoCambio) det.push('Motivo: ' + String(body.motivoCambio).trim().slice(0, 300));
    inf_log_(usuario, inf.ID, 'Modificado', det.join(' · '));
    return { ok: true, informe: inf_vistaRrhh_(inf_buscar_(inf.ID).inf) };
  } finally {
    lock.releaseLock();
  }
}

function inf_adjuntarPdf_(usuario, body) {
  if (INF.ROLES_RRHH.indexOf(usuario.rol) < 0) return { error: 'Solo RRHH adjunta el informe firmado', code: 'PERM' };
  var r = inf_buscar_(body.id);
  if (!r || !inf_rrhhVe_(usuario, r.inf)) return { error: 'No encontré ese informe' };
  if (r.inf.Estado === 'Cerrado' || r.inf.Estado === 'Anulado') return { error: 'El informe está ' + r.inf.Estado.toLowerCase() };
  var mime = String(body.mime || '');
  if (!/^(application\/pdf|image\/(jpeg|png))$/.test(mime)) return { error: 'Subí el escaneo en PDF, JPG o PNG' };
  var ext = mime === 'application/pdf' ? '.pdf' : (mime === 'image/png' ? '.png' : '.jpg');
  var fileId = inf_guardarArchivo_(r.inf.Legajo, r.inf.ID + '_firmado' + ext, mime, body.b64, INF.MAX_BYTES_PDF);
  var c = r.d.enc.indexOf('PDF firmado'), ce = r.d.enc.indexOf('Estado'), cu = r.d.enc.indexOf('Última modificación');
  var anterior = r.inf['PDF firmado'];
  r.d.sh.getRange(r.inf._fila, c + 1).setValue(fileId);
  if (r.inf.Estado === 'Generado') r.d.sh.getRange(r.inf._fila, ce + 1).setValue('Recibido');
  r.d.sh.getRange(r.inf._fila, cu + 1).setValue(new Date());
  inf_log_(usuario, r.inf.ID, anterior ? 'PDF firmado reemplazado' : 'PDF firmado adjuntado', r.inf.Estado === 'Generado' ? 'Generado → Recibido' : '');
  return { ok: true, informe: inf_vistaRrhh_(inf_buscar_(r.inf.ID).inf) };
}

// Devuelve el archivo en base64 si pertenece a un informe que el usuario puede ver.
function inf_archivo_(usuario, body) {
  var r = inf_buscar_(body.id);
  if (!r) return { error: 'No encontré ese informe' };
  var inf = r.inf, fileId = String(body.fileId || '');
  var permitido = inf_rrhhVe_(usuario, inf) || (usuario.rol === 'supervisor' && inf_esAutor_(usuario, inf));
  if (!permitido) return { error: 'Sin permiso', code: 'PERM' };
  var esFoto = inf.Fotos.indexOf(fileId) >= 0;
  var esPdf = fileId && fileId === String(inf['PDF firmado']);
  if (!esFoto && !(esPdf && inf_rrhhVe_(usuario, inf))) return { error: 'Ese archivo no es de este informe', code: 'PERM' };
  var blob = DriveApp.getFileById(fileId).getBlob();
  return { ok: true, mime: blob.getContentType(), nombre: blob.getName(), b64: Utilities.base64Encode(blob.getBytes()) };
}

function inf_historial_(usuario, body) {
  var r = inf_buscar_(body.id);
  if (!r || !inf_rrhhVe_(usuario, r.inf)) return { error: 'No encontré ese informe' };
  var val = inf_hojaLog_().getDataRange().getValues();
  var out = [];
  for (var i = 1; i < val.length; i++) {
    if (String(val[i][2]) !== r.inf.ID) continue;
    out.push({ fecha: inf_fmt_(val[i][0], 'dd/MM/yyyy HH:mm'), usuario: val[i][1], accion: val[i][3], detalle: val[i][4] });
  }
  return out.reverse();
}

// Ejecutar una vez desde el editor (▶) para crear las hojas y la carpeta,
// y autorizar el acceso a Drive.
function informesInstalar() {
  inf_hoja_();
  inf_hojaLog_();
  var c = inf_carpeta_();
  Logger.log('Listo. Carpeta de Drive: ' + c.getUrl());
}
