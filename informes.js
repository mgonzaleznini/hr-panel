// ═══════════════════════════════════════════════════════════════════
// HRnini · INFORMES DE EMPLEADOS
// Última actualización: 29/12/2026 (texto precargado por motivo y pedido de sanción para copiar)
//  - Supervisor: carga el informe (con fotos) y lo imprime para firmar.
//    Después solo ve que se generó.
//  - RRHH (admin / analista; dirección solo lectura): bandeja, PDF firmado,
//    medida, cierre, historial y alertas de plazo.
//  - Ficha 360: bloque "Informes" con los antecedentes de la persona.
// Servidor: apps-script/Informes.gs
// ═══════════════════════════════════════════════════════════════════

const INF_MOTIVOS = INF_MODELOS.map(x => x.m);   // ver informes-modelos.js
const INF_ESTADOS = ['Generado','Recibido','Resuelto','Cerrado','Anulado'];
const INF_MEDIDAS = ['Sin medida','Charla','Llamado de atención','Amonestación','Suspensión'];
const INF_PLAZO_DIAS = 7;        // días desde el hecho para resolver (contemporaneidad)
const INF_PLAZO_PAPEL = 3;       // días desde la carga para recibir el papel firmado
const INF_REINC = { cantidad: 3, dias: 90 };   // reincidencia: 3 o más informes en 90 días

let infDatos = null;             // { rol, puedeEditar, informes }
let infFotosNuevas = [];         // [{mime, b64, url}] del formulario del supervisor

const infF = s => { const m = String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : (s||''); };
const infD = s => { const m = String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2]-1, +m[3]) : null; };
const infDiasDesde = s => { const d = infD(s); return d ? Math.floor((new Date() - d) / 86400000) : 0; };
const infHoyISO = () => { const h = new Date(); return new Date(h.getTime() - h.getTimezoneOffset()*60000).toISOString().slice(0,10); };
const infPillEstado = e => `<span class="pill ${({Generado:'pw',Recibido:'pb',Resuelto:'pg',Cerrado:'pgy',Anulado:'pgy'})[e]||'pgy'}">${escHtml(e||'')}</span>`;
const infMedidaTxt = i => !i['Medida'] ? '' : i['Medida'] === 'Suspensión' ? `Suspensión ${i['Días suspensión']||''} ${Number(i['Días suspensión'])===1?'día':'días'}` : i['Medida'];

async function infCargar(forzar){
  if(infDatos && !forzar) return infDatos;
  infDatos = await api({ action:'informesListar' });
  return infDatos;
}

// Alerta de plazo de un informe abierto
function infAlerta(i){
  if(i['Estado'] === 'Generado' && infDiasDesde(i['Fecha carga']) > INF_PLAZO_PAPEL) return { txt:`Sin papel firmado hace ${infDiasDesde(i['Fecha carga'])} días`, cls:'pw' };
  if((i['Estado'] === 'Generado' || i['Estado'] === 'Recibido') && infDiasDesde(i['Fecha hecho']) > INF_PLAZO_DIAS) return { txt:`${infDiasDesde(i['Fecha hecho'])} días desde el hecho`, cls:'pd' };
  return null;
}

function informesTab(el){
  infLogo();
  if(role === 'supervisor') return infSupervisor(el);
  return infRrhh(el);
}


// ─── SUPERVISOR: carga ────────────────────────────────────────────

