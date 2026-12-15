// Los gráficos de la guía: tabla, línea de tiempo, reparto y piezas. Cómo se escriben está en formato.js.
import { h, llenar, esc } from './util.js';
import { pieza } from './arte.js';
import { decir } from './voz.js';
import { TIEMPOS, celdas, grupo, cambio, esNota, notas } from './formato.js';

const tinta = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<mark>$1</mark>').replace(/\s*\(([^)]+)\)/g, ' <small lang="es">$1</small>');
const voz = s => s.replace(/\*\*/g, '').replace(/\([^)]*\)/g, '').replace('/', ', ').trim();
const fichas = (nombres, elegida, alTocar, clase = () => '') => h('div', { class: 'fichas-g' }, nombres.map((x, k) =>
  h('button', { type: 'button', lang: 'en', class: clase(k), 'aria-pressed': String(k === elegida), onclick: () => alTocar(k) }, x)));
// La explicación de lo que se está viendo en ese momento. Va en todos los gráficos donde se elige algo.
const explica = s => s ? h('p', { class: 'explica-g', 'aria-live': 'polite', html: tinta(s) }) : null;

/* Tabla de columnas con los títulos fijos. Cada celda se oye al tocarla. */
const DE_TIEMPO = { 'present simple': 'verde', 'present continuous': 'celeste', 'past simple': 'coral', 'present perfect': 'morado', future: 'ambar', 'forma -ing': 'celeste' };
const COLUMNAS = ['celeste', 'coral', 'morado', 'ambar', 'verde'];
function tabla(L) {
  const N = notas(L.find(esNota) || '|? ');
  L = L.filter(l => !esNota(l));
  const F = L.map(celdas), nombres = L.join('\n').match(/\{([^{}]*\|[^{}]*)\}/)?.[1].split('|').map(x => x.trim());
  const caja = h('div', { class: 'tabla-g' });
  const pinta = (i, foco) => {
    const c = s => s.replace(/\{([^{}]+)\}/g, (_, x) => { const g = x.split('|'); return (g[i] ?? g[0]).trim(); });
    llenar(caja, nombres ? fichas(nombres, i, k => { pinta(k, true); decir(nombres[k]); }) : null, nombres ? explica(N[i]) : null,
      h('div', { class: 'marco-g' }, h('table', {},
        h('thead', {}, h('tr', {}, F[0].map((x, k) => h('th', { scope: 'col', class: COLUMNAS[k % 5] }, c(x))))),
        h('tbody', {}, F.slice(1).map(f => h('tr', {}, f.map((x, k) => {
          const t = c(x), color = !k && DE_TIEMPO[t.toLowerCase()];
          return color ? h('th', { scope: 'row', class: 'tiempo-g ' + color }, t) : h('td', {}, h('button', { type: 'button', lang: 'en', 'aria-label': 'Escuchar: ' + voz(t), onclick: () => decir(voz(t)), html: tinta(t) }));
        })))))));
    if (foco) caja.querySelectorAll('.fichas-g button')[i].focus({ preventScroll: true });
  };
  pinta(0);
  return caja;
}

