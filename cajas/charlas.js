// Charlas de la banca: globitos de diálogo entre compañeros que esperan para entrar.
// Cada renglón es [quién habla (0, 1 o 2), frase]. {h0} {h1} hora de entrada, {c0} {c1} caja de cada uno.
window.CHARLAS = {
  siempre: [
    [[0, '¿Qué promociones tenemos hoy?'], [1, 'Miremos la cartelera antes de entrar.'], [0, 'Dale, así las contamos bien en la caja.']],
    [[0, 'Hoy voy por el primer puesto en cantidad de tickets.'], [1, '¡Eso lo vamos a ver!'], [0, 'El que pierde ceba los mates.']],
    [[0, '¿En qué caja te toca?'], [1, 'En la {c1}. ¿Y a vos?'], [0, 'En la {c0}.']],
    [[0, '¿A qué hora entrás?'], [1, 'A las {h1}. ¿Vos?'], [0, 'A las {h0}. Ya falta poco.']],
    [[0, 'Estirá bien las muñecas.'], [1, 'Sí, que hoy se escanea mucho.']],
    [[0, '¿Tenés cambio en la caja?'], [1, 'Lo cuento apenas me siento.'], [0, 'Yo hago lo mismo.']],
    [[0, '¿Te acordás el código del pan?'], [1, 'Ese me lo sé de memoria.'], [0, 'Después me lo pasás.']],
    [[0, 'Hoy, sonrisa y buen saludo a cada cliente.'], [1, '¡Siempre!']],
    [[0, 'Mirá cómo está la línea.'], [1, 'Se viene movido. ¡Vamos!']],
    [[0, 'Récord de artículos por minuto: hoy lo bato.'], [1, 'Mi lector ya está calentando.']],
    [[0, '¿Llevás rollo de ticket de repuesto?'], [1, 'Dos, por las dudas.']],
    [[0, '¿Se me ve bien la credencial?'], [1, 'Perfecta. ¿Y la mía?'], [0, 'Impecable.']],
    [[0, '¿Unos mates antes de entrar?'], [1, 'Uno rápido y a la caja.']],
    [[0, '¿Quién ganó ayer en tickets?'], [1, 'No sé, pero hoy gano yo.'], [2, '¡Epa, yo también juego!']],
    [[0, '¿Hacemos equipo?'], [1, 'Obvio.'], [2, '¡Sumenme a mí también!']],
    [[0, 'Uno, dos, tres…'], [1, '¡Vamos, equipo!'], [2, '¡Vamos!']],
    [[0, '¿Quién embolsa más rápido?'], [1, 'Yo, sin discusión.'], [2, 'Eso hay que verlo.']],
    [[0, 'Si se junta fila, avisame.'], [1, 'Dale, nos damos una mano.']],
    [[0, 'Lo pesado abajo, los huevos arriba.'], [1, 'Regla de oro.']],
    [[0, '¿Ya acomodaste la silla?'], [1, 'Es lo primero que hago.']]
  ],
  manana: [[[0, '¡Buen día! ¿Dormiste bien?'], [1, 'De diez. ¿Arrancamos?']], [[0, 'Qué rico un café ahora.'], [1, 'En el descanso te acompaño.']]],
  tarde: [[[0, '¡Buenas tardes! ¿Todo bien?'], [1, 'Todo bien, a pleno.']], [[0, 'Viene el relevo de la tarde.'], [1, 'Que descansen los de la mañana.']]],
  poco: [[[0, '¡Ya nos toca!'], [1, 'Me acomodo la remera y voy.']], [[0, '¿Entramos?'], [1, '¡A la cancha!']]],
  navidad: [[[0, '¿Ya tenés todo para Nochebuena?'], [1, 'Me falta el pan dulce.']], [[0, 'Hoy sale mucho turrón.'], [1, 'Y sidra. ¡Felices fiestas!']]],
  finde: [[[0, '¿Dónde recibís el año?'], [1, 'En casa, con la familia.'], [0, '¡Qué lindo!']], [[0, '¿Qué deseo pedís para el año nuevo?'], [1, 'Que nunca falte cambio.']]],
  solo: [[[0, 'Un estiramiento más y entro.']], [[0, 'Entro a las {h0}. ¡Vamos!']], [[0, 'Hoy voy por el récord de tickets.']]]
};