function infSupervisor(el){
  infFotosNuevas = [];
  const lista = (employees||[]).filter(e => String(e['Legajo']||'').trim());
  const opciones = lista.map(e => `<option value="${escHtml(String(e['Legajo']).trim())} — ${escHtml(e['Nombre']||'')}"></option>`).join('');
  el.innerHTML = `<div class="sec active" id="inf-sec">
    <div class="sh"><div><h2>Informes</h2><p>Informá a RRHH un hecho de una persona de tu equipo</p></div>${role === 'supervisor' ? '' : '<button class="btn bts" onclick="informesTab(document.getElementById(\'content\'))">Volver a la bandeja</button>'}</div>
    <div class="fcard" id="inf-form">
      <h3>Nuevo informe</h3>
      <div class="fgrid">
        <div class="fg full"><label>Empleado</label><input id="inf-emp" list="inf-emps" placeholder="Escribí el legajo o el apellido" autocomplete="off"><datalist id="inf-emps">${opciones}</datalist></div>
        <div class="fg"><label>Fecha del hecho</label><input type="date" id="inf-fecha" value="${infHoyISO()}" max="${infHoyISO()}"></div>
        <div class="fg"><label>Hora (aprox.)</label><input type="time" id="inf-hora"></div>
        <div class="fg full"><label for="inf-motivo">Motivo</label><select id="inf-motivo"><option value="">Elegí el motivo</option>${[...new Set(INF_MODELOS.map(x=>x.g))].map(g=>`<optgroup label="${g}">${INF_MODELOS.filter(x=>x.g===g).map(x=>`<option>${x.m}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div class="fg full inf-campos" id="inf-campos"></div>
        <div class="fg full" id="inf-extra-g" hidden><label for="inf-extra">Algo más que haga falta saber (opcional)</label><textarea id="inf-extra" rows="2" maxlength="1500"></textarea>
          <p class="inf-ayuda">Escribí solo hechos, sin opiniones. No pongas diagnósticos ni datos de salud.</p></div>
        <div class="fg full"><label>Fotos (opcional, hasta 4)</label><label class="inf-subir" for="inf-fotos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span>Sacar o elegir fotos</span></label><input type="file" id="inf-fotos" class="inf-oculto" accept="image/*" multiple>
          <div id="inf-prev" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"></div></div>
        <div class="fg full" id="inf-texto-g" hidden><label>Así va a quedar el informe</label><div class="inf-texto" id="inf-texto" aria-live="polite"></div></div>
      </div>
      <div class="alert ai" style="margin-top:14px">Al generarlo se abre la hoja para imprimir. La firmás, el empleado escribe su descargo y la llevás a RRHH.</div>
      <div class="brow"><button class="btn btp" id="inf-btn" onclick="infEnviar()">Generar informe</button></div>
    </div>
    <div id="inf-ok"></div>
    <div class="tcard"><div class="thead"><h3>Informes que generaste</h3></div><div id="inf-mios" style="overflow-x:auto"><div style="padding:16px;color:var(--dim)">Cargando...</div></div></div>
  </div>`;
  document.getElementById('inf-motivo').addEventListener('change', infPintarCampos);
  document.getElementById('inf-form').addEventListener('input', infPintarTexto);
  document.getElementById('inf-fotos').addEventListener('change', infElegirFotos);
  infListaSupervisor();
}

// Datos que pide el modelo del motivo elegido. El texto se arma solo mientras se completan.
function infPintarCampos(){
  const mod = infModelo(document.getElementById('inf-motivo').value);
  document.getElementById('inf-campos').innerHTML = !mod ? '' : mod.c.map(([k, etq, ej, op, tipo]) => `<div class="fg${tipo === 'area' ? ' full' : ''}"><label for="infc-${k}">${escHtml(etq)}${op ? ' (opcional)' : ''}</label>${
    tipo === 'area' ? `<textarea id="infc-${k}" data-inf="${k}" rows="4" maxlength="2000" placeholder="${escHtml(ej)}"></textarea>` : `<input id="infc-${k}" data-inf="${k}" type="${tipo || 'text'}" maxlength="300" placeholder="${ej ? 'Ej.: ' + escHtml(ej) : ''}">`}</div>`).join('');
  document.getElementById('inf-extra-g').hidden = document.getElementById('inf-texto-g').hidden = !mod;
  infPintarTexto();
}
function infLeerForm(){
  const mod = infModelo(document.getElementById('inf-motivo').value), datos = {};
  document.querySelectorAll('#inf-campos [data-inf]').forEach(x => { datos[x.dataset.inf] = x.value; });
  return { mod, datos, resto:{ fecha:document.getElementById('inf-fecha').value, hora:document.getElementById('inf-hora').value, extra:document.getElementById('inf-extra').value, fotos:infFotosNuevas.length } };
}
function infPintarTexto(){
  const { mod, datos, resto } = infLeerForm(); if(!mod) return;
  // Los huecos viajan con marcas y recién después de escapar el texto se vuelven etiquetas.
  document.getElementById('inf-texto').innerHTML = escHtml(infTexto(mod, datos, resto, e => `\u0001${e}\u0002`)).replace(/\u0001/g, '<mark>').replace(/\u0002/g, '</mark>');
}

async function infListaSupervisor(){
  const box = document.getElementById('inf-mios'); if(!box) return;
  if(role !== 'supervisor'){ box.closest('.tcard').remove(); return; }
  try {
    const d = await infCargar(true);
    const l = d.informes || [];
    box.innerHTML = l.length ? `<table><thead><tr><th>N°</th><th>Generado</th><th>Empleado</th><th>Motivo</th><th></th></tr></thead><tbody>
      ${l.map(i => `<tr><td style="white-space:nowrap">${escHtml(i.ID)}</td><td>${infF(i['Fecha carga'])}</td><td>${escHtml(i['Empleado'])}<div style="font-size:11px;color:var(--dim)">Legajo ${escHtml(String(i['Legajo']))}</div></td><td>${escHtml(i['Motivo'])}</td>
      <td><button class="btn bts" style="padding:5px 10px" onclick="infImprimirId('${escHtml(i.ID)}')">Reimprimir</button></td></tr>`).join('')}</tbody></table>`
      : '<div style="padding:16px;color:var(--dim)">Todavía no generaste informes.</div>';
  } catch(err){ box.innerHTML = `<div class="alert ad" style="margin:12px">${escHtml(err.message)}</div>`; }
}

// Achica cada foto a 1600 px (JPG) antes de enviarla: menos datos desde el celular.
function infAchicar(file){
  return new Promise((ok, mal) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1600, k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const dataUrl = c.toDataURL('image/jpeg', 0.8);
      ok({ mime:'image/jpeg', b64: dataUrl.split(',')[1], url: dataUrl });
    };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No pude leer la foto ' + file.name)); };
    img.src = url;
  });
}

async function infElegirFotos(ev){
  const files = [...ev.target.files].slice(0, 4 - infFotosNuevas.length);
  for(const f of files){ try { infFotosNuevas.push(await infAchicar(f)); } catch(err){ showToast(err.message); } }
  ev.target.value = '';
  infPintarFotos(); infPintarTexto();
}
function infPintarFotos(){
  const p = document.getElementById('inf-prev'); if(!p) return;
  p.innerHTML = infFotosNuevas.map((f, i) => `<div style="position:relative"><img src="${f.url}" style="width:84px;height:84px;object-fit:cover;border-radius:8px;border:1px solid var(--border)">
    <button onclick="infFotosNuevas.splice(${i},1);infPintarFotos();infPintarTexto()" title="Quitar" style="position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;border:none;background:var(--d);color:#fff;cursor:pointer">×</button></div>`).join('');
}

