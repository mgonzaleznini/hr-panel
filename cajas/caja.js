// Checkout, cajero y góndolas. El frente del checkout mira hacia +z; el cajero queda a la derecha y el cliente pasa por la izquierda.
window.Piezas = function (T) {
  const PI = Math.PI;
  function unir(lista) {
    const p = [], n = [];
    for (const g0 of lista) { const g = g0.index ? g0.toNonIndexed() : g0; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return g;
  }
  function rect(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  const extr = (s, d, b = .05, seg = 3, curvas = 5) => new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curvas }).translate(0, 0, -d / 2 + b);
  const caja = (w, h, d, x, y, z, r = .06) => extr(rect(w, h, r), d, Math.min(r, .06), 2, 4).translate(x, y, z);
  const recta = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const cil = (r, h, x, y, z, s = 14) => new T.CylinderGeometry(r, r, h, s).translate(x, y, z);
  const caps = (r, l, x, y, z, rx = 0, rz = 0) => new T.CapsuleGeometry(r, l, 4, 10).rotateX(rx).rotateZ(rz).translate(x, y, z);
  const M = -.75; // eje del mueble
  const checkout = {
    mueble: unir([caja(1.75, 1.35, 8.2, M, .95, 0, .14), caja(1.1, 1.2, 1.5, .55, .9, .75, .1)]),
    zocalo: unir([recta(1.8, .42, 8.26, M, .24, 0), recta(1.82, .16, 8.28, M, 1.42, 0)]),
    oscuro: unir([caja(1.3, .12, 4.5, M, 1.68, -1.65, .05), recta(.8, .04, .7, M, 1.68, 1.2), caja(.14, .9, 1.25, .28, 2.75, .75, .05), recta(.12, .7, .12, .3, 2.1, .75), caja(.42, .08, .8, .72, 1.56, .75, .03),
      cil(.42, .14, 1.75, 1.18, .75), caja(.14, .8, .7, 2.12, 1.7, .75, .06), cil(.06, 1, 1.75, .6, .75, 8), cil(.4, .07, 1.75, .08, .75)]),
    metal: unir([caja(1.35, .08, 2.1, M, 1.66, 2.85, .03), cil(.07, 4.6, .25, 3.6, -3.7, 10), cil(.055, 1.7, -2.1, .85, -3.6, 8), cil(.055, 1.7, -2.1, .85, 3.6, 8), new T.CylinderGeometry(.055, .055, 7.2, 8).rotateX(PI / 2).translate(-2.1, 1.65, 0)]),
    marco: caja(2.7, 1.75, .3, .25, 5.9, -3.7, .16)
  };
  // Persona en piezas: cada una cuelga de su articulación (origen) hacia -y; mira hacia +z.
  function pintadas(l) { // [geometría, color] con color por vértice
    const g = unir(l.map(x => x[0])), c = []; for (const [q, h] of l) { const k = new T.Color(h), n = (q.index ? q.index.count : q.attributes.position.count); for (let i = 0; i < n; i++) c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
  }
  const PIEL = '#d9a583', AZ = '#0634a6', esf = (r, x, y, z) => new T.SphereGeometry(r, 14, 10).translate(x, y, z), baja = (r, l) => new T.CapsuleGeometry(r, l, 4, 10).translate(0, -l / 2 - r * .3, 0);
  const persona = {
    cuerpo: pintadas([[new T.CapsuleGeometry(.4, .55, 5, 14).scale(1, 1, .72).translate(0, .62, 0), AZ], [cil(.17, .1, 0, 1.2, 0, 12), '#e81911'], [cil(.12, .25, 0, 1.28, 0, 10), PIEL], [esf(.33, 0, 1.62, 0), PIEL], [esf(.07, 0, 1.58, .33), PIEL], [esf(.045, -.12, 1.68, .295), '#1f2937'], [esf(.045, .12, 1.68, .295), '#1f2937'], [recta(.3, .15, .03, .16, .92, .3), '#ffffff'], [cil(.3, .1, 0, .06, 0, 12), '#1b2338']]),
    pelo: pintadas([[new T.SphereGeometry(.365, 16, 10, 0, PI * 2, 0, PI * .52).rotateX(-.42).translate(0, 1.67, -.03), '#ffffff']]),
    brazo: pintadas([[baja(.145, .36), AZ]]), antebrazo: pintadas([[baja(.105, .42), PIEL], [esf(.13, 0, -.58, 0), PIEL]]),
    muslo: pintadas([[baja(.19, .6), '#26304a']]), pierna: pintadas([[baja(.15, .55), '#26304a'], [caja(.28, .2, .58, 0, -.74, .12, .07), '#ffffff'], [recta(.29, .06, .6, 0, -.83, .12), '#e81911']])
  };
  // Chango del cliente, en el pasillo
  const X = -2.75, Zc = -1.2, carro = { metal: unir([...[0, 1, 2, 3].map(i => recta(1.1 - i * .03, .04, .04, X, 1.0 + i * .28, Zc + .85)), ...[-.5, -.25, 0, .25, .5].flatMap(a => [recta(.035, .95, .035, X + a, 1.4, Zc + .85), recta(.035, .95, .035, X + a, 1.4, Zc - .75), recta(.03, .03, 1.6, X + a, .95, Zc)]), ...[-.55, .55].flatMap(a => [0, 1, 2, 3].map(i => recta(.04, .04, 1.65, X + a, 1.0 + i * .28, Zc))), ...[-.45, .45].map(a => recta(.06, .06, 1.5, X + a, .4, Zc)), ...[-.45, .45].flatMap(a => [-.6, .6].map(b => recta(.05, .6, .05, X + a, .65, Zc + b)))]), rojo: unir([recta(1.2, .1, .1, X, 1.98, Zc + 1.05), caja(.5, .5, .6, X - .2, 1.3, Zc, .05)]) };
  const compra = { a: unir([recta(.42, .55, .3, M - .2, 2, -.6), recta(.3, .4, .5, M + .25, 1.94, -2.5), recta(.5, .3, .4, M - .15, 1.88, -3.2)]), b: unir([recta(.4, .7, .28, M + .25, 2.08, -1.2), cil(.17, .6, M - .25, 2.03, -1.8), recta(.45, .35, .45, M + .1, 1.9, 2.6)]) };
  return { carro, unir, caja, recta, rect, extr, cil, checkout, persona, compra };
};