window.Charlas = function ({ lona, escena, datos }) {
  const capa = document.createElement('div'); capa.id = 'charlas'; capa.setAttribute('aria-hidden', 'true'); lona.appendChild(capa);
  const mesas = []; let clave = '', activa = true, usadas = [];
  const azar = l => l[Math.floor(Math.random() * l.length)];
  function opciones(n, d) {
    if (n === 1) return CHARLAS.solo;
    const f = d.dia.slice(5); let l = [...CHARLAS.siempre, ...(d.t < 720 ? CHARLAS.manana : CHARLAS.tarde)];
    if (f === '12-23' || f === '12-24') l.push(...CHARLAS.navidad); if (/^12-(29|30|31)$/.test(f)) l.push(...CHARLAS.finde);
    return l;
  }
  function elegir(m, d) { // charla nueva entre vecinos de asiento, sin repetir las últimas
    const g = m.gente, n = g.length, pronto = g.some(p => d.per[p] && d.per[p].a - d.t <= 15); let l = opciones(n, d); if (pronto && n > 1) l = [...l, ...CHARLAS.poco];
    const sirve = c => Math.max(...c.map(r => r[0])) < n && !usadas.includes(c); let c = azar(l.filter(sirve)) || azar(l.filter(x => Math.max(...x.map(r => r[0])) < n));
    const q = Math.max(...c.map(r => r[0])) + 1; let i = Math.floor(Math.random() * (n - q + 1)); if (i === m.antes && n > q) i = (i + 1) % (n - q + 1); m.antes = i;
    let quien = g.slice(i, i + q); if (q === 2 && Math.random() < .5) quien.reverse(); if (q === 3) quien = [quien[0], quien[1], quien[2]];
    const p = quien.map(x => d.per[x]), hay = c.every(([, s]) => !/\{c(\d)\}/.test(s) || p.every(x => typeof x.c === 'number'));
    if (!hay) return elegir(m, { ...d, vuelta: (d.vuelta || 0) + 1 });
    usadas.push(c); if (usadas.length > 12) usadas.shift();
    m.lineas = c.map(([k, s]) => ({ id: quien[k], s: s.replace(/\{h(\d)\}/g, (_, j) => d.hm(p[j].a)).replace(/\{c(\d)\}/g, (_, j) => p[j].c) })); m.i = 0;
    escena.mirar(quien);
  }
  const quitar = b => { b.el.classList.add('sale'); setTimeout(() => b.el.remove(), 220); };
  function limpiar(m) { m.globos.forEach(quitar); m.globos = []; }
  function decir(m, l) {
    m.globos.filter(b => b.id === l.id).forEach(quitar); m.globos = m.globos.filter(b => b.id !== l.id); while (m.globos.length > 1) quitar(m.globos.shift());
    m.globos.forEach(b => b.el.classList.add('antes'));
    const el = document.createElement('div'); el.className = 'dice'; const s = document.createElement('span'); s.textContent = l.s; el.append(s, document.createElement('i')); capa.appendChild(el);
    m.globos.push({ el, id: l.id, w: el.offsetWidth, h: el.offsetHeight, cola: el.lastChild }); ubicar();
  }
  function ubicar() {
    const W = lona.clientWidth, H = lona.clientHeight, puestos = []; // el globo más nuevo de cada banca va pegado a la cabeza; los anteriores suben si se pisan
    for (const v of [1, 2]) for (const m of mesas) {
      const b = m.globos[m.globos.length - v]; if (!b) continue; const c = escena.cabeza(b.id), fuera = !c || c[2] < 24 || c[0] < 4 || c[0] > W - 4 || c[1] < 20 || c[1] > H;
      b.el.style.visibility = fuera ? 'hidden' : ''; if (fuera) continue;
      const x = Math.max(4, Math.min(W - b.w - 4, c[0] - b.w / 2)); let y = c[1] - b.h - 9;
      for (const p of puestos.sort((i, j) => j.y - i.y)) if (x < p.x + p.w + 5 && x + b.w + 5 > p.x && y < p.y + p.h + 5 && y + b.h + 5 > p.y) y = p.y - b.h - 6;
      y = Math.max(3, y); b.el.style.transform = `translate(${x}px,${y}px)`; b.cola.style.left = Math.max(12, Math.min(b.w - 12, c[0] - x)) + 'px'; puestos.push({ x, y, w: b.w, h: b.h });
    }
  }
  function tic() {
    if (!activa || document.hidden || !lona.clientWidth) return; const d = datos(), ya = Date.now();
    const g = escena.bancas(), k = JSON.stringify([d.dia, g]);
    if (k !== clave) { clave = k; mesas.forEach(limpiar); mesas.length = 0; escena.mirar(null); g.forEach((gente, i) => mesas.push({ gente, globos: [], lineas: null, i: 0, cuando: ya + 500 + i * 1500 })); }
    for (const m of mesas) {
      if (ya < m.cuando) continue;
      if (m.lineas && m.i >= m.lineas.length) { limpiar(m); escena.mirar(m.lineas.map(l => l.id), true); m.lineas = null; m.cuando = ya + 1100; continue; }
      if (!m.lineas) elegir(m, d);
      const l = m.lineas[m.i++]; decir(m, l); m.cuando = ya + 1700 + l.s.length * 55;
    }
  }
  setInterval(tic, 200);
  return { ubicar, prender(v) { activa = v; if (!v) { mesas.forEach(limpiar); mesas.length = 0; clave = ''; escena.mirar(null); } }, mesas };
};
