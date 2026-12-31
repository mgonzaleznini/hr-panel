// Abre el tablero sólo si el servidor reconoce la sesión del panel. Hasta entonces no hay ningún dato en la página.
(async () => {
  const P = document.querySelector('#puerta'), decir = (t, ...mas) => { const c = document.createElement('div'); c.id = 'cargando'; const p = document.createElement('p'); p.textContent = t; c.append(p, ...mas); P.replaceChildren(c); };
  const alPanel = () => { const a = document.createElement('a'); a.href = '../'; a.textContent = 'Ir al panel HRnini'; return a; };
  const cargar = u => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => mal(new Error('No se pudo cargar una parte del tablero. Volvé a abrir la página.')); document.body.append(s); });
  function primeraVez() { // los datos iniciales tienen legajos y licencias: no están en la página, los carga el administrador desde su computadora
    const l = document.createElement('label'), f = document.createElement('input'), e = document.createElement('p'); f.type = 'file'; f.accept = '.json'; e.setAttribute('role', 'status'); l.append('Archivo con los datos iniciales ', f);
    f.onchange = async () => {
      if (!f.files[0]) return; e.textContent = 'Cargando… puede tardar un minuto.'; f.disabled = true;
      try { const r = await Datos.pedir('cajasImportar', { planilla: JSON.parse(await f.files[0].text()) }); e.textContent = `Listo: ${r.personas} personas y ${r.semanas} semanas. Abriendo…`; location.reload(); } catch (x) { e.textContent = x instanceof SyntaxError ? 'Ese archivo no es el de los datos iniciales.' : x.message; f.disabled = false; f.value = ''; }
    };
    decir('Falta un solo paso: cargar los datos iniciales del tablero.', l, e);
  }
  try {
    const r = await Datos.pedir('cajasAbrir'); if (r.falta) return primeraVez();
    window.PLANILLA = r.planilla; window.SESION = { nombre: r.nombre, admin: r.admin };
    for (const u of ['lib/three.min.js', 'semanas.js', 'caja.js', 'escena.js', 'charlas.js', 'archivos.js', 'excel.js', 'horarios.js', 'vendo-calculo.js', 'vendo-lector.js', 'vendo-ejemplo.js', 'vendo.js', 'app.js']) await cargar(u);
    Datos.seguir(r.n);
    const L = document.querySelector('#riel-l'), item = (t, d, f) => { const b = document.createElement('button'); b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`; const s = document.createElement('span'); s.textContent = t; b.append(s); b.onclick = () => f(b, s); L.append(b); };
    item('Excel', 'M12 4v11M7 11l5 5 5-5M5 20h14', async (b, s) => { b.disabled = true; s.textContent = 'Armando…'; let m = ''; try { m = await ExcelCompleto(); } catch (e) { console.warn(e); m = 'No se pudo armar el Excel. Probá de nuevo.'; } b.disabled = false; s.textContent = 'Excel'; if (m) App.avisar(m); });
    item('Panel HR', 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4', () => { location.href = '../'; });
    const p = document.createElement('p'); p.id = 'riel-u'; p.textContent = r.nombre; L.after(p);
  } catch (e) { decir(e.code || !(e instanceof TypeError) ? e.message : 'No hay conexión con el servidor. Probá de nuevo en un rato.', alPanel()); }
})();
