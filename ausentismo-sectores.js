// ═══════════════════════════════════════════════════════════════
// AUSENTISMO POR SECTOR (dentro de la pestaña Ausentismo)
// Usa los datos que la pestaña ya recibe, recortados por el servidor según el rol.
// Índice = días de ausencia ÷ (personas del sector × días del mes), sin contar
// ausencias justificadas ni permisos gremiales: el mismo criterio que la tasa general.
// ═══════════════════════════════════════════════════════════════
const AXS_ALTO = 1.5;        // "Alto" = 1,5 veces el índice general o más
const AXS_MIN_PERS = 10;     // en sectores más chicos no se marca: una sola ausencia mueve mucho el número
const AXS_MESES = 6;         // meses que muestra la evolución
let axs = { q:'', ord:'i', abierto:'' }, axsD = null;

const axsLeg = v => { const s = String(v ?? '').trim(), n = parseInt(s, 10); return isNaN(n) ? s : String(n); };
const axsMes = v => { const m = String(v ?? '').match(/(\d{4})-(\d{2})/); return m ? m[1] + '-' + m[2] : ''; };
const axsPc = x => x === null ? '–' : dashPct(x, 2);
const axsDias = n => `${dashNum(n)} ${n === 1 ? 'día' : 'días'}`;

// filas: ausencias ya filtradas por alcance · personas: nómina del mismo alcance · excluir: motivos que no cuentan
function axsCalcular(filas, personas, excluir, mes, base){
  const sector = {}, S = {};
  personas.forEach(e => {
    const n = String(e['Sector'] || '').trim() || 'Sin sector', z = dashSede(e);
    sector[axsLeg(e['Legajo'])] = [n, z];
    (S[n] = S[n] || { n, pers:{ LP:0, MO:0 }, dias:{}, mot:{}, gente:{} }).pers[z]++;
  });
  const meses = new Set(), total = {}; let fuera = 0;
  filas.forEach(r => {
    const m = axsMes(r['Mes'] || r['mes']), mot = String(r['Motivo'] || r['motivo'] || 'Sin dato').trim(), leg = axsLeg(r['Legajo'] || r['legajo']);
    if(!m || excluir.includes(mot)) return;
    meses.add(m);
    const [a, k] = m.split('-').map(Number), d = ausDiasEnMes(r['Fecha Inicio'] || r['fecha inicio'], r['Fecha Fin'] || r['fecha fin'], a, k);
    if(!leg || !(d > 0)) return;
    total[m] = (total[m] || 0) + d;
    const [n, z] = sector[leg] || [];
    if(!n){ if(m === mes) fuera += d; return; }
    const s = S[n], x = s.dias[m] = s.dias[m] || { LP:0, MO:0 };
    x[z] += d;
    if(m !== mes) return;
    s.mot[mot] = (s.mot[mot] || 0) + d;
    const g = s.gente[leg] = s.gente[leg] || { nombre:String(r['Nombre'] || r['nombre'] || '').trim(), leg, sede:z, dias:0, mot:{} };
    g.dias += d; g.mot[mot] = (g.mot[mot] || 0) + d;
  });
  const orden = [...meses].sort(), i = orden.indexOf(mes);
  const diasMes = m => { const [a, k] = m.split('-').map(Number); return new Date(a, k, 0).getDate(); };
  return { S:Object.values(S), meses:orden.slice(Math.max(0, i - AXS_MESES + 1), i + 1), mes, previo:i > 0 ? orden[i - 1] : null, fuera, diasMes,
    general:m => base ? (total[m] || 0) / (base * diasMes(m)) * 100 : null };
}
const axsPers = (s, z) => z ? s.pers[z] : s.pers.LP + s.pers.MO;
function axsIdx(s, m, z){
  const p = axsPers(s, z), d = s.dias[m] || { LP:0, MO:0 };
  return p ? (z ? d[z] : d.LP + d.MO) / (p * axsD.diasMes(m)) * 100 : null;
}
function axsDif(s){
  if(!axsD.previo) return 'Sin mes anterior';
  const x = +(axsIdx(s, axsD.mes) - axsIdx(s, axsD.previo)).toFixed(2);
  return x ? `${x > 0 ? '▲ +' : '▼ −'}${Math.abs(x).toLocaleString('es-AR', { minimumFractionDigits:2, maximumFractionDigits:2 })} pts.` : 'Sin cambios';
}

