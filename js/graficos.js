// Los gráficos de la guía: tabla, línea de tiempo, reparto y piezas. Cómo se escriben está en formato.js.
import { h, llenar, esc } from './util.js';
import { pieza } from './arte.js';
import { decir } from './voz.js';
import { TIEMPOS, celdas, grupo, cambio } from './formato.js';

const tinta = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<mark>$1</mark>').replace(/\s*\(([^)]+)\)/g, ' <small lang="es">$1</small>');
const voz = s => s.replace(/\*\*/g, '').replace(/\([^)]*\)/g, '').replace('/', ', ').trim();
const fichas = (nombres, elegida, alTocar, clase = () => '') => h('div', { class: 'fichas-g' }, nombres.map((x, k) =>
  h('button', { type: 'button', lang: 'en', class: clase(k), 'aria-pressed': String(k === elegida), onclick: () => alTocar(k) }, x)));

/* Tabla de columnas con los títulos fijos. Cada celda se oye al tocarla. */
const DE_TIEMPO = { 'present simple': 'verde', 'present continuous': 'celeste', 'past simple': 'coral', 'present perfect': 'morado', future: 'ambar', 'forma -ing': 'celeste' };
const COLUMNAS = ['celeste', 'coral', 'morado', 'ambar', 'verde'];
function tabla(L) {
  const F = L.map(celdas), nombres = L.join('\n').match(/\{([^{}]*\|[^{}]*)\}/)?.[1].split('|').map(x => x.trim());
  const caja = h('div', { class: 'tabla-g' });
  const pinta = (i, foco) => {
    const c = s => s.replace(/\{([^{}]+)\}/g, (_, x) => { const g = x.split('|'); return (g[i] ?? g[0]).trim(); });
    llenar(caja, nombres ? fichas(nombres, i, k => { pinta(k, true); decir(nombres[k]); }) : null,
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
  const T = L.map(l => { const [k, n, f, s] = celdas(l); return { k, n, f, s }; }), caja = h('div', { class: 'tiempos-g' });
  const pinta = (i, foco) => {
    const t = T[i];
    caja.className = 'tiempos-g ' + TIEMPOS[t.k];
    llenar(caja, fichas(T.map(x => x.n), i, k => { pinta(k, true); decir(T[k].s); }, k => TIEMPOS[T[k].k]),
      h('div', { class: 'marco-g' },
        h('div', { class: 'linea-g', html: `<svg viewBox="0 0 340 100" role="img" aria-label="${DICE[t.k]}"><path class="eje" d="M12 50H320"/><path class="punta" d="M314 38l14 12-14 12"/><path class="hoy" d="M170 14v72"/>${DIBUJO[t.k]}</svg>` }),
        h('div', { class: 'cuando-g', 'aria-hidden': 'true' }, ['Antes', 'Ahora', 'Después'].map(x => h('span', {}, x))),
        h('div', { class: 'formula-g', lang: 'en' }, t.f.split(/\s*\+\s*/).map((x, k) => [k ? h('i', {}, '+') : null, h('b', { class: /\*\*/.test(x) ? 'clave' : '' }, x.replace(/\*\*/g, ''))])),
        h('button', { type: 'button', class: 'dice-g', lang: 'en', 'aria-label': 'Escuchar: ' + t.s, onclick: () => decir(t.s) }, pieza('escuchar', TIEMPOS[t.k], 'chica'), h('span', {}, t.s))));
    if (foco) caja.querySelectorAll('.fichas-g button')[i].focus({ preventScroll: true });
  };
  pinta(0);
  return caja;
}

/* Reparto: una barra donde cada grupo ocupa lo que le toca, y sus palabras debajo. */
function reparto(L) {
  const G = L.map(grupo), color = k => ['verde', 'morado', 'coral', 'celeste', 'ambar'][k % 5];
  return h('div', { class: 'reparto-g' },
    h('div', { class: 'barra-g', 'aria-hidden': 'true' }, G.map((g, k) => h('i', { class: color(k), style: { flex: g.v.length } }, g.v.length))),
    G.map((g, k) => h('section', { class: color(k) }, h('h2', {}, g.n), h('div', {}, g.v.map(x => h('button', { type: 'button', lang: 'en', onclick: () => decir(x) }, x))))));
}

/* Piezas: qué letras se quitan y cuáles se añaden. */
const piezas = L => h('div', { class: 'piezas-g' }, L.map(cambio).map(x => h('button', { type: 'button', lang: 'en', 'aria-label': `Escuchar: ${x.de}, ${x.a}`, onclick: () => decir(`${x.de}, ${x.a}`) },
  h('span', {}, x.de), h('i', {}), h('span', {}, x.P.map(p => h('b', { class: p.quita ? 'quita' : p.pone ? 'pone' : '' }, p.t ?? p.quita ?? p.pone))))));

export const GRAFICOS = { tabla, tiempos, reparto, piezas };
