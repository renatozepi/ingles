// El panel que muestra la pregunta que tiene delante un alumno, tal como la ve y según la va respondiendo.
import { h, llenar } from './util.js';
import { solucion, resumen } from './preguntas.js';
import { montarPregunta } from './pregunta-ui.js';
import { icono, pieza } from './arte.js';
import { cuadros, SIGNO } from './cuerda.js';

const FASE = { quiz: i => `Pregunta ${i + 1}`, practica: () => 'Práctica', historia: () => 'Historia nueva' };
// Los textos se ven enteros, sin barra de desplazamiento.
export const estirar = el => { for (const x of el.querySelectorAll('textarea')) { x.style.height = 'auto'; x.style.height = x.scrollHeight + 4 + 'px'; } };

export function panelVivo() {
  const el = h('section', { class: 'vivo', 'aria-label': 'En vivo' });
  let reloj = null, antes = null;
  return {
    el,
    // D es lo que llega de directo/<alumno>; t, su intento, para los cuadros de arriba.
    pintar(D, { titulo, t, alTocar } = {}) {
      const escribe = !!antes && antes.p === D.p && antes.r !== D.r;
      antes = D;
      const p = JSON.parse(D.p), r = D.r == null ? null : JSON.parse(D.r), vale = solucion(p);
      const m = montarPregunta(p, { semilla: D.s, respuesta: r });
      if (D.e) m.marcar(typeof D.n === 'number' ? D.n : null);
      m.el.setAttribute('inert', '');
      const marca = D.e ? h('span', { class: 'sello ' + D.e }, icono(SIGNO[D.e]), D.pct || { bien: 'Bien', medio: 'A medias', mal: 'Mal', revisar: 'Enviado' }[D.e]) : h('span', { class: 'sello escribe', hidden: !escribe }, icono('escrita'), 'Respondiendo');
      llenar(el, h('div', { class: 'fila entre' }, h('h2', {}, titulo || 'En vivo'), marca),
        t ? cuadros(resumen(t).notas, { actual: D.i, alTocar }) : null,
        h('div', { class: 'vivo-hoja' }, h('div', { class: 'fila entre' }, h('h3', {}, pieza(p.tipo, 'morado', 'chica'), FASE[D.fase](D.i)),
          D.racha == null ? null : h('div', { class: 'racha chica', role: 'img', 'aria-label': `${D.racha} de 3 seguidas` }, [0, 1, 2].map(j => h('b', { class: j < D.racha ? 'si' : '' }, icono('si'))))), m.el),
        D.regla ? h('p', { class: 'patron' }, icono('chispa'), h('span', {}, D.regla)) : null,
        vale ? h('p', { class: 'vale', lang: 'en' }, icono('si'), h('span', {}, vale)) : null);
      estirar(el);
      clearTimeout(reloj);
      if (escribe) reloj = setTimeout(() => { const x = el.querySelector('.escribe'); if (x) x.hidden = true; }, 2000);
    },
    soltar: () => clearTimeout(reloj),
  };
}