/* Línea de tiempo: se toca un tiempo verbal y se ve cuándo pasa la acción. */
const DIBUJO = {
  habito: [34, 79, 124, 170, 216, 261, 306].map((x, i) => `<circle class="nace" style="animation-delay:${i * 60}ms" cx="${x}" cy="50" r="10"/>`).join(''),
  ahora: '<circle class="onda" cx="170" cy="50" r="17"/><circle class="nace" cx="170" cy="50" r="15"/>',
  pasado: '<circle class="nace" cx="68" cy="50" r="15"/>',
  perfecto: '<path class="crece" pathLength="1" d="M68 50H170"/><circle class="nace" cx="68" cy="50" r="15"/><circle class="nace" style="animation-delay:.35s" cx="170" cy="50" r="9"/>',
  futuro: '<circle class="nace" cx="272" cy="50" r="15"/>',
};
const DICE = { habito: 'La acción se repite siempre', ahora: 'La acción pasa ahora', pasado: 'La acción terminó antes', perfecto: 'La acción empezó antes y llega hasta ahora', futuro: 'La acción pasará después' };
function tiempos(L) {
  const T = L.map(l => { const [k, n, f, s, por] = celdas(l); return { k, n, f, s, por }; }), caja = h('div', { class: 'tiempos-g' });
  const pinta = (i, foco) => {
    const t = T[i];
    caja.className = 'tiempos-g ' + TIEMPOS[t.k];
    llenar(caja, fichas(T.map(x => x.n), i, k => { pinta(k, true); decir(T[k].s); }, k => TIEMPOS[T[k].k]),
      h('div', { class: 'marco-g' },
        h('div', { class: 'linea-g', html: `<svg viewBox="0 0 340 100" role="img" aria-label="${DICE[t.k]}"><path class="eje" d="M12 50H320"/><path class="punta" d="M314 38l14 12-14 12"/><path class="hoy" d="M170 14v72"/>${DIBUJO[t.k]}</svg>` }),
        h('div', { class: 'cuando-g', 'aria-hidden': 'true' }, ['Antes', 'Ahora', 'Después'].map(x => h('span', {}, x))),
        h('div', { class: 'formula-g', lang: 'en' }, t.f.split(/\s*\+\s*/).map((x, k) => [k ? h('i', {}, '+') : null, h('b', { class: /\*\*/.test(x) ? 'clave' : '' }, x.replace(/\*\*/g, ''))])),
        explica(t.por),
        h('button', { type: 'button', class: 'dice-g', lang: 'en', 'aria-label': 'Escuchar: ' + t.s, onclick: () => decir(t.s) }, pieza('escuchar', TIEMPOS[t.k], 'chica'), h('span', {}, t.s))));
    if (foco) caja.querySelectorAll('.fichas-g button')[i].focus({ preventScroll: true });
  };
  pinta(0);
  return caja;
}

/* Reparto: una barra donde cada grupo ocupa lo que le toca y, debajo, sus palabras. La que se toca se oye y enseña su significado. */
function reparto(L) {
  const G = L.map(grupo), color = k => ['verde', 'morado', 'coral', 'celeste', 'ambar'][k % 5];
  const dice = h('p', { class: 'significa-g', 'aria-live': 'polite' }), B = [];
  const elegir = (b, x, k) => { B.forEach(y => y.setAttribute('aria-pressed', String(y === b))); dice.className = 'significa-g ' + color(k); llenar(dice, h('b', { lang: 'en' }, x.t), h('i', {}), h('span', {}, x.es)); };
  const boton = (x, k) => { const b = h('button', { type: 'button', lang: 'en', 'aria-pressed': 'false', onclick: () => { elegir(b, x, k); decir(x.t); } }, x.t); B.push(b); return b; };
  const caja = h('div', { class: 'reparto-g' },
    h('div', { class: 'barra-g', 'aria-hidden': 'true' }, G.map((g, k) => h('i', { class: color(k), style: { flex: g.v.length } }, g.v.length))),
    G.map((g, k) => h('section', { class: color(k) }, h('h2', {}, g.n), explica(g.por), h('div', {}, g.v.map(x => boton(x, k))))), dice);
  elegir(B[0], G[0].v[0], 0);
  return caja;
}

/* Piezas: qué letras se quitan y cuáles se añaden. La fila elegida enseña el porqué. */
function piezas(L) {
  const X = L.map(cambio), caja = h('div', { class: 'piezas-g' });
  const pinta = (i, foco) => {
    llenar(caja, X.map((x, k) => [h('button', { type: 'button', lang: 'en', 'aria-expanded': String(k === i), 'aria-label': `${x.de}, ${x.a}`, onclick: () => { pinta(k, true); decir(`${x.de}, ${x.a}`); } },
      h('span', {}, x.de), h('i', {}), h('span', {}, x.P.map(p => h('b', { class: p.quita ? 'quita' : p.pone ? 'pone' : '' }, p.t ?? p.quita ?? p.pone)))), k === i ? explica(x.por) : null]));
    if (foco) caja.querySelectorAll('button')[i].focus({ preventScroll: true });
  };
  pinta(0);
  return caja;
}

export const GRAFICOS = { tabla, tiempos, reparto, piezas };
