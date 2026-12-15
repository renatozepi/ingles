// Las notas de un intento, una pieza por pregunta.
import { h } from './util.js';
import { icono } from './arte.js';
import { estadoDe } from './preguntas.js';
export const DICE = { nada: 'sin responder', bien: 'bien', medio: 'a medias', mal: 'mal', revisar: 'por revisar' };
export const SIGNO = { bien: 'si', medio: 'mitad', mal: 'no', revisar: 'espera' };

export function tira(notas) {
  const bien = notas.filter(x => estadoDe(x) === 'bien').length;
  return h('div', { class: 'tira-notas', role: 'img', 'aria-label': `${bien} bien de ${notas.length}` }, notas.map((n, i) => h('i', { class: estadoDe(n), title: `${i + 1}: ${DICE[estadoDe(n)]}` })));
}
// Cuadros grandes con número. alTocar los vuelve botones.
export function cuadros(notas, { actual = -1, elegido = -1, alTocar } = {}) {
  return h('div', { class: 'cuadros' }, notas.map((n, i) => {
    const e = estadoDe(n), aqui = i === actual && !n;
    return h(alTocar ? 'button' : 'div', { class: `cuadro ${e}${aqui ? ' aqui' : ''}`, 'aria-pressed': alTocar ? String(i === elegido) : null, 'aria-label': `Pregunta ${i + 1}, ${aqui ? 'respondiendo ahora' : DICE[e]}`,
      onclick: alTocar ? () => alTocar(i) : null }, h('b', {}, i + 1), SIGNO[e] ? icono(SIGNO[e]) : aqui ? icono('escrita') : null);
  }));
}
