// Ventas inventadas para probar la herramienta. No salen de Nini y nunca se guardan.
window.ventasEjemplo = () => {
  let s = 7; const az = () => (s = s * 16807 % 2147483647) / 2147483647, v = {}, peso = [.72, .95, 1.18, .82, 1, 1.12, 1.25];
  const curva = [0, 0, 0, 0, 0, 0, .35, .55, .8, 1.1, 1.3, 1.35, 1.15, .95, .85, .9, 1.05, 1.15, 1.05, .8, .5, 0, 0, 0];
  for (let i = 0; i < 56; i++) {
    const d = new Date(Date.UTC(2026, 9, 4 + i)), f = d.toISOString().slice(0, 10), w = d.getUTCDay(), mes = d.getUTCDate() <= 10 ? 1.12 : .97; v[f] = {};
    for (let h = w ? 6 : 8; h < 21; h++) { const t = Math.round(220 * curva[h] * peso[w] * mes * (.9 + az() * .2)); v[f][h] = [t, Math.round(t * (15 + az() * 3)), Math.max(3, Math.round(t / (12.5 + az() * 5)))]; }
  }
  return v;
};
