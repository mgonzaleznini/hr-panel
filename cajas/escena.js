// Línea de cajas 3D, sobre la escena de Salida de camiones. Recibe cajas ya resueltas y avisa qué hay bajo el puntero.
window.Escena = function (canvas) {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const FUENTE = 'Poppins,"Segoe UI",sans-serif';
  const W = 6.1, D = 17.6, MAX = 60, ANCHO = 5.3;
  const TINTA = '#1f2937', AZUL = '#002e9d', ROJO = '#e81911';
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, movil = matchMedia('(pointer: coarse)').matches;
  T.ColorManagement.enabled = true; T.ColorManagement.legacyMode = false;
  const P = Piezas(T);

  const R = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!window.PRUEBA });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, movil ? 1.6 : 2)); R.outputEncoding = T.sRGBEncoding;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  const E = new T.Scene(), CIELO = '#e9eef8'; E.background = new T.Color(CIELO); E.fog = new T.Fog(CIELO, 1200, 2400);
  const cam = new T.PerspectiveCamera(24, 1, 3, 2400);
  { // reflejos suaves de cielo para la chapa y los vidrios
    const c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 32);
    [[0, '#cfe0ff'], [.44, '#ffffff'], [.5, '#e8eefb'], [.54, '#a9b4c8'], [1, '#8d98ad']].forEach(p => g.addColorStop(...p)); x.fillStyle = g; x.fillRect(0, 0, 64, 32); x.fillStyle = '#fff'; x.fillRect(8, 4, 14, 7);
    const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.encoding = T.sRGBEncoding; const pm = new T.PMREMGenerator(R); E.environment = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
  }
  E.add(new T.HemisphereLight('#ffffff', '#b9c4da', .12));
  const sol = new T.DirectionalLight('#fff4e4', .98); sol.castShadow = true; sol.shadow.mapSize.setScalar(movil ? 2048 : 4096); sol.shadow.bias = -.0004; sol.shadow.normalBias = .06; sol.shadow.radius = 3;
  E.add(sol, sol.target);

  const std = (color, rough = .6, metal = 0, env = .75) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: env });
  const inst = (g, m, n, sombra = true) => { const o = new T.InstancedMesh(g, m, n); o.count = 0; o.castShadow = sombra; o.receiveShadow = true; o.frustumCulled = false; E.add(o); return o; };
  const conColor = m => { m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3).fill(1), 3); return m; };
  const C = P.checkout, abierta = u => u.gente[0];
  const TONO = { abierta: '#0634a6', sale: '#e81911', cerrada: '#a9b3c5' };
  const caj = [1.75, .75]; // dónde se sienta el cajero
  const piezas = [
    { m: inst(C.mueble, std('#f7f9fd', .5), MAX) }, { m: conColor(inst(C.zocalo, std('#ffffff', .45), MAX)), tono: 1 }, { m: inst(C.oscuro, std('#232936', .6), MAX) },
    { m: inst(C.metal, std('#cfd6e3', .35, .5, 1.1), MAX) }, { m: conColor(inst(C.marco, std('#ffffff', .4), MAX)), tono: 1 },
    { m: inst(P.compra.a, std('#e23b2f', .6), MAX), si: abierta }, { m: inst(P.compra.b, std('#f0b429', .6), MAX), si: abierta },
    { m: inst(P.carro.metal, std('#aeb8c9', .35, .5, 1.1), MAX), si: abierta }, { m: inst(P.carro.rojo, std('#e81911', .5), MAX), si: abierta }
  ];

  const plano = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const bahia = c => { const m = new T.Mesh(new T.PlaneGeometry(W - .3, 10).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: c })); m.visible = false; E.add(m); return m; };
  const marca = bahia('#7f9be0'), elegido = bahia('#b9c9ef');
  const TILT = .52, tablero = inst(P.extr(P.rect(ANCHO + .22, 3.34, .22), .12, .04, 2).translate(0, 1.57, -.08), std('#ffffff', .7, 0, .5), MAX); // tarjeta del equipo
  const cordon = std('#ffffff', .8);
  const prod = conColor(inst(new T.BoxGeometry(.86, 1, .7).translate(0, .5, 0), std('#ffffff', .65), 2200, false));
  let predio = new T.Group(); E.add(predio);

  // logo: costados del furgón, patente y depósito
  const texLogo = new T.Texture(), imgLogo = new Image(); texLogo.encoding = T.sRGBEncoding; texLogo.anisotropy = R.capabilities.getMaxAnisotropy();
  imgLogo.onload = () => { texLogo.image = imgLogo; texLogo.needsUpdate = true; pintaCartel(cartel.image.getContext('2d'), 1024, 128); cartel.needsUpdate = true; sucio = true; }; imgLogo.src = 'nini-logo.png';

  // --- texturas dibujadas
  function lienzo(w, h, f) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = R.capabilities.getMaxAnisotropy(); return t;
  }
  const redondo = (x, a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  function texto(x, s, a, b, max, tam, peso = 700) {
    x.font = `${peso} ${tam}px ${FUENTE}`; let w = x.measureText(s).width, k = Math.min(1, max / w);
    if (k < .74) { x.font = `${peso} ${Math.max(16, tam * k / .74)}px ${FUENTE}`; k = Math.min(1, max / x.measureText(s).width); }
    x.save(); x.translate(a, b); x.scale(k, 1); x.fillText(s, 0, 0); x.restore();
  }
  function texPlaca(p, j, lejos) {
    return lienzo(lejos ? 352 : 640, lejos ? 84 : 153, (x, w, h) => {
      const g = lejos ? 3 : 5, rad = lejos ? 10 : 18, banda = lejos ? 16 : 54;
      x.fillStyle = p.sel ? AZUL : '#fff'; redondo(x, g / 2, g / 2, w - g, h - g, rad); x.fill();
      x.save(); x.clip(); x.fillStyle = p.col ? '#d8b580' : j ? '#b9c9ef' : AZUL; x.fillRect(0, 0, banda, h); x.restore();
      x.lineWidth = g * .7; x.strokeStyle = '#8fa3d3'; redondo(x, g / 2, g / 2, w - g, h - g, rad); x.stroke();
      x.textAlign = 'left'; x.fillStyle = p.sel ? '#fff' : TINTA; x.textBaseline = 'middle';
      if (lejos) return texto(x, p.n, banda + 9, h * .54, w - banda - 18, 56, 600);
      texto(x, p.n, banda + 18, 58, w - banda - 36, 62, 600); x.fillStyle = p.sel ? '#fff' : '#4b5563'; texto(x, p.t, banda + 18, 117, w - banda - 36, 36, 500);
      x.translate(28, h / 2); x.rotate(-Math.PI / 2); x.textAlign = 'center'; x.fillStyle = p.col || j ? TINTA : '#fff'; x.font = `600 25px ${FUENTE}`; x.fillText(j ? 'Relevo' : 'Cajero', 0, 0);
    });
  }
  function texTecho(u) { // encabezado de la tarjeta: caja y hora de salida
    return lienzo(640, 164, (x, w, h) => {
      const c = u.estado === 'cerrada' ? '#7b879b' : u.estado === 'sale' ? ROJO : AZUL;
      x.fillStyle = c; redondo(x, 0, 0, w, h + 40, 30); x.fill(); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `500 58px ${FUENTE}`; x.fillText('Caja', 24, 96);
      const a = 24 + x.measureText('Caja').width + 16; x.font = `700 116px ${FUENTE}`; x.fillText(u.id, a, 90);
      if (u.h) { redondo(x, w - 262, 30, 240, 106, 53); x.fill(); x.fillStyle = c; x.textAlign = 'center'; x.font = `700 78px ${FUENTE}`; x.fillText(u.h, w - 142, 88); }
      else { x.textAlign = 'right'; x.font = `600 54px ${FUENTE}`; x.fillText('Cerrada', w - 24, 92); }
    });
  }
  const texNumero = (id, c) => lienzo(256, 160, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 138px ${FUENTE}`; x.fillText(id, w / 2, h * .56); });

  // --- unidades
  const U = new Map(); let orden = [], rotulos = [], limites = { w: 60, d: 60 }, sucio = true, sombras = true;
  const gPlaca = new T.PlaneGeometry(ANCHO, .96), gTecho = new T.PlaneGeometry(ANCHO, 1.36), gNum = new T.PlaneGeometry(2.4, 1.5);
  const gCuerpo = new T.BoxGeometry(4.6, 3.4, 8.2).translate(0, 1.7, 0), gSuelo = new T.BoxGeometry(W - .1, .1, D - .4), gTarj = new T.PlaneGeometry(ANCHO, 3.3);
  const matPl = () => new T.MeshBasicMaterial({ transparent: true, alphaTest: .05, toneMapped: false, fog: false });
  const ZC = -4.4, ZT = 4.75; // camión y pie de la tarjeta, respecto del centro de la celda
  const enTarjeta = (m, x, z, s, extra = 0) => m.position.set(x, .22 + s * Math.sin(TILT) + extra, z + ZT - s * Math.cos(TILT));
  function crear(id) {
    const o = { id, pos: V(0, 0, 0), meta: V(0, 0, 0), alto: 0, altoMeta: 0, placas: [], claves: ['', ''], claveTecho: '', nuevo: true };
    o.techo = new T.Mesh(gTecho, matPl()); o.techo.rotation.x = TILT - Math.PI / 2; E.add(o.techo);
    o.num = new T.Mesh(gNum, new T.MeshBasicMaterial({ toneMapped: false })); E.add(o.num);
    o.cuerpo = new T.Mesh(gCuerpo); o.suelo = new T.Mesh(gSuelo); o.pers = new T.Mesh(gHitC); o.pers.userData = { u: id, j: 0, cara: 1 }; o.tarj = new T.Mesh(gTarj); o.tarj.rotation.x = TILT - Math.PI / 2;
    o.cuerpo.userData = o.suelo.userData = o.tarj.userData = { u: id };
    for (let j = 0; j < 2; j++) { const m = new T.Mesh(gPlaca, matPl()); m.userData = { u: id, j }; m.giro = 0; E.add(m); o.placas.push(m); }
    return o;
  }
  const color = new T.Color(), M = new T.Matrix4();
  function poner(m, tex) { m.material.map?.dispose(); m.material.map = tex; m.material.needsUpdate = true; }

  let cerca = false;
  function detalle() { const c = ANCHO * canvas.clientHeight / (2 * Math.tan(cam.fov * Math.PI / 360) * act.d) > 120; if (c === cerca) return; cerca = c; for (const o of U.values()) o.placas.forEach(m => { if (m.tex) m.material.map = m.tex[+c]; }); }
  function unidades(lista, grupos) {
    const vivos = new Set(lista.map(u => u.id));
    for (const [id, o] of U) if (!vivos.has(id)) { E.remove(o.techo, o.num, ...o.placas); [o.techo, o.num, ...o.placas].forEach(m => { m.material.map?.dispose(); m.tex?.forEach(t => t.dispose()); m.material.dispose(); }); U.delete(id); }
    orden = lista.slice(0, MAX);
    orden.forEach((u, i) => {
      let o = U.get(u.id); if (!o) U.set(u.id, o = crear(u.id));
      o.u = u;
      const kt = [u.id, u.h, u.estado].join('|'); if (kt !== o.claveTecho) { o.claveTecho = kt; poner(o.techo, texTecho(u)); poner(o.num, texNumero(u.id, TONO[u.estado])); }
      o.placas.forEach((m, j) => {
        const p = u.gente[j], k = p ? [p.n, p.sel, p.t, p.col].join('|') : '-';
        if (k !== o.claves[j]) { if (o.claves[j] && !quieto && k.split('|')[0] !== o.claves[j].split('|')[0]) m.giro = Math.PI; o.claves[j] = k; m.tex?.forEach(t => t.dispose()); m.tex = p ? [texPlaca(p, j, true), texPlaca(p, j)] : null; m.material.map = m.tex ? m.tex[+cerca] : null; m.material.needsUpdate = true; }
        m.visible = !!p; m.userData.lleno = !!p;
      });
      for (const p of piezas) if (p.tono) p.m.setColorAt(i, color.set(TONO[u.estado]));
    });
    tablero.count = orden.length; for (const p of piezas) { p.m.count = orden.length; if (p.tono) p.m.instanceColor.needsUpdate = true; }
    ubicar(grupos);
    sucio = sombras = true;
  }
  let gruposAct = null, colsAct = 0;
  let oyenteMapa = null; function avisarMapa() { oyenteMapa?.(); }
  function mapa() { // lo que necesita el minimapa: camiones y porción de suelo a la vista
    const b = canvas.getBoundingClientRect(), v = [[.02, .1], [.98, .1], [.98, .98], [.02, .98]].map(([x, y]) => punto(b.left + b.width * x, b.top + b.height * y));
    return { w: limites.w, d: limites.d, cajas: orden.map(u => { const o = U.get(u.id); return { id: u.id, e: u.estado, x: o.meta.x, z: o.meta.z }; }), vista: v.every(Boolean) ? v.map(p => [p.x, p.z]) : null };
  }
  const irA = (x, z) => { met.x = x; met.z = z; tope(); sucio = true; };
  function ubicar(grupos) {
    gruposAct = grupos; const asp = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    // Los grupos chicos comparten renglón; se prueba con cuántas columnas entra todo más grande.
    const DF = grupos.linea ? D : D + 6; const acomodar = cols => {
      const l = []; let z = 0, x = 0, alto = 0;
      for (const g of grupos) {
        const an = g.t ? Math.max(3, Math.min(cols, g.ids.length)) : cols, filas = Math.ceil(g.ids.length / cols);
        if (x && (x + an > cols || filas > 1)) { z += alto; x = 0; alto = 0; }
        l.push({ g, x, z }); alto = Math.max(alto, filas * DF + (g.t ? 8.6 : 0)); x += an;
        if (filas > 1) { z += alto; x = 0; alto = 0; }
      }
      return { l, alto: z + alto };
    };
    let cols = 3, mejor = Infinity;
    if (grupos.linea) cols = grupos[0].ids.length;
    else for (let c = 3; c <= 22; c++) { const t = Math.max((c * W + 12) / asp, (acomodar(c).alto + 6) * .8); if (t < mejor - .01) { mejor = t; cols = c; } }
    colsAct = cols;
    rotulos.forEach(r => { E.remove(r); r.material.map.dispose(); r.material.dispose(); }); rotulos = [];
    const { l, alto: z } = acomodar(cols), celdas = [];
    for (const { g, x: x0, z: z0 } of l) {
      if (g.t) {
        const r = new T.Mesh(new T.PlaneGeometry(18, 3.3).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, map: lienzo(1024, 187, (x, w, h) => { x.fillStyle = AZUL; x.textBaseline = 'middle'; x.font = `700 104px ${FUENTE}`; x.fillText(g.t, 4, 100); const q = x.measureText(g.t).width; x.fillStyle = '#4b5563'; x.font = `500 66px ${FUENTE}`; x.fillText(g.ids.length === 1 ? '1 caja' : g.ids.length + ' cajas', q + 34, 106); }) }));
        r.position.set((x0 - cols / 2) * W + 8.7, .04, z0 - D / 2 + 2.4); E.add(r); rotulos.push(r);
      }
      g.ids.forEach((id, i) => celdas.push([id, (x0 + i % cols - (cols - 1) / 2) * W, z0 + Math.floor(i / cols) * DF + (g.t ? 8.6 : 0)]));
    }
    const dz = -z / 2 + DF / 2;     const filas = new Set(), an = cols * W;
    for (const [id, x, zz] of celdas) {
      const o = U.get(id); filas.add(+(zz + dz).toFixed(2)); if (!o) continue; o.meta.set(x, 0, zz + dz); if (o.nuevo || quieto) { o.pos.copy(o.meta); o.nuevo = false; }
    }
    rotulos.forEach(r => r.position.z += dz);
    limites = { w: an, d: z, filas: [...filas].sort((a, b) => a - b) };
    armarPredio(an, z, limites.filas);
    const m = Math.max(an, z) / 2 + 16, s = sol.shadow.camera;
    s.left = s.bottom = -m; s.right = s.top = m; s.near = 1; s.far = m * 5; s.updateProjectionMatrix(); sol.position.set(-m * .5, m * 1.6, m * .75);
    sucio = sombras = true; avisarMapa();
  }

  let clavePredio = '';
  function armarPredio(an, z) { // piso, góndolas al fondo y pared con el logo
    const kp = [an, z].join(); if (kp === clavePredio) return; clavePredio = kp;
    predio.traverse(o => { o.geometry?.dispose(); if (o.material?.map && o.material.map !== texLogo) o.material.map.dispose(); }); E.remove(predio); predio = new T.Group(); E.add(predio);
    const pon = (g, m, x = 0, y = 0, zz = 0, s = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, zz); o.castShadow = s; o.receiveShadow = true; predio.add(o); return o; };
    const blanco = std('#f7f9fd', .7), azul = std('#0634a6', .5), Z = -z / 2, piso = lienzo(256, 256, (x, w) => { x.fillStyle = '#d5dcea'; x.fillRect(0, 0, w, w); x.fillStyle = '#dde3ef'; x.fillRect(3, 3, w - 6, w - 6); });
    piso.wrapS = piso.wrapT = T.RepeatWrapping; const L = Math.max(an + 400, 700); piso.repeat.set(L / 6.1, L / 6.1);
    pon(new T.PlaneGeometry(L, L).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: piso, color: '#b9c3d6', roughness: .7, envMapIntensity: .55 }), W / 2, 0, 0, false);
    pon(P.recta(an + 6, .04, .5, 0, .03, 0), azul, 0, 0, z / 2 + 1.2, false);
    const logo = new T.MeshBasicMaterial({ map: texLogo, transparent: true, fog: false, toneMapped: false });
    // góndolas
    const zg = Z - 7.5, n = Math.max(1, Math.round((an + 4) / 12.2)), col = ['#e23b2f', '#f0b429', '#0f6fd1', '#f7f7f7', '#3aa357', '#f28c28', '#7a4fc4'], e = new T.Vector3(), q = new T.Quaternion(); let sem = 11, k = 0; const az = () => (sem = sem * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 12.2; pon(P.unir([P.recta(9.6, 6.4, .2, 0, 3.2, -.9), ...[0, 1, 2, 3].map(j => P.recta(9.6, .14, 1.7, 0, .35 + j * 1.55, 0)), ...[-4.8, 4.8].map(a => P.recta(.14, 6.4, 1.8, a, 3.2, 0))]), blanco, x, 0, zg); pon(P.caja(9.8, 2, 1.9, 0, 7.3, 0, .1), blanco, x, 0, zg); pon(P.recta(9.86, .3, 1.96, 0, 6.3, 0), azul, x, 0, zg); pon(new T.PlaneGeometry(3.5, 1.82), logo, x, 7.36, zg + .98, false).receiveShadow = false;
      for (let j = 0; j < 4; j++) { let t = col[Math.floor(az() * 7)]; for (let c = 0; c < 10; c++) if (k < 2200) { if (az() < .35) t = col[Math.floor(az() * 7)]; M.compose(e.set(x - 4.23 + c * .94, .42 + j * 1.55, zg + .35), q, new T.Vector3(.95, .75 + az() * .4, 1)); prod.setMatrixAt(k, M); prod.setColorAt(k++, color.set(t)); } }
    }
    prod.count = k; prod.instanceMatrix.needsUpdate = prod.instanceColor.needsUpdate = true;
    pon(P.recta(L, 17, .6, 0, 8.5, 0), blanco, 0, 0, zg - 7); pon(P.recta(L, 1, .8, 0, 8.6, 0), azul, 0, 0, zg - 6.9);
    const m = Math.max(1, Math.floor(an / 48)); for (let i = 0; i < m; i++) pon(new T.PlaneGeometry(11, 5.7), new T.MeshBasicMaterial({ map: texLogo, transparent: true, fog: false }), (i - (m - 1) / 2) * 48, 12.6, zg - 6.6, false).receiveShadow = false;
  }

  // --- personas: cinco piezas instanciadas (cuerpo, brazo, antebrazo, muslo, pierna) que se mueven por sus articulaciones
  const NP = 130, matP = new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, envMapIntensity: .6 }), hueso = {};
  for (const k in P.persona) { hueso[k] = new T.InstancedMesh(P.persona[k], k === 'pelo' ? matP.clone() : matP, /cuerpo|pelo/.test(k) ? NP : NP * 2); hueso[k].castShadow = true; hueso[k].frustumCulled = false; hueso[k].count = 0; E.add(hueso[k]); }
  hueso.pelo.instanceColor = new T.InstancedBufferAttribute(new Float32Array(NP * 3).fill(1), 3);
  const PELO = ['#2b1d16', '#4a3222', '#1b1b1f', '#7a5230', '#3a2a22', '#8a8580'], huella = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const mR = new T.Matrix4(), mA = new T.Matrix4(), mB = new T.Matrix4(), eu = new T.Euler(), qe = new T.Quaternion(), ve = new T.Vector3(), uno = new T.Vector3(1, 1, 1);
  const art = (m, x, y, z, a, b = 0, c = 0) => m.multiply(mB.compose(ve.set(x, y, z), qe.setFromEuler(eu.set(a, b, c)), uno));
  // Poses: h altura de cadera, m muslos, r rodillas, b brazos al frente, l brazos hacia afuera, c codos, i inclinación, g giro lateral
  const POSE = {
    caja: t => ({ h: 1.46, m: [1.4, 1.4], r: [1.25, 1.25], b: [.95 + .28 * Math.sin(t * 1.7), .95 - .28 * Math.sin(t * 1.7)], l: [.1, .1], c: [.55, .55], i: .06, g: 0 }),
    sentado: t => ({ h: 1.32, m: [1.5, 1.5], r: [1.45, 1.45], b: [.72, .72], l: [.06, .06], c: [.45, .45], i: .14 + .03 * Math.sin(t), g: 0 }),
    ansioso: t => ({ h: 1.32, m: [1.5 + .08 * Math.max(0, Math.sin(t * 7)), 1.5], r: [1.45, 1.45], b: [.95, .95], l: [-.22, -.22], c: [.75, .75], i: .34, g: 0 }),
    ropaSentado: t => ({ h: 1.32, m: [1.5, 1.4], r: [1.45, 1.2], b: [.45 + .1 * Math.sin(t * 3), .45 - .1 * Math.sin(t * 3)], l: [-.12, -.12], c: [1.75, 1.75], i: .02, g: 0 }),
    ropa: t => ({ h: 1.62, m: [0, 0], r: [0, 0], b: [.3 + .16 * Math.sin(t * 2.6), .3 + .16 * Math.sin(t * 2.6)], l: [-.14, -.14], c: [1.5 + .3 * Math.sin(t * 2.6), 1.5 + .3 * Math.sin(t * 2.6)], i: .1, g: 0 }),
    brazos: t => ({ h: 1.62, m: [0, 0], r: [0, 0], a: .16, b: [3, 3], l: [-.05, -.05], c: [.25, .25], i: 0, g: .34 * Math.sin(t * 1.1) }),
    pierna: t => ({ h: 1.62, m: [-.12, 0], r: [2.35, .04], b: [-.75, 0], l: [.05, 1.25 + .08 * Math.sin(t * 2)], c: [.1, .1], i: .05, g: .05 * Math.sin(t * 1.5) }),
    trote: t => { const s = Math.sin(t * 7.5); return { h: 1.6 + .09 * Math.abs(Math.cos(t * 7.5)), m: [Math.max(0, s) * 1.15, Math.max(0, -s) * 1.15], r: [Math.max(0, s) * 1.6 + .1, Math.max(0, -s) * 1.6 + .1], b: [-s * .75 + .1, s * .75 + .1], l: [.1, .1], c: [1.45, 1.45], i: .08, g: 0 }; }
  };
  const RONDA = ['sentado', 'brazos', 'ansioso', 'ropaSentado', 'trote', 'sentado', 'pierna', 'ansioso', 'ropa', 'sentado'], DE_PIE = /^(brazos|trote|pierna|ropa)$/;
  let nP = 0; const cuadro = {};
  function persona(x, y, z, giro, p, id) {
    const i = nP++; if (i >= NP) return;
    mR.compose(ve.set(x, y + p.h, z), qe.setFromEuler(eu.set(0, giro, 0)), uno);
    mA.copy(mR); art(mA, 0, 0, 0, p.i, 0, p.g); hueso.cuerpo.setMatrixAt(i, mA); hueso.pelo.setMatrixAt(i, mA); hueso.pelo.setColorAt(i, color.set(PELO[huella(id) % PELO.length])); const tronco = mA.clone();
    for (const s of [0, 1]) {
      const d = s ? 1 : -1, k = i * 2 + s;
      mA.copy(tronco); art(mA, d * .44, 1.02, 0, -p.b[s], 0, d * p.l[s]); hueso.brazo.setMatrixAt(k, mA); art(mA, 0, -.55, 0, -p.c[s]); hueso.antebrazo.setMatrixAt(k, mA);
      mA.copy(mR); art(mA, d * .2, 0, 0, -p.m[s], 0, d * (p.a || .03)); hueso.muslo.setMatrixAt(k, mA); art(mA, 0, -.8, 0, p.r[s]); hueso.pierna.setMatrixAt(k, mA);
    }
  }
  // --- banca de relevo: tipo fútbol, delante de la línea
  const LUG = 8, PASO = 2.15, MOD = LUG * PASO + 2.2, gBanca = new T.Group(); E.add(gBanca); let espera = [], sitios = [], etiquetas = [], modulos = 0, hayMov = false;
  const zBanca = () => limites.d / 2 + 6.4, xBanca = k => -limites.w / 2 + MOD / 2 + 2 + k * (MOD + 1);
  const cartel = lienzo(1024, 128, pintaCartel); function pintaCartel(x, w, h) { x.fillStyle = AZUL; x.fillRect(0, 0, w, h); x.fillStyle = ROJO; x.fillRect(0, h - 12, w, 12); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 74px ${FUENTE}`; x.fillText('Banca de relevo', w / 2 + 110, 60); x.fillStyle = '#fff'; redondo(x, 14, 10, 200, 98, 14); x.fill(); if (imgLogo.width) { x.imageSmoothingQuality = 'high'; x.drawImage(imgLogo, 32, 16, 164, 86); } }
  function armarBanca() {
    modulos = Math.max(1, Math.ceil(espera.length / LUG)); gBanca.children.slice().forEach(o => { gBanca.remove(o); o.geometry.dispose(); });
    const pon = (g, m, x, y, z, s = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = s; o.receiveShadow = true; gBanca.add(o); };
    const an = MOD - .6; armarBanca.m ||= { pasto: std('#4f9a52', .95, 0, .5), blanco: std('#ffffff', .6), azul: std('#0634a6', .4), acr: new T.MeshStandardMaterial({ color: '#a9c6ff', transparent: true, opacity: .38, roughness: .1, depthWrite: false }), txt: new T.MeshBasicMaterial({ map: cartel, toneMapped: false }), rojo: std('#e81911', .5) }; const m = armarBanca.m;
    for (let k = 0; k < modulos; k++) {
      const x = xBanca(k), z = zBanca();
      pon(P.recta(MOD, .06, 7.6, 0, .03, 1.6), m.pasto, x, 0, z, false); pon(P.unir([P.recta(MOD - .5, .02, .12, 0, .07, 5.1), P.recta(.12, .02, 7, -MOD / 2 + .3, .07, 1.6), P.recta(.12, .02, 7, MOD / 2 - .3, .07, 1.6)]), m.blanco, x, 0, z, false);
      pon(P.unir([P.recta(an, .16, .5, 0, .1, -.6), ...Array.from({ length: LUG }, (_, i) => { const a = (i - (LUG - 1) / 2) * PASO; return P.unir([P.caja(1.5, .2, 1.3, a, 1.02, 0, .08), P.caja(1.5, 1.5, .2, a, 1.85, -.65, .1), P.recta(.2, 1, .2, a, .5, -.2)]); })]), m.azul, x, 0, z);
      pon(P.recta(an, 4.2, .08, 0, 2.3, -1.5), m.acr, x, 0, z, false); 
      pon(P.recta(an, .1, 1.3, 0, 4.45, -.95), m.acr, x, 0, z, false); pon(P.unir([P.recta(an + .2, .16, .16, 0, 4.42, -1.5), P.recta(an + .2, .16, .16, 0, 4.42, -.3), ...[-1, 1].flatMap(s => [P.recta(.16, 4.5, .16, s * an / 2, 2.25, -1.5), P.recta(.16, .16, 1.3, s * an / 2, 4.42, -.9)])]), m.blanco, x, 0, z);
      pon(new T.PlaneGeometry(9.6, 1.2).rotateX(-.45), m.txt, x, 5.05, z - .35, false); pon(P.recta(.7, .8, .5, an / 2 - .2, .4, 2.6), m.rojo, x, 0, z);
    }
    sombras = sucio = true;
  }
  const gEtq = new T.PlaneGeometry(2.04, .82).rotateX(-.95), gHit = new T.BoxGeometry(PASO - .1, 3.6, 2.4), gHitC = new T.BoxGeometry(1.9, 3.4, 1.9);
  function banca(l) {
    const k = JSON.stringify([l, limites.w, limites.d]); if (k === banca.k) return; banca.k = k; espera = l;
    etiquetas.forEach(m => { E.remove(m); m.material.map.dispose(); m.material.dispose(); }); armarBanca();
    sitios = l.map((p, i) => { const b = Math.floor(i / LUG), en = Math.min(LUG, l.length - b * LUG), pose = RONDA[i % RONDA.length], x = xBanca(b) + (i % LUG - (en - 1) / 2) * PASO, z = zBanca() + (DE_PIE.test(pose) ? 2.1 : .08), hit = new T.Mesh(gHit); hit.position.set(x, 1.8, z); hit.updateMatrixWorld(); hit.userData = { p: p.id }; return { p, pose, x, z, hit, f: huella(p.id) % 60 / 10 }; });
    etiquetas = sitios.map(s => { const t = lienzo(326, 131, (x, w, h) => { x.fillStyle = '#fff'; redondo(x, 3, 3, w - 6, h - 6, 16); x.fill(); x.lineWidth = 4; x.strokeStyle = s.p.sel ? ROJO : AZUL; x.stroke(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = TINTA; x.font = `600 48px ${FUENTE}`; const an = Math.min(296, x.measureText(s.p.n).width); x.textAlign = 'left'; texto(x, s.p.n, (w - an) / 2, 42, 296, 48, 600); x.textAlign = 'center'; x.fillStyle = AZUL; x.font = `700 52px ${FUENTE}`; x.fillText(s.p.h, w / 2, 95); }), m = new T.Mesh(gEtq, new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.position.set(s.x, .5, zBanca() + 4.3); m.userData = { p: s.p.id }; m.updateMatrixWorld(); E.add(m); return m; });
    sucio = sombras = true;
  }
  // charlas: quiénes comparten banca, hacia dónde miran y dónde queda la cabeza en pantalla
  const giros = new Map(), bancas = () => Array.from({ length: Math.ceil(sitios.length / LUG) }, (_, b) => sitios.slice(b * LUG, b * LUG + LUG).map(s => s.p.id));
  function mirar(ids, fin) { if (!ids) return giros.clear(); const l = [...new Set(ids)].map(id => sitios.find(s => s.p.id === id)).filter(Boolean), c = l.reduce((a, s) => a + s.x, 0) / l.length; l.forEach(s => fin || l.length < 2 ? giros.delete(s.p.id) : giros.set(s.p.id, Math.abs(c - s.x) < .1 ? 0 : Math.sign(c - s.x))); if (quieto) sucio = true; }
  function cabeza(id) { const s = sitios.find(q => q.p.id === id); if (!s) return null; const v = V(s.x, DE_PIE.test(s.pose) ? (s.pose === 'brazos' ? 4.7 : 3.95) : 3.6, s.z).project(cam), u = V(s.x + PASO, 2, s.z).project(cam), w = V(s.x, 2, s.z).project(cam), W = canvas.clientWidth; return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * canvas.clientHeight, Math.abs(u.x - w.x) / 2 * W]; }
  function gente(t) {
    nP = 0; const s = quieto ? .6 : t / 1000;
    orden.forEach(u => { const p = u.gente[0]; if (!p) return; const o = U.get(u.id); persona(o.pos.x + caj[0], o.alto, o.pos.z + ZC + caj[1], -Math.PI / 2, POSE.caja(s + huella(p.n) % 7), p.n); });
    for (const q of sitios) { const g = giros.get(q.p.id) || 0; q.giro = quieto ? g : (q.giro || 0) + (g - (q.giro || 0)) * .14; persona(q.x, .06, q.z, q.giro * (DE_PIE.test(q.pose) ? .8 : .42), POSE[q.pose](s + q.f), q.p.n); }
    for (const k in hueso) { hueso[k].count = Math.min(nP, NP) * (/cuerpo|pelo/.test(k) ? 1 : 2); hueso[k].instanceMatrix.needsUpdate = true; } hueso.pelo.instanceColor.needsUpdate = true;
  }

  // --- cámara
  const act = { x: 0, z: 0, d: 200, yaw: 0, p: 1 }, met = { ...act }; let extra = 0, lejosMax = 260, dGen = 1e9;
  const base = d => { const k = Math.min(1, Math.max(0, (d - 30) / 150)); return .7 + .36 * k ** .8; };
  const tope = () => { met.x = Math.max(-limites.w / 2, Math.min(limites.w / 2, met.x)); met.z = Math.max(-limites.d / 2, Math.min(limites.d / 2 + 8, met.z)); met.d = Math.max(26, Math.min(lejosMax, met.d)); met.yaw = Math.max(-1.1, Math.min(1.1, met.yaw)); extra = Math.max(-.35, Math.min(.5, extra)); met.p = Math.max(.24, Math.min(1.45, base(met.d) + extra)); };
  const tv = Math.tan(cam.fov * Math.PI / 360);
  function encuadrar(ya) { // vista general
    met.x = 1; met.yaw = 0; extra = 0; lejosMax = 1400; met.d = dGen = Math.max((limites.w + 9) / 2 / (tv * cam.aspect), (limites.d + 9) * .84 / 2 / tv) + 6; met.z = -3; lejosMax = Math.max(met.d * 1.15, 90); tope(); if (ya) Object.assign(act, met); sucio = true;
  }
  function calle(ya) { // vista de recorrida: unos siete camiones de ancho, desde la primera fila
    met.yaw = 0; extra = 0; const n = canvas.clientWidth < 620 ? 3.6 : Math.min(9.4, colsAct + .6); met.d = n * W / 2 / (tv * cam.aspect); extra = -.1; met.x = -limites.w / 2 + n * W / 2 - .6; met.z = (limites.filas?.[0] ?? 0) + (canvas.clientWidth < 620 ? 4.5 : 2.6); tope(); if (ya) Object.assign(act, met); sucio = true;
  }
  function colocarCam() {
    const h = Math.sin(act.p) * act.d, r = Math.cos(act.p) * act.d;
    cam.position.set(act.x + Math.sin(act.yaw) * r, h, act.z + Math.cos(act.yaw) * r); cam.lookAt(act.x, 1, act.z); cam.updateMatrixWorld();
  }
  const rayo = new T.Raycaster(), mouse = new T.Vector2();
  function apuntar(cx, cy) { const b = canvas.getBoundingClientRect(); mouse.set((cx - b.left) / b.width * 2 - 1, -(cy - b.top) / b.height * 2 + 1); rayo.setFromCamera(mouse, cam); }
  const suelo = new T.Plane(V(0, 1, 0), 0);
  function punto(cx, cy) { apuntar(cx, cy); return rayo.ray.intersectPlane(suelo, new T.Vector3()); }
  function tocar(cx, cy) {
    apuntar(cx, cy); const c = [];
    for (const s of sitios) c.push(s.hit); c.push(...etiquetas); for (const o of U.values()) c.push(...(o.u.gente[0] ? [o.pers] : []), o.cuerpo, o.suelo, o.tarj, ...o.placas.filter(m => m.visible));
    const h = rayo.intersectObjects(c, false)[0]; return h ? h.object.userData : null;
  }
  function mover(dx, dy) {
    const e = 2 * Math.tan(cam.fov * Math.PI / 360) * act.d / canvas.clientHeight, a = -dx * e, b = -dy * e / Math.sin(act.p);
    met.x += Math.cos(met.yaw) * a + Math.sin(met.yaw) * b; met.z += -Math.sin(met.yaw) * a + Math.cos(met.yaw) * b; tope(); sucio = true;
  }
  function zoom(f, cx, cy) {
    const antes = cx != null && punto(cx, cy), d0 = met.d; met.d *= f; tope(); const k = 1 - met.d / d0;
    if (antes) { met.x += (antes.x - met.x) * k; met.z += (antes.z - met.z) * k; tope(); } sucio = true;
  }
  const girar = (dx, dy) => { met.yaw -= dx * .005; extra += dy * .004; tope(); sucio = true; };
  function ir(id) { const o = U.get(id); if (!o) return; met.x = o.meta.x; met.z = o.meta.z; met.z += 1; met.d = Math.min(met.d, 62); tope(); sucio = true; }
  let resal = null;
  function resaltar(u) { if (resal === u) return; if (resal) { const o = U.get(resal); if (o) o.altoMeta = 0; } resal = u; if (u) { const o = U.get(u); if (o) o.altoMeta = .9; } sucio = true; }
  let sel = null; const seleccionar = u => { sel = u; sucio = true; };

  const Q = new T.Quaternion(), A = new T.Vector3(), B = new T.Vector3(), X = V(1, 0, 0), Y = V(0, 1, 0), UNO = V(1, 1, 1);
  // --- bucle: sólo dibuja cuando algo cambió
  let ultimo = 0;
  function paso(t = 0) {
    if (!canvas.clientWidth && !window.PRUEBA) return;
    let mueve = false; const anima = !quieto && nP > 0 && t - ultimo > 32; const k = quieto ? 1 : .2;
    for (const c in act) { const d = met[c] - act[c]; if (Math.abs(d) > .0008) { act[c] += d * k; mueve = true; } else act[c] = met[c]; }
    orden.forEach((u, i) => {
      const o = U.get(u.id); let m = false;
      if (o.pos.distanceToSquared(o.meta) > .0004) { o.pos.lerp(o.meta, k * .7); m = true; } else o.pos.copy(o.meta);
      if (Math.abs(o.alto - o.altoMeta) > .01) { o.alto += (o.altoMeta - o.alto) * k; m = true; } else o.alto = o.altoMeta;
      if (m) mueve = sombras = true;
      if (m || sucio) {
        for (const p of piezas) { const v = !p.si || p.si(u) ? 1 : 0; M.compose(A.set(o.pos.x + (p.p?.[0] || 0), o.alto, o.pos.z + ZC + (p.p?.[1] || 0)), Q.identity(), B.set(v, v, v)); p.m.setMatrixAt(i, M); }
        o.num.position.set(o.pos.x + .25, o.alto + 5.9, o.pos.z + ZC - 3.54);
        const llena = o.placas.some(m => m.visible); Q.setFromAxisAngle(X, TILT - Math.PI / 2); M.compose(A.set(o.pos.x, .22, o.pos.z + ZT), Q, B.set(1, llena ? 1 : .3, 1)); tablero.setMatrixAt(i, M);
        o.cuerpo.position.set(o.pos.x, 0, o.pos.z + ZC); o.suelo.position.set(o.pos.x, 0, o.pos.z); enTarjeta(o.tarj, o.pos.x, o.pos.z, 2.1, -.05); o.pers.position.set(o.pos.x + caj[0], 1.9, o.pos.z + ZC + caj[1]); [o.cuerpo, o.suelo, o.tarj, o.pers].forEach(m => m.updateMatrixWorld());
        enTarjeta(o.techo, o.pos.x, o.pos.z, llena ? 2.6 : .62, .04);
      }
      o.placas.forEach((p, j) => {
        if (p.giro > 0) { p.giro = Math.max(0, p.giro - .16); mueve = true; }
        enTarjeta(p, o.pos.x, o.pos.z, 1.45 - j * .98, .045); p.rotation.x = TILT - Math.PI / 2 + p.giro; p.updateMatrixWorld();
      });
    });
    const pr = resal && U.get(resal), ps = sel && U.get(sel);
    marca.visible = !!pr; if (pr) marca.position.set(pr.pos.x, .03, pr.pos.z + ZC); elegido.visible = !!ps && !pr; if (ps) elegido.position.set(ps.pos.x, .025, ps.pos.z + ZC);
    if (mueve || sucio || anima) {
      ultimo = t; gente(t);
      for (const p of piezas) p.m.instanceMatrix.needsUpdate = true; tablero.instanceMatrix.needsUpdate = true;
      if (sombras) { R.shadowMap.needsUpdate = true; sombras = false; }
      colocarCam(); detalle(); R.render(E, cam); avisarMapa(); sucio = false; if (mueve) sucio = true;
    }
  }
  (function bucle(t) { if (!window.PRUEBA) requestAnimationFrame(bucle); paso(t); })();
  let primera = true;
  new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (gruposAct) { ubicar(gruposAct); banca(espera); } if (primera) { if (!quieto) encuadrar(true); calle(quieto); primera = false; } else tope(); sucio = true;
  }).observe(canvas);
  function redibujar() { for (const o of U.values()) { o.claveTecho = ''; o.claves = ['', '']; } }
  const aBanca = () => { met.yaw = 0; extra = -.12; met.x = xBanca(0) + (modulos > 1 && canvas.clientWidth > 620 ? (MOD + 1) / 2 : 0); met.z = zBanca() - (canvas.clientWidth > 620 ? 2.5 : .5); met.d = (canvas.clientWidth > 620 && modulos > 1 ? 2 : 1) * (MOD + 2) / 2 / (tv * cam.aspect); tope(); sucio = true; };
  const cambioBanca = l => banca(l);
  return { bancas, mirar, cabeza, banca: cambioBanca, aBanca, unidades, encuadrar, calle, mapa, irA, alMapa: f => oyenteMapa = f, tocar, mover, zoom, girar, ir, resaltar, seleccionar, redibujar, paso, info: () => ({ cols: colsAct, llamadas: R.info.render.calls, triangulos: R.info.render.triangles }), pantalla(id, j) { const o = U.get(id), v = (j == null ? V(o.pos.x, 3, o.pos.z + ZC) : o.placas[j].position.clone()).project(cam), b = canvas.getBoundingClientRect(); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height]; } };
};