// Con un solo sector (la mayoría de los supervisores) no se muestra: la pestaña ya es la de su sector.
function axsMostrar(el, filas, personas, excluir, mes, base){
  if(!el || !mes) return;
  axsD = axsCalcular(filas, personas, excluir, mes, base);
  if(axsD.S.length < 2){ el.innerHTML = ''; return; }
  axsD.sedes = ['LP', 'MO'].filter(z => axsD.S.some(s => s.pers[z]));
  el.innerHTML = `<div class="axs"><div class="sh"><div><h2>Por sector · ${dashMesTxt(mes)}</h2><p>Tocá un sector para ver su evolución, sus motivos y sus personas. La línea vertical marca el índice general (${axsPc(axsD.general(mes))}).</p></div></div>
    <div class="axs-tools"><input type="search" id="axs-q" placeholder="Buscar sector" aria-label="Buscar sector" value="${escHtml(axs.q)}">
      <label for="axs-ord">Ordenar por <select id="axs-ord">${[['i','Mayor índice'],['v','Mayor suba'],['p','Más personas'],['n','Nombre']].map(([v, t]) => `<option value="${v}"${v === axs.ord ? ' selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <div class="axs-lista${axsD.sedes.length < 2 ? ' una' : ''}" id="axs-lista"></div>
    <div class="axs-pie"><p><strong>Cómo se calcula:</strong> días de ausencia ÷ (personas del sector × días del mes). No cuenta ausencias justificadas ni permisos gremiales. Usa el sector y la dotación de la nómina actual, también para los meses anteriores.</p>
      <p><strong>Alto:</strong> desde ${axsPc(axsD.general(mes) * AXS_ALTO)}, que es ${AXS_ALTO.toLocaleString('es-AR')} veces el índice general. No se marca en sectores de menos de ${AXS_MIN_PERS} personas.</p>
      ${axsD.fuera ? `<p><strong>Fuera de los sectores:</strong> ${axsDias(axsD.fuera)} de personas que ya no están en la nómina. Suman en el total general, pero no en un sector.</p>` : ''}</div></div>`;
  el.querySelector('#axs-q').oninput = ev => { axs.q = ev.target.value; axsLista(); };
  el.querySelector('#axs-ord').onchange = ev => { axs.ord = ev.target.value; axsLista(); };
  el.querySelector('#axs-lista').onclick = ev => {
    const b = ev.target.closest('.axs-fila'); if(!b) return;
    const n = b.dataset.s; axs.abierto = axs.abierto === n ? '' : n; axsLista();
    [...document.querySelectorAll('.axs-fila')].find(x => x.dataset.s === n)?.focus();
  };
  axsLista();
}

function axsLista(){
  const D = axsD, m = D.mes, g = D.general(m), q = axs.q.trim().toLowerCase(), o = axs.ord, dos = D.sedes.length > 1;
  const suba = s => D.previo ? axsIdx(s, m) - axsIdx(s, D.previo) : 0, max = Math.max(g, ...D.S.map(s => axsIdx(s, m))) || 1;
  const l = D.S.filter(s => s.n.toLowerCase().includes(q)).sort((a, b) => (o === 'n' ? 0 : o === 'p' ? axsPers(b) - axsPers(a) : o === 'v' ? suba(b) - suba(a) : axsIdx(b, m) - axsIdx(a, m)) || a.n.localeCompare(b.n, 'es'));
  document.getElementById('axs-lista').innerHTML = `<div class="axs-g axs-cab"><span>Sector</span>${dos ? '<span class="n">La Plata</span><span class="n">Moreno</span>' : ''}<span>${dos ? 'Total' : 'Índice'}</span><span class="n">Contra el mes anterior</span><span></span></div>` + (l.map(s => {
    const x = axsIdx(s, m), p = axsPers(s), alto = p >= AXS_MIN_PERS && x > 0 && x >= g * AXS_ALTO, ab = axs.abierto === s.n;
    return `<button class="axs-g axs-fila${alto ? ' alto' : ''}" data-s="${escHtml(s.n)}" aria-expanded="${ab}">
      <span class="axs-nom"><strong>${escHtml(s.n)}</strong><small>${dashNum(p)} ${p === 1 ? 'persona' : 'personas'}${p < AXS_MIN_PERS ? ', grupo chico' : ''}${alto ? ' <em>Alto</em>' : ''}</small></span>
      ${dos ? D.sedes.map(z => `<span class="n"><small class="axs-l">${DASH_SEDES[z].nombre}</small>${axsPc(axsIdx(s, m, z))}</span>`).join('') : ''}
      <span class="axs-tot"><b>${axsPc(x)}</b><span class="axs-pista"><i style="width:${x / max * 100}%"></i><u style="left:${g / max * 100}%"></u></span></span>
      <span class="n"><small class="axs-l">Mes anterior</small>${axsDif(s)}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>${ab ? axsDetalle(s) : ''}`;
  }).join('') || '<p class="axs-nada">No hay sectores con ese nombre.</p>');
}

function axsDetalle(s){
  const D = axsD, ev = D.meses.map(m => axsIdx(s, m)), mx = Math.max(...ev) || 1;
  const mot = Object.entries(s.mot).sort((a, b) => b[1] - a[1]), total = mot.reduce((t, x) => t + x[1], 0);
  const gente = Object.values(s.gente).sort((a, b) => b.dias - a.dias || a.nombre.localeCompare(b.nombre, 'es'));
  return `<div class="axs-det"><div><h3>Índice mes a mes</h3><div class="axs-ev">${ev.map((x, i) => `<div class="${D.meses[i] === D.mes ? 'ya' : ''}">${dashPct(x, 1)}<i style="height:${x / mx * 76}px"></i>${dashMesCorto(D.meses[i])}</div>`).join('')}</div></div>
    <div><h3>Motivos · ${axsDias(total)}</h3>${mot.map(([t, d]) => `<div class="axs-mo"><span>${escHtml(t)}</span><span><i style="width:${d / mot[0][1] * 100}%"></i></span><span class="n">${axsDias(d)}</span></div>`).join('') || '<p>Sin ausencias este mes.</p>'}</div>
    ${gente.length ? `<div class="full"><h3>Personas con más días${gente.length > 5 ? ` · 5 de ${dashNum(gente.length)}` : ''}</h3>${gente.slice(0, 5).map(p => `<div class="axs-pe"><strong>${escHtml(p.nombre)}</strong><span>Leg. ${escHtml(p.leg)}, ${DASH_SEDES[p.sede].nombre}, ${escHtml(Object.entries(p.mot).sort((a, b) => b[1] - a[1])[0][0])}</span><b>${axsDias(p.dias)}</b></div>`).join('')}</div>` : ''}</div>`;
}
