// Cómo se escriben los gráficos de una guía. Sin nada del navegador, porque también lo usa herramientas/clase.mjs.
//   | Verbo | Past simple |          tabla; la primera fila son los títulos. Con {go|do} en las celdas salen botones para cambiar de verbo
//                                  con «|| » delante empieza otra tabla justo debajo
//   @ pasado | Past simple | **worked** | She worked.     línea de tiempo, un tiempo verbal por fila
//   % Regulares: want, need          reparto, una fila por grupo; la cantidad se cuenta sola
//   * use = us(e)[ing]               piezas: (se quita) y [se añade]
export const CLASES = { '-': 'regla', '>': 'frase', '|': 'tabla', '@': 'tiempos', '%': 'reparto', '*': 'piezas' };
export const claseDe = l => /^([-|@%*>]|\|\|) /.test(l) ? CLASES[l[0]] : undefined;
export const TIEMPOS = { habito: 'verde', ahora: 'celeste', pasado: 'coral', perfecto: 'morado', futuro: 'ambar' };

// Parte por «|», menos los que van dentro de {llaves}.
export const celdas = l => l.replace(/^(?:\|+|@)\s*|\s*\|\s*$/g, '').split(/\s*\|\s*(?![^{}]*\})/);
export const grupo = l => { const [n, x = ''] = l.slice(2).split(/:\s*/); return { n, v: x.split(',').map(y => y.trim()).filter(Boolean) }; };
export function cambio(l) {
  const [de, a = ''] = l.slice(2).split(/\s*=\s*/);
  const P = a.split(/(\([^)]+\)|\[[^\]]+\])/).filter(Boolean).map(x => x[0] === '(' ? { quita: x.slice(1, -1) } : x[0] === '[' ? { pone: x.slice(1, -1) } : { t: x });
  return { de, P, a: P.map(x => x.t ?? x.pone ?? '').join('') };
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
  if (c === 'piezas') { const x = cambio(l); return `- ${x.de} = ${x.a}`; }
  if (c === 'tiempos') return '- ' + celdas(l).slice(1).join(', ');
  return l;
}).join('\n').replace(/\{([^{}]+)\}/g, (_, x) => x.split('|').join(' / ')).replace(/\*\*/g, '');

export function problemas(contenido) {
  const e = [];
  for (const { c, L } of bloques(String(contenido || '').split('\n').filter(l => l.trim()))) {
    if (c === 'tabla') {
      const F = L.map(celdas), n = F[0].length, g = new Set(L.join('\n').match(/\{[^{}]*\|[^{}]*\}/g)?.map(x => x.split('|').length));
      if (L.length < 2) e.push(`a la tabla le faltan filas: ${L[0]}`);
      F.forEach((f, i) => { if (f.length !== n) e.push(`la tabla tiene ${n} columnas y esta fila, ${f.length}: ${L[i]}`); });
      if (g.size > 1) e.push(`los grupos de la tabla tienen largos distintos: ${L[0]}`);
    }
    if (c === 'tiempos') L.forEach(l => { const x = celdas(l); if (!TIEMPOS[x[0]] || x.length !== 4) e.push(`va «@ ${Object.keys(TIEMPOS).join('/')} | nombre | fórmula | frase»: ${l}`); });
    if (c === 'reparto') L.forEach(l => { if (!grupo(l).v.length) e.push(`falta la lista después de los dos puntos: ${l}`); });
    if (c === 'piezas') L.forEach(l => { const x = cambio(l); if (!x.a || x.P.map(y => y.t ?? y.quita ?? '').join('') !== x.de) e.push(`sin lo añadido, las piezas tienen que formar «${x.de}»: ${l}`); });
  }
  return e;
}
