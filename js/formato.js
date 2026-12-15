// Cómo se escriben los gráficos de una guía. Sin nada del navegador, porque también lo usa herramientas/clase.mjs.
// Todo lo que se elige lleva su explicación, que se lee al elegirlo: sin ella, la guía no se publica.
//   | Verbo | Past simple |          tabla; la primera fila son los títulos. Con {go|do} en las celdas salen botones para cambiar de verbo
//                                  con «|| » delante empieza otra tabla justo debajo
//   |? {Para ir a un lugar.|Para…}  la explicación de cada botón de esa tabla, en el mismo orden
//   @ pasado | Past simple | **worked** | She worked. | Para qué sirve     línea de tiempo, un tiempo verbal por fila
//   % Regulares: want (querer), need (necesitar) | Por qué van juntos     reparto; se cuenta solo, y al tocar una palabra sale su significado
//   * use = us(e)[ing] | Por qué cambia                piezas: (se quita) y [se añade]
export const CLASES = { '-': 'regla', '>': 'frase', '|': 'tabla', '@': 'tiempos', '%': 'reparto', '*': 'piezas' };
export const claseDe = l => /^([-|@%*>]|\|\||\|\?) /.test(l) ? CLASES[l[0]] : undefined;
export const TIEMPOS = { habito: 'verde', ahora: 'celeste', pasado: 'coral', perfecto: 'morado', futuro: 'ambar' };

// Parte por «|», menos los que van dentro de {llaves}.
export const celdas = l => l.replace(/^(?:\|+|@)\s*|\s*\|\s*$/g, '').split(/\s*\|\s*(?![^{}]*\})/);
export const esNota = l => l.startsWith('|? ');
export const notas = l => l.slice(2).replace(/[{}]/g, '').split('|').map(x => x.trim());
export const grupo = l => { const [g, por = ''] = l.slice(2).split(/\s*\|\s*/), [n, x = ''] = g.split(/:\s*/); return { n, por, v: x.split(',').map(y => y.trim()).filter(Boolean).map(y => { const [, t, es = ''] = y.match(/^(.*?)\s*(?:\(([^)]*)\))?$/); return { t, es }; }) }; };
export function cambio(l) {
  const [x, por = ''] = l.slice(2).split(/\s*\|\s*/), [de, a = ''] = x.split(/\s*=\s*/);
  const P = a.split(/(\([^)]+\)|\[[^\]]+\])/).filter(Boolean).map(x => x[0] === '(' ? { quita: x.slice(1, -1) } : x[0] === '[' ? { pone: x.slice(1, -1) } : { t: x });
  return { de, por, P, a: P.map(x => x.t ?? x.pone ?? '').join('') };
}

// Las filas seguidas de un mismo gráfico van juntas; las reglas y las frases, una por una.
export function bloques(lineas) {
  const B = [];
  for (const l of lineas) {
    const c = claseDe(l), u = B.at(-1);
    if (c && c !== 'regla' && c !== 'frase' && u?.c === c && !l.startsWith('||')) u.L.push(l); else B.push({ c, L: [l] });
  }
  return B;
}

// La guía en texto corrido, sin los signos que solo sirven para dibujar.
export const enProsa = contenido => String(contenido || '').split('\n').map(l => {
  const c = claseDe(l);
  if (c === 'piezas') { const x = cambio(l); return `- ${x.de} = ${x.a}. ${x.por}`; }
  if (esNota(l)) return notas(l).map(x => '- ' + x).join('\n');
  if (c === 'tiempos') return '- ' + celdas(l).slice(1).join(' | ');
  return l;
}).join('\n').replace(/\{([^{}]+)\}/g, (_, x) => x.split('|').join(' / ')).replace(/\*\*/g, '');

export function problemas(contenido) {
  const e = [];
  for (const { c, L } of bloques(String(contenido || '').split('\n').filter(l => l.trim()))) {
    if (c === 'tabla') {
      const N = L.find(esNota), F = L.filter(l => !esNota(l)).map(celdas), n = F[0].length, g = new Set(L.filter(l => !esNota(l)).join('\n').match(/\{[^{}]*\|[^{}]*\}/g)?.map(x => x.split('|').length));
      if (L.length < 2) e.push(`a la tabla le faltan filas: ${L[0]}`);
      F.forEach((f, i) => { if (f.length !== n) e.push(`la tabla tiene ${n} columnas y esta fila, ${f.length}: ${f.join(' | ')}`); });
      if (g.size > 1) e.push(`los grupos de la tabla tienen largos distintos: ${L[0]}`);
      else if (g.size && (!N || notas(N).filter(Boolean).length !== [...g][0])) e.push(`falta «|? {…}» con una explicación por botón (${[...g][0]}): ${L[0]}`);
    }
    if (c === 'tiempos') L.forEach(l => { const x = celdas(l); if (!TIEMPOS[x[0]] || x.length !== 5 || !x[4]) e.push(`va «@ ${Object.keys(TIEMPOS).join('/')} | nombre | fórmula | frase | para qué sirve»: ${l}`); });
    if (c === 'reparto') L.forEach(l => { const x = grupo(l); if (!x.v.length || !x.por || x.v.some(y => !y.es)) e.push(`va «% Grupo: palabra (significado), palabra (significado) | explicación»: ${l}`); });
    if (c === 'piezas') L.forEach(l => { const x = cambio(l); if (!x.a || x.P.map(y => y.t ?? y.quita ?? '').join('') !== x.de) e.push(`sin lo añadido, las piezas tienen que formar «${x.de}»: ${l}`); if (!x.por) e.push(`falta la explicación después de «|»: ${l}`); });
  }
  return e;
}
