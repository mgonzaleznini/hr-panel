// Único lugar del tablero que habla con el servidor. Usa la sesión del panel HRnini y el mismo Apps Script (apps-script/Cajas.gs).
// Si un día los datos se mudan a otro servidor, se cambia sólo este archivo: pedir() y las acciones cajas…
(() => {
  const URL_DATOS = 'https://script.google.com/macros/s/AKfycbxmQBrIe-bBFRidksFzWTx2JYf-LrVv7pGKnZdNmoFyOc3PqagjwNq6vavd6sKeQF4vGg/exec', CADA = 30000;
  const token = () => { try { const s = JSON.parse(localStorage.getItem('hrnini_sesion') || 'null'); return s && Date.now() - s.t < 6 * 36e5 ? s.token : null; } catch { return null; } };
  function vencida(si) { // no se sale de la página, para no perder lo que falta guardar: al entrar de nuevo al panel, sigue solo
    let a = document.querySelector('#vencida'); if (!si) return a?.remove(); if (a) return; a = document.createElement('p'); a.id = 'vencida'; a.setAttribute('role', 'alert'); a.append('Tu sesión venció y los cambios no se están guardando. '); const l = document.createElement('a'); l.href = '../'; l.target = '_blank'; l.textContent = 'Entrá de nuevo al panel'; a.append(l, ' y volvé a esta pestaña, sin cerrarla.'); document.body.append(a);
  }
  async function pedir(action, datos) {
    const t = token(); if (!t) { if (window.SESION) vencida(true); throw Object.assign(new Error('Entrá primero al panel HRnini con tu usuario.'), { code: 'AUTH' }); }
    const r = await fetch(URL_DATOS, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...datos, action, token: t }) }), o = await r.json();
    if (o.error) { if (o.code === 'AUTH' && window.SESION) vencida(true); throw Object.assign(new Error(o.error), { code: o.code || 'DATO' }); } vencida(false); return o;
  }

  const subs = new Map(), ultimo = new Map(), escribe = new Map(), clon = o => JSON.parse(JSON.stringify(o)), foto = d => ({ exists: true, metadata: { fromCache: false }, data: () => clon(d) });
  let n = 0, cola = new Set(), tCola = null;
  function traer(p, espera = 40) { cola.add(p); if (!tCola) tCola = setTimeout(leer, espera); } // junta lo que se pide en el mismo momento en un solo viaje
  async function leer() {
    tCola = null; const l = [...cola].filter(p => subs.get(p)?.size).slice(0, 50); for (const p of l) cola.delete(p); if (!l.length) return cola.clear(); if (cola.size) tCola = setTimeout(leer, 0);
    const antes = new Map(l.map(p => [p, escribe.get(p) || 0]));
    try {
      const { docs } = await pedir('cajasLeer', { rutas: l });
      for (const p of l) { if ((escribe.get(p) || 0) !== antes.get(p) || antes.get(p) % 2) { traer(p, 500); continue; } /* se guardó algo mientras tanto: esta respuesta puede ser vieja */ ultimo.set(p, docs[p]); for (const s of subs.get(p) || []) s.f(foto(docs[p])); }
    } catch (x) { console.warn(x.message); if (x.code && x.code !== 'AUTH') { for (const p of l) for (const s of subs.get(p) || []) s.mal?.(x); } else for (const p of l) traer(p, 8000); }
  }
  async function mandar(ruta, data) { escribe.set(ruta, (escribe.get(ruta) || 0) + 1); try { await pedir('cajasGuardar', { ruta, data }); } finally { escribe.set(ruta, escribe.get(ruta) + 1); } }
  const doc = p => ({
    onSnapshot(f, mal) { const s = { f, mal }; if (!subs.has(p)) subs.set(p, new Set()); subs.get(p).add(s); traer(p); return () => subs.get(p).delete(s); }, update: d => mandar(p, d),
    async set(d) { // del día y de las ventas se manda sólo lo que cambió, para no pisar lo que cargue otra persona al mismo tiempo
      const q = p.startsWith('dias/') ? 'c' : /^(vendo|demanda)\/\d/.test(p) ? 'd' : ''; if (!q) return mandar(p, d);
      const a = ultimo.get(p)?.[q] || {}, c = {}; for (const k in d[q]) if (a[k] !== d[q][k]) c[k] = d[q][k]; for (const k in a) if (!(k in d[q])) c[k] = null; await mandar(p, { [q]: c }); ultimo.set(p, clon(d));
    }
  });
  async function mirar() { if (!document.hidden) try { const r = await pedir('cajasCambios', { desde: n }); n = r.n; for (const p of r.rutas[0] === '*' ? subs.keys() : r.rutas) if (subs.get(p)?.size) traer(p); } catch { /* sin red o sin sesión: se prueba de nuevo */ } }
  const bajar = async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  window.Datos = {
    pedir, seguir(desde) { n = desde; setInterval(mirar, CADA); let u = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - u > 5000) { u = Date.now(); mirar(); } }); }
  };
  window.claude = { use: async q => q === 'db' ? { doc } : q === 'downloads' ? { save: bajar } : null }; // el tablero nació en claude.ai y pide sus datos con esta forma
})();
// Hay equipos sin gráficos 3D. Ahí la línea no se dibuja, pero lo demás tiene que andar.
window.sin3D = crear => {
  try { return crear(); } catch (e) {
    console.warn(e); const p = document.createElement('p'); p.textContent = 'Este equipo no puede mostrar la línea en 3D. Los horarios y la lista de personas funcionan igual. Para ver la línea, abrí el tablero en otra PC.';
    p.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;margin:0;padding:24px;text-align:center;background:var(--sup);z-index:3'; document.querySelector('#lona').append(p); const nada = () => null, vacio = () => []; return new Proxy({}, { get: (_, k) => k === 'bancas' ? vacio : nada });
  }
};