async function infEnviar(){
  const t = String(document.getElementById('inf-emp').value||'').trim();
  const leg = t.split('—')[0].trim();
  const emp = (employees||[]).find(e => String(e['Legajo']).trim() === leg);
  if(!emp) return showToast('Elegí al empleado de la lista');
  const { mod, datos, resto } = infLeerForm();
  if(!mod) return showToast('Elegí el motivo');
  const falta = mod.c.find(([k, , , op]) => !op && !infLimpio(datos[k]));
  if(falta){ showToast('Falta completar: ' + falta[1]); document.getElementById('infc-' + falta[0]).focus(); return; }
  const body = {
    action:'informeCrear', legajo: leg,
    fechaHecho: document.getElementById('inf-fecha').value,
    horaHecho: document.getElementById('inf-hora').value,
    motivo: document.getElementById('inf-motivo').value,
    detalle: infTexto(mod, datos, resto),
    fotos: infFotosNuevas.map(f => ({ mime:f.mime, b64:f.b64 }))
  };
  const btn = document.getElementById('inf-btn'); btn.disabled = true; btn.textContent = 'Generando...';
  try {
    const r = await api(body);
    const fotos = infFotosNuevas.map(f => f.url);
    infFotosNuevas = [];
    document.getElementById('inf-ok').innerHTML = `<div class="fcard" style="border-color:rgba(15,123,74,.4)">
      <h3 style="color:var(--c)">Informe ${escHtml(r.informe.ID)} generado</h3>
      <p style="font-size:13px;margin-bottom:12px">${escHtml(r.informe['Empleado'])} · ${escHtml(r.informe['Motivo'])}. Imprimilo, firmalo, pedile al empleado que escriba su descargo y llevalo a RRHH.</p>
      <button class="btn btp" id="inf-print-ok">Imprimir para firmar</button></div>`;
    document.getElementById('inf-print-ok').onclick = () => infImprimir(r.informe, fotos);
    ['inf-emp','inf-hora','inf-extra'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('inf-motivo').value = ''; infPintarCampos();
    infPintarFotos();
    infImprimir(r.informe, fotos);
    infDatos = null; infListaSupervisor();
  } catch(err){ showToast(err.message); }
  finally { btn.disabled = false; btn.textContent = 'Generar informe'; }
}


// ─── Hoja para imprimir, firmar y escribir el descargo ────────────

async function infArchivo(id, fileId){
  const r = await api({ action:'informeArchivo', id, fileId });
  return { url:`data:${r.mime};base64,${r.b64}`, mime:r.mime, b64:r.b64, nombre:r.nombre };
}

async function infImprimirId(id){
  const i = ((infDatos && infDatos.informes) || []).find(x => x.ID === id); if(!i) return;
  showToast('Preparando el informe...');
  let fotos = [];
  try { fotos = (await Promise.all((i['Fotos']||[]).map(f => infArchivo(id, f)))).map(a => a.url); } catch(err){ showToast('No pude traer las fotos: ' + err.message); }
  infImprimir(i, fotos);
}

// El logo va dentro del documento: así no depende de que la ventana nueva lo descargue a tiempo.
let infLogoUrl = '';
async function infLogo(){
  if(infLogoUrl) return;
  try { const b = await (await fetch('nini-logo.png')).blob();
    infLogoUrl = await new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = mal; l.readAsDataURL(b); }); } catch(e){}
}

function infImprimir(i, fotos){
  const w = window.open('', '_blank');
  if(!w) return showToast('El navegador bloqueó la ventana. Permití ventanas emergentes para este sitio.');
  const logo = infLogoUrl || new URL('nini-logo.png', location.href).href;
  const dato = (t, v, c = '') => `<div class="${c}"><small>${t}</small><b>${v || '-'}</b></div>`, n = (fotos || []).length;
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${escHtml(i.ID)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>@page{size:A4;margin:12mm 14mm}*{box-sizing:border-box;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font:400 11.5px/1.5 Poppins,Arial,sans-serif;color:#1F2937;max-width:182mm;margin:0 auto}
  header{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #002E9D;padding-bottom:9px}
  header img{height:50px}header div{text-align:right}header h1{font-size:20px;line-height:1.2;color:#002E9D}header p{font-size:11px;color:#4B5563}
  .datos{display:grid;grid-template-columns:repeat(4,1fr);gap:9px 16px;padding:12px 0}
  .datos small{display:block;font-size:9.5px;color:#5B6474;line-height:1.3}.datos b{font-size:12.5px;font-weight:600;line-height:1.35;display:block;overflow-wrap:anywhere}.dos{grid-column:span 2}
  section{border:1px solid #C5CEE0;border-radius:8px;padding:10px 14px;margin-bottom:10px;break-inside:avoid}
  h2{font-size:12px;font-weight:600;color:#002E9D;margin-bottom:5px}
  .texto{white-space:pre-wrap;font-size:12px;line-height:1.6;overflow-wrap:anywhere}
  .fotos{display:grid;grid-template-columns:repeat(${n === 1 ? 1 : n === 3 ? 3 : 2},1fr);gap:8px;margin-top:9px}
  .fotos img{width:100%;height:${n === 1 ? 68 : n === 2 ? 58 : 38}mm;object-fit:contain;background:#F0F3F9;border-radius:6px}
  .junto{break-inside:avoid}.ayuda{font-size:10px;color:#5B6474}.ln{border-bottom:1px solid #AEB8CC;height:8.2mm}
  .firmas{display:grid;grid-template-columns:repeat(3,1fr);gap:22px;padding-top:15mm;break-inside:avoid}
  .firmas div{border-top:1px solid #1F2937;padding-top:4px;text-align:center;font-size:10.5px}.firmas b{display:block;font-weight:600}
  .niega{display:flex;gap:14px;align-items:flex-end;font-size:10.5px;margin-top:9mm;break-inside:avoid}.niega i{width:12px;height:12px;border:1.3px solid #1F2937;border-radius:3px;display:inline-block;vertical-align:-2px;margin-right:6px}
  .niega span{flex:1;border-bottom:1px solid #AEB8CC;padding-bottom:1px}
  footer{margin-top:10px;font-size:9px;color:#5B6474;text-align:center}
  @media screen{body{padding:24px 14px}}</style></head><body>
  <header><img src="${logo}" alt="Nini"><div><h1>Informe</h1><p>N° ${escHtml(i.ID)} · ${escHtml(i['Sucursal'] || 'La Plata')}, ${infF(i['Fecha carga'])}</p></div></header>
  <div class="datos">${dato('Empleado', escHtml(i['Empleado']), 'dos')}${dato('Legajo', escHtml(String(i['Legajo'] || '')))}${dato('Sector', escHtml(i['Sector']))}
    ${dato('Motivo', escHtml(i['Motivo']), 'dos')}${dato('Fecha del hecho', infF(i['Fecha hecho']))}${dato('Hora', i['Hora hecho'] ? escHtml(i['Hora hecho']) + ' hs' : '')}</div>
  <section><h2>Qué pasó</h2><p class="texto">${escHtml(i['Detalle'] || '')}</p>${n ? `<div class="fotos">${fotos.map((u, k) => `<img src="${u}" alt="Foto ${k + 1}">`).join('')}</div>` : ''}</section>
  <div class="junto"><section><h2>Descargo del empleado · ${escHtml(i.ID)}</h2><p class="ayuda">Escribí con tus palabras lo que quieras aclarar sobre este hecho.</p>${'<div class="ln"></div>'.repeat(n === 4 ? 6 : n ? 7 : 13)}</section>
  <div class="firmas"><div><b>Jefe o supervisor</b>${escHtml(i['Supervisor'] || '')}</div><div><b>Empleado</b>Firma y aclaración</div><div><b>Fecha</b>del descargo</div></div>
  <div class="niega"><div><i></i>No quiso firmar</div><span>Testigo 1:</span><span>Testigo 2:</span></div></div>
  <footer>Uso interno de RRHH. Entregar el original firmado en RRHH.</footer>
  <script>Promise.all([Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,2500))]),...[...document.images].map(m=>m.decode().catch(()=>{}))]).then(()=>setTimeout(()=>window.print(),200))<\/script></body></html>`);
  w.document.close();
}


// ─── RRHH: bandeja ────────────────────────────────────────────────

function infRrhh(el){
  el.innerHTML = `<div class="sec active" id="inf-sec">
    <div class="sh"><div><h2>Informes</h2><p>Informes de los supervisores: papel firmado, medida y cierre</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${role === 'admin' ? '<button class="btn btp" onclick="infSupervisor(document.getElementById(\'content\'))">Cargar informe</button>' : ''}<button class="btn bts" onclick="infExportar()">Exportar CSV</button><button class="btn bts" onclick="infRrhhPintar(true)">Actualizar</button></div></div>
    <div id="inf-kpis"></div><div id="inf-alertas"></div>
    <div class="fcard" style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;padding:16px">
      <div class="fg"><label>Buscar</label><input class="sinput" id="inf-q" placeholder="N°, legajo o apellido" style="width:190px"></div>
      <div class="fg"><label>Estado</label><select id="inf-fe"><option value="abiertos">Abiertos</option><option value="">Todos</option>${INF_ESTADOS.map(e=>`<option>${e}</option>`).join('')}</select></div>
      <div class="fg"><label>Sector</label><select id="inf-fs"><option value="">Todos</option></select></div>
      <div class="fg"><label>Motivo</label><select id="inf-fm"><option value="">Todos</option>${INF_MOTIVOS.map(m=>`<option>${m}</option>`).join('')}</select></div>
      <div class="fg"><label>Hecho desde</label><input type="date" id="inf-fd"></div>
      <div class="fg"><label>Hasta</label><input type="date" id="inf-fh"></div>
    </div>
    <div class="tcard"><div class="thead"><h3 id="inf-tit">Informes</h3></div><div id="inf-tabla" style="overflow-x:auto"><div style="padding:16px;color:var(--dim)">Cargando...</div></div></div>
  </div>`;
  ['inf-q','inf-fe','inf-fs','inf-fm','inf-fd','inf-fh'].forEach(id => document.getElementById(id).addEventListener(id==='inf-q'?'input':'change', () => infRrhhTabla()));
  infRrhhPintar(true);
}

function infDeSucursal(){
  const l = (infDatos && infDatos.informes) || [];
  if(role === 'admin' && adminSucursal && adminSucursal !== 'ambas') return l.filter(i => String(i['Sucursal']).toLowerCase() === adminSucursal);
  return l;
}

function infReincidentes(lista){
  const desde = new Date(Date.now() - INF_REINC.dias*86400000), por = {};
  lista.filter(i => i['Estado'] !== 'Anulado' && (infD(i['Fecha hecho'])||0) >= desde).forEach(i => {
    const k = String(i['Legajo']); (por[k] = por[k] || { nombre:i['Empleado'], sector:i['Sector'], n:0 }).n++;
  });
  return Object.entries(por).filter(([,v]) => v.n >= INF_REINC.cantidad).sort((a,b)=>b[1].n-a[1].n);
}

async function infRrhhPintar(forzar){
  const tabla = document.getElementById('inf-tabla'); if(!tabla) return;
  try { await infCargar(forzar); } catch(err){ tabla.innerHTML = `<div class="alert ad" style="margin:12px">${escHtml(err.message)}</div>`; return; }
  const l = infDeSucursal();
  const mes = infHoyISO().slice(0,7);
  const cuenta = f => l.filter(f).length;
  const fuera = l.filter(i => infAlerta(i));
  const kpi = (cls, lbl, v, sub) => `<div class="kcard ${cls}"><div class="klbl">${lbl}</div><div class="kval">${v}</div>${sub?`<div style="font-size:11.5px;color:var(--dim)">${sub}</div>`:''}</div>`;
  document.getElementById('inf-kpis').innerHTML = `<div class="kgrid">
    ${kpi('kw','Esperando papel firmado', cuenta(i=>i['Estado']==='Generado'), 'Generados por el supervisor')}
    ${kpi('ka','Para resolver', cuenta(i=>i['Estado']==='Recibido'), 'Con papel y descargo')}
    ${kpi('kc','Resueltos sin cerrar', cuenta(i=>i['Estado']==='Resuelto'), 'Falta archivar la sanción firmada')}
    ${kpi('kd','Fuera de plazo', fuera.length, `Más de ${INF_PLAZO_DIAS} días desde el hecho o ${INF_PLAZO_PAPEL} sin papel`)}
    ${kpi('kb','Este mes', cuenta(i=>String(i['Fecha carga']).slice(0,7)===mes && i['Estado']!=='Anulado'), 'Informes generados')}</div>`;
  const reinc = infReincidentes(l);
  document.getElementById('inf-alertas').innerHTML =
    (fuera.length ? `<div class="alert ad"><b>${fuera.length} ${fuera.length===1?'informe':'informes'} fuera de plazo.</b> Si se demora la medida, se puede cuestionar por falta de contemporaneidad.</div>` : '') +
    (reinc.length ? `<div class="alert aw"><b>Reincidentes (${INF_REINC.cantidad}+ informes en ${INF_REINC.dias} días):</b>&nbsp;${reinc.slice(0,8).map(([leg,v]) => `<a style="color:inherit;cursor:pointer;text-decoration:underline" onclick="showFichaEmpleado('${escHtml(leg)}')">${escHtml(v.nombre)} (${v.n})</a>`).join(', ')}</div>` : '');
  const sectores = [...new Set(l.map(i => i['Sector']).filter(Boolean))].sort();
  const fs = document.getElementById('inf-fs'), prev = fs.value;
  fs.innerHTML = '<option value="">Todos</option>' + sectores.map(s => `<option ${s===prev?'selected':''}>${escHtml(s)}</option>`).join('');
  infRrhhTabla();
}

function infFiltrados(){
  const q = (document.getElementById('inf-q').value||'').trim().toLowerCase();
  const fe = document.getElementById('inf-fe').value, fs = document.getElementById('inf-fs').value, fm = document.getElementById('inf-fm').value;
  const fd = document.getElementById('inf-fd').value, fh = document.getElementById('inf-fh').value;
  return infDeSucursal().filter(i => {
    if(fe === 'abiertos' && ['Cerrado','Anulado'].includes(i['Estado'])) return false;
    if(fe && fe !== 'abiertos' && i['Estado'] !== fe) return false;
    if(fs && i['Sector'] !== fs) return false;
    if(fm && i['Motivo'] !== fm) return false;
    if(fd && String(i['Fecha hecho']) < fd) return false;
    if(fh && String(i['Fecha hecho']) > fh) return false;
    if(q && ![i.ID, i['Legajo'], i['Empleado']].some(v => String(v).toLowerCase().includes(q))) return false;
    return true;
  });
}

function infRrhhTabla(){
  const box = document.getElementById('inf-tabla'); if(!box) return;
  const l = infFiltrados();
  document.getElementById('inf-tit').textContent = `${l.length} ${l.length===1?'informe':'informes'}`;
  box.innerHTML = l.length ? `<table><thead><tr><th>N°</th><th>Hecho</th><th>Empleado</th><th>Sector</th><th>Motivo</th><th>Estado</th><th>Medida</th><th></th></tr></thead><tbody>
    ${l.map(i => { const a = infAlerta(i); return `<tr>
      <td style="white-space:nowrap">${escHtml(i.ID)}</td>
      <td style="white-space:nowrap">${infF(i['Fecha hecho'])}${a ? `<div><span class="pill ${a.cls}">${escHtml(a.txt)}</span></div>` : ''}</td>
      <td><strong style="cursor:pointer;color:var(--a)" title="Ver ficha 360" onclick="showFichaEmpleado('${escHtml(String(i['Legajo']))}')">${escHtml(i['Empleado'])}</strong><div style="font-size:11px;color:var(--dim)">Legajo ${escHtml(String(i['Legajo']))}</div></td>
      <td>${escHtml(i['Sector'])}<div style="font-size:11px;color:var(--dim)">${escHtml(i['Sucursal'])}</div></td>
      <td>${escHtml(i['Motivo'])}</td><td>${infPillEstado(i['Estado'])}${i['PDF firmado'] ? '' : (i['Estado']==='Anulado' ? '' : '<div style="font-size:11px;color:var(--dim)">sin papel</div>')}</td>
      <td>${escHtml(infMedidaTxt(i))}</td>
      <td><button class="btn btp" style="padding:5px 12px" onclick="infDetalle('${escHtml(i.ID)}')">Ver</button></td></tr>`; }).join('')}</tbody></table>`
    : '<div style="padding:16px;color:var(--dim)">No hay informes con esos filtros.</div>';
}

function infExportar(){
  const cols = ['ID','Fecha carga','Sucursal','Sector','Legajo','Empleado','Fecha hecho','Hora hecho','Motivo','Detalle','Supervisor','Estado','Medida','Días suspensión','Fecha resolución','Resuelto por','Notas RRHH'];
  const esc = v => `"${String(v==null?'':v).replace(/"/g,'""')}"`;
  const csv = '﻿' + [cols.join(';'), ...infFiltrados().map(i => cols.map(c => esc(i[c])).join(';'))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
  a.download = `informes_${infHoyISO()}.csv`; a.click();
}


// ─── RRHH: detalle de un informe ──────────────────────────────────

function infModal(html){
  let m = document.getElementById('inf-modal');
  if(!m){
    m = document.createElement('div'); m.id = 'inf-modal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.6);z-index:200;overflow-y:auto;padding:20px';
    m.addEventListener('click', ev => { if(ev.target === m) infCerrarModal(); });
    document.body.appendChild(m);
  }
  m.innerHTML = `<div style="max-width:920px;margin:0 auto;background:var(--surface);border-radius:16px;padding:24px;box-shadow:0 20px 50px rgba(0,0,0,.25)">${html}</div>`;
  m.style.display = 'block';
}
function infCerrarModal(){ const m = document.getElementById('inf-modal'); if(m) m.style.display = 'none'; }

function infDetalle(id){
  const i = ((infDatos && infDatos.informes) || []).find(x => x.ID === id); if(!i) return;
  const edita = infDatos.puedeEditar;
  const cerrado = ['Cerrado','Anulado'].includes(i['Estado']);
  const otros = ((infDatos && infDatos.informes) || []).filter(x => String(x['Legajo']) === String(i['Legajo']) && x.ID !== i.ID);
  const dato = (l, v) => `<div><div class="klbl" style="margin-bottom:3px">${l}</div><div style="font-size:13px">${v||'—'}</div></div>`;
  const a = infAlerta(i);
  infModal(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:16px">
      <div><div style="font-size:12px;color:var(--dim)">${escHtml(i.ID)} · generado el ${infF(i['Fecha carga'])} por ${escHtml(i['Supervisor'])}</div>
        <h3 style="font-family:Poppins,sans-serif;font-size:19px;margin-top:4px">${escHtml(i['Empleado'])} <span style="font-weight:400;color:var(--dim);font-size:14px">· Legajo ${escHtml(String(i['Legajo']))}</span></h3>
        <div style="margin-top:6px">${infPillEstado(i['Estado'])} ${a ? `<span class="pill ${a.cls}">${escHtml(a.txt)}</span>` : ''}</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn bts" onclick="infImprimirId('${escHtml(i.ID)}')">Imprimir</button>
        <button class="btn bts" onclick="infCerrarModal();showFichaEmpleado('${escHtml(String(i['Legajo']))}')">Ficha 360</button>
        <button class="btn bts" onclick="infCerrarModal()">✕ Cerrar</button></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px">
      ${dato('Sucursal', escHtml(i['Sucursal']))}${dato('Sector', escHtml(i['Sector']))}${dato('Hecho', infF(i['Fecha hecho']) + (i['Hora hecho'] ? ' · ' + escHtml(i['Hora hecho']) : ''))}${dato('Motivo', escHtml(i['Motivo']))}
    </div>
    <div class="cc" style="margin-bottom:14px"><div class="ct">Detalle</div><p style="white-space:pre-wrap;font-size:13px;line-height:1.5;margin-top:6px">${escHtml(i['Detalle'])}</p>
      <div id="inf-det-fotos" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${(i['Fotos']||[]).length ? '<span style="font-size:12px;color:var(--dim)">Cargando fotos...</span>' : ''}</div></div>
    ${edita && i['Estado'] !== 'Anulado' ? `<div class="cc" style="margin-bottom:14px"><div class="ct">Pedido de sanción para Claude</div><div class="cs">Sin nombre ni legajo. Podés cambiarlo antes de copiar.</div>
      <textarea id="infd-pedido" class="inf-pedido" rows="12" aria-label="Pedido de sanción">Buscando los antecedentes...</textarea>
      <div class="brow"><button class="btn btp" id="infd-copiar" onclick="infCopiarPedido()" disabled>Copiar pedido</button></div>
      <p class="inf-ayuda">Los antecedentes salen de la hoja Sanciones de Base Nini: revisá que esté actualizada.</p></div>` : ''}
    <div class="cc" style="margin-bottom:14px"><div class="ct">Informe firmado con descargo</div>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px">
        ${i['PDF firmado'] ? `<button class="btn bts" onclick="infVerPdf('${escHtml(i.ID)}')">Ver escaneo</button>` : '<span style="font-size:13px;color:var(--w)">Todavía no se adjuntó el papel firmado.</span>'}
        ${edita && !cerrado ? `<label class="btn bts" style="text-transform:none;letter-spacing:0;font-size:12px;color:var(--mid)">${i['PDF firmado'] ? 'Reemplazar' : 'Adjuntar PDF o foto'}<input type="file" accept="application/pdf,image/jpeg,image/png" style="display:none" onchange="infSubirPdf('${escHtml(i.ID)}', this)"></label>` : ''}
      </div></div>
    ${edita ? `<div class="cc" style="margin-bottom:14px"><div class="ct">Resolución</div>
      <div class="fgrid" style="margin-top:10px">
        <div class="fg"><label>Estado</label><select id="infd-estado" ${cerrado && role!=='admin' ? 'disabled' : ''}>${INF_ESTADOS.map(e=>`<option ${e===i['Estado']?'selected':''}>${e}</option>`).join('')}</select></div>
        <div class="fg"><label>Medida</label><select id="infd-medida" ${cerrado?'disabled':''} onchange="document.getElementById('infd-dias-g').style.display=this.value==='Suspensión'?'flex':'none'"><option value="">Sin definir</option>${INF_MEDIDAS.map(m=>`<option ${m===i['Medida']?'selected':''}>${m}</option>`).join('')}</select></div>
        <div class="fg" id="infd-dias-g" style="display:${i['Medida']==='Suspensión'?'flex':'none'}"><label>Días de suspensión</label><input type="number" min="1" max="30" id="infd-dias" value="${escHtml(String(i['Días suspensión']||''))}" ${cerrado?'disabled':''}></div>
        <div class="fg full"><label>Agregar nota</label><textarea id="infd-nota" rows="2" placeholder="Lo que se habló con el supervisor, antecedentes considerados, etc."></textarea></div>
        <div class="fg full"><label>Motivo del cambio (obligatorio para anular o reabrir)</label><input id="infd-motivo"></div>
      </div>
      <div style="font-size:11.5px;color:var(--dim);margin-top:8px">Al elegir la medida pasa a <b>Resuelto</b>. Se <b>cierra</b> cuando la sanción firmada queda archivada (o si no hubo medida). Para cerrar hace falta el papel firmado.</div>
      <div class="brow"><button class="btn btp" id="infd-btn" onclick="infGuardar('${escHtml(i.ID)}')">Guardar</button></div></div>`
    : (i['Medida'] ? `<div class="cc" style="margin-bottom:14px"><div class="ct">Resolución</div><div style="font-size:13px;margin-top:6px">${escHtml(infMedidaTxt(i))} · ${infF(i['Fecha resolución'])} · ${escHtml(i['Resuelto por'])}</div></div>` : '')}
    ${i['Notas RRHH'] ? `<div class="cc" style="margin-bottom:14px"><div class="ct">Notas de RRHH</div><p style="white-space:pre-wrap;font-size:12.5px;margin-top:6px">${escHtml(i['Notas RRHH'])}</p></div>` : ''}
    <div class="cgrid" style="margin-bottom:0">
      <div class="cc"><div class="ct">Otros informes de la persona</div><div class="cs">${otros.length} en el registro</div>
        ${otros.length ? `<table><tbody>${otros.slice(0,8).map(o => `<tr style="cursor:pointer" onclick="infDetalle('${escHtml(o.ID)}')"><td>${infF(o['Fecha hecho'])}</td><td>${escHtml(o['Motivo'])}</td><td>${infPillEstado(o['Estado'])}</td><td>${escHtml(infMedidaTxt(o))}</td></tr>`).join('')}</tbody></table>` : '<div style="font-size:13px;color:var(--dim)">Es el primero.</div>'}
        <div style="font-size:11.5px;color:var(--dim);margin-top:8px">Las sanciones del sistema están en la Ficha 360.</div></div>
      <div class="cc"><div class="ct">Historial</div><div id="inf-det-hist" style="font-size:12px;color:var(--dim);margin-top:6px">Cargando...</div></div>
    </div>`);
  if(document.getElementById('infd-pedido')) infArmarPedido(i);
  // Fotos e historial, sin frenar la apertura
  (i['Fotos']||[]).length && Promise.all(i['Fotos'].map(f => infArchivo(i.ID, f))).then(arr => {
    const b = document.getElementById('inf-det-fotos'); if(!b) return;
    b.innerHTML = arr.map(a => `<img src="${a.url}" style="width:150px;height:150px;object-fit:cover;border-radius:10px;border:1px solid var(--border);cursor:zoom-in" onclick="infAbrir('${a.mime}', this.src)">`).join('');
  }).catch(err => { const b = document.getElementById('inf-det-fotos'); if(b) b.innerHTML = `<span style="color:var(--d);font-size:12px">${escHtml(err.message)}</span>`; });
  api({ action:'informeHistorial', id:i.ID }).then(h => {
    const b = document.getElementById('inf-det-hist'); if(!b) return;
    b.innerHTML = (h||[]).map(x => `<div style="padding:6px 0;border-bottom:1px solid var(--border)"><b style="color:var(--text)">${escHtml(x.accion)}</b> · ${escHtml(x.fecha)} · ${escHtml(x.usuario)}${x.detalle ? `<div>${escHtml(x.detalle)}</div>` : ''}</div>`).join('') || 'Sin movimientos.';
  }).catch(err => { const b = document.getElementById('inf-det-hist'); if(b) b.textContent = err.message; });
}

// Texto que RRHH copia y pega para pedir la notificación. No lleva nombre, legajo ni links.
function infPedido(i, sans){
  const mod = infModelo(i['Motivo']), hoy = new Date(), desde = new Date(hoy.getFullYear() - 1, hoy.getMonth(), hoy.getDate());
  const s12 = sans && sans.filter(s => !s.positiva && s.fecha >= desde), f = d => d.toLocaleDateString('es-AR', { day:'2-digit', month:'2-digit', year:'numeric' });
  const susp = s12 ? s12.reduce((t, s) => t + s.dias, 0) : 0;
  const ant = !s12 ? ['No se pudieron traer. Revisalos en la Ficha 360 antes de definir la medida.'] : !s12.length ? ['Sin sanciones registradas en ese período.']
    : s12.slice(0, 12).map(s => `- ${f(s.fecha)}: ${s.tipo}${s.dias ? ` de ${s.dias} ${s.dias === 1 ? 'día' : 'días'}` : ''}. ${s.hecho || s.motivo || 'Sin motivo cargado'}${s.agravante ? ` (${s.agravante})` : ''}`).concat(s12.length > 12 ? [`- Y ${s12.length - 12} más.`] : []);
  return [
    'Redactá la sanción de Nini con los modelos y la escala de RRHH, a partir de este informe del supervisor.', '',
    `Informe: ${i.ID}`, `Sede: ${i['Sucursal']}`, `Sector: ${i['Sector']}`,
    `Fecha del hecho: ${infF(i['Fecha hecho'])}${i['Hora hecho'] ? `, ${i['Hora hecho']} hs` : ''}`,
    `Motivo: ${i['Motivo']}${mod && mod.cat !== i['Motivo'] ? ` (modelo sugerido: ${mod.cat})` : ''}`, '',
    'Hecho:', String(i['Detalle'] || '').replace(' Se adjuntan imágenes.', '').replace(' ' + INF_CIERRE, ''), '',
    'Antecedentes de los últimos 12 meses:', ...ant, ...(susp ? [`Días de suspensión en ese período: ${susp}.`] : []), '',
    i['PDF firmado'] ? 'Descargo del empleado: está en el informe firmado. [Agregar acá lo que dijo, si corresponde]' : 'Descargo del empleado: todavía no llegó el informe firmado.',
    ...(i['Medida'] ? [`Medida definida: ${infMedidaTxt(i)}.`] : []),
  ].join('\n');
}
async function infArmarPedido(i){
  let sans = null;
  try { sans = sanProcesar(await api({ action:'sancionesLegajo', legajo:i['Legajo'] })); } catch(err){ console.warn('sanciones', err.message); }
  const t = document.getElementById('infd-pedido'); if(!t || t.dataset.id) return;
  t.dataset.id = i.ID; t.value = infPedido(i, sans);
  document.getElementById('infd-copiar').disabled = false;
}
async function infCopiarPedido(){
  const t = document.getElementById('infd-pedido');
  try { await navigator.clipboard.writeText(t.value); showToast('Pedido copiado'); }
  catch(e){ t.focus(); t.select(); showToast(document.execCommand('copy') ? 'Pedido copiado' : 'Quedó seleccionado: copialo con Ctrl+C'); }
}

function infAbrir(mime, dataUrl){
  const b64 = dataUrl.split(',')[1], bin = atob(b64), arr = new Uint8Array(bin.length);
  for(let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
  window.open(URL.createObjectURL(new Blob([arr], {type:mime})), '_blank');
}

async function infVerPdf(id){
  const i = infDatos.informes.find(x => x.ID === id); if(!i) return;
  showToast('Abriendo el escaneo...');
  try { const a = await infArchivo(id, i['PDF firmado']); infAbrir(a.mime, a.url); } catch(err){ showToast(err.message); }
}

function infLeerArchivo(file){
  return new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => mal(new Error('No pude leer el archivo')); r.readAsDataURL(file); });
}

async function infSubirPdf(id, input){
  const f = input.files && input.files[0]; if(!f) return;
  if(f.size > 15*1024*1024) return showToast('El archivo pesa más de 15 MB');
  showToast('Subiendo el escaneo...');
  try {
    const b64 = await infLeerArchivo(f);
    const r = await api({ action:'informeAdjuntarPdf', id, mime: f.type, b64 });
    infReemplazar(r.informe); showToast('Escaneo adjuntado'); infDetalle(id); infRrhhPintar(false);
  } catch(err){ showToast(err.message); }
}

function infReemplazar(nuevo){
  const l = infDatos.informes, k = l.findIndex(x => x.ID === nuevo.ID);
  if(k >= 0) l[k] = nuevo;
}

async function infGuardar(id){
  const val = x => { const n = document.getElementById(x); return n ? n.value : undefined; };
  const body = { action:'informeActualizar', id, estado: val('infd-estado'), medida: val('infd-medida'), diasSusp: val('infd-dias'),
    notaNueva: val('infd-nota'), motivoCambio: val('infd-motivo') };
  const btn = document.getElementById('infd-btn'); btn.disabled = true; btn.textContent = 'Guardando...';
  try {
    const r = await api(body);
    infReemplazar(r.informe);
    showToast(r.sinCambios ? 'No había cambios' : 'Informe actualizado');
    infDetalle(id); infRrhhPintar(false);
  } catch(err){ showToast(err.message); btn.disabled = false; btn.textContent = 'Guardar'; }
}


// ─── Ficha 360: bloque de informes ────────────────────────────────

async function infFichaBloque(legajo){
  const box = document.getElementById('ficha-informes'); if(!box) return;
  try {
    const l = (await api({ action:'informesLegajo', legajo })).filter(i => i['Estado'] !== 'Anulado');
    if(!document.getElementById('ficha-informes')) return;
    const desde = new Date(Date.now() - 365*86400000);
    const l12 = l.filter(i => (infD(i['Fecha hecho'])||0) >= desde);
    const por = {}; l12.forEach(i => { por[i['Motivo']] = (por[i['Motivo']]||0) + 1; });
    const reinc = Object.entries(por).filter(([,n]) => n >= 2).sort((a,b)=>b[1]-a[1]);
    const abiertos = l.filter(i => !['Cerrado'].includes(i['Estado'])).length;
    box.innerHTML = `<div class="ct">Informes de supervisores</div><div class="cs">${l.length} en el registro · ${l12.length} en los últimos 12 meses${abiertos ? ` · ${abiertos} sin cerrar` : ''}</div>
      ${reinc.length ? `<div class="alert aw" style="margin-bottom:10px">Se repite: ${reinc.map(([m,n]) => `${escHtml(m)} (${n})`).join(', ')}</div>` : ''}
      ${l.length ? `<table><thead><tr><th>Hecho</th><th>N°</th><th>Motivo</th><th>Estado</th><th>Medida</th></tr></thead><tbody>
        ${l.slice(0,10).map(i => `<tr style="cursor:pointer" onclick="infAbrirDesdeFicha('${escHtml(i.ID)}')"><td>${infF(i['Fecha hecho'])}</td><td style="white-space:nowrap">${escHtml(i.ID)}</td><td>${escHtml(i['Motivo'])}</td><td>${infPillEstado(i['Estado'])}</td><td>${escHtml(infMedidaTxt(i))}</td></tr>`).join('')}</tbody></table>`
        : '<div style="color:var(--dim);font-size:13px;padding:6px 0">Sin informes cargados.</div>'}`;
  } catch(err){ box.innerHTML = `<div class="ct">Informes de supervisores</div><div style="color:var(--dim);font-size:12.5px">${escHtml(err.message)}</div>`; }
}

async function infAbrirDesdeFicha(id){
  try { await infCargar(!infDatos || !infDatos.informes.some(x => x.ID === id)); infDetalle(id); } catch(err){ showToast(err.message); }
}
