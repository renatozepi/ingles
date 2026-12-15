// El curso como lo ve el alumno, ya resuelto y solo para mirar. Muestra quién está en cada tarea
// y deja entrar a ver en vivo lo que hace.
import { db } from './datos.js';
import { h, llenar, lista, porOrden } from './util.js';
import { respuestaDe } from './preguntas.js';
import { montarPregunta } from './pregunta-ui.js';
import { icono, pieza } from './arte.js';
import { cuadros } from './cuerda.js';
import { visibles, tarjetas, tarjeta, letra, nivel, elegir, COLORES } from './alumno.js';
import { panelVivo, estirar } from './envivo.js';
import { charla } from './duda.js';
import { ir } from './app.js';

const GUIA = 'guia'; // En la dirección y en directo/, la guía ocupa el lugar del quiz.
const ultima = {};   // La última pregunta vista de cada tarea, para volver al mismo sitio.
const ruta = (p, aid) => `profesor/curso/${p.l.id}/${p.id}${aid ? '/' + aid : ''}`;
const lecciones = L => lista(L).filter(l => !l.oculta).sort(porOrden);
const pasosDe = l => [...(tarjetas(l.contenido, l.titulo).length ? [{ l, id: GUIA }] : []), ...visibles(l).map(q => ({ l, q, id: q.id }))];
// Quién está conectado y haciendo algo ahora.
const presentes = (A, D) => Object.entries(D || {}).filter(([a, d]) => A?.[a]?.enLinea && A[a].nombre && d?.l && d.q).map(([aid, d]) => ({ aid, d, nombre: A[aid].nombre }));
const en = p => x => x.d.l === p.l.id && x.d.q === p.id;

/* ---------- El camino, con todo hecho ---------- */
export function camino(el) {
  let L, A, D, abierto = null, firma = '';
  el.classList.add('casa');
  const pinta = () => {
    if (L === undefined) return;
    const ls = lecciones(L), gente = presentes(A, D);
    let v = 0;
    llenar(el, h('div', { class: 'camino' }, ls.length ? ls.map((l, n) => {
      const pasos = pasosDe(l);
      return h('section', { class: 'unidad ' + COLORES[n % 6] },
        h('div', { class: 'rotulo-u' }, h('h2', {}, l.titulo), h('b', {}, `${pasos.length}/${pasos.length}`)),
        h('ol', { class: 'nodos' }, pasos.map(p => nodo(p, gente.filter(en(p)), v++)),
          pasos.length ? h('li', { style: { '--dx': 0 } }, h('span', { class: 'nodo copa listo', title: 'Lección completa' }, icono('trofeo'))) : null));
    }) : h('div', { class: 'vacio' }, pieza('libro', 'verde', 'grande'), h('h2', {}, 'Aún no hay lecciones'), h('a', { class: 'boton verde', href: '#/profesor/lecciones' }, 'Agregar'))));
  };
  function nodo(p, gente, v) {
    const dx = [0, 1, 1.6, 1, 0, -1, -1.6, -1][v % 8], k = p.l.id + p.id, ver = abierto === k, titulo = p.q ? p.q.titulo : 'Guía rápida';
    return h('li', { style: { '--dx': dx }, class: ver ? 'abierto' : '' },
      h('button', { class: 'nodo listo', 'aria-expanded': String(ver), 'aria-label': titulo, title: titulo,
        onclick: () => { abierto = ver ? null : k; pinta(); el.querySelector('.abierto')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, icono(p.q ? 'si' : 'libro')),
      gente.length ? h('div', { class: 'estan' }, gente.map(x => persona(x, p))) : null,
      ver ? h('div', { class: 'ficha-n' }, h('h3', {}, titulo), p.q ? h('div', { class: 'fila' }, nivel(p.q.dificultad)) : null,
        h('a', { class: 'boton blanco ancho', href: '#/' + ruta(p) }, p.q ? 'Ver respuestas' : 'Ver guía')) : null);
  }
  // Mientras alguien escribe llegan muchos avisos: solo se repinta si cambia quién está dónde.
  const cambia = () => { const f = JSON.stringify(presentes(A, D).map(x => [x.aid, x.nombre, x.d.l, x.d.q])); if (f !== firma) { firma = f; pinta(); } };
  const s = [db.escuchar('lecciones', v => { L = v || {}; pinta(); }), db.escuchar('alumnos', v => { A = v; cambia(); }), db.escuchar('directo', v => { D = v; cambia(); })];
  return () => s.forEach(f => f());
}
const persona = (x, p, elegida) => h('a', { class: 'persona', href: '#/' + ruta(p, x.aid), 'aria-current': elegida ? 'true' : null, 'aria-label': `Ver a ${x.nombre} en vivo`, title: `Ver a ${x.nombre} en vivo` }, letra(x.nombre), h('span', {}, x.nombre.split(' ')[0]), h('i'));

/* ---------- Una tarea por dentro ---------- */
export function tarea(app, lid, tid, aid) {
  let L, A, D, I = null, i = ultima[lid + tid] || 0, firma = '', hoja = '', teclas = null;
  const panel = panelVivo(), clave = lid + tid;
  const titulo = h('h1'), gente = h('div', { class: 'gente-aqui' }), tiras = h('div', { class: 'tiras' }), cuerpo = h('div', {}), pie = h('footer', { class: 'quiz-bajo' });
  const marco = h('div', { class: 'quiz mirar' + (aid ? ' siguiendo' : '') },
    h('header', { class: 'quiz-alto' }, h('a', { class: 'redondo', href: '#/profesor/curso', 'aria-label': 'Volver al curso' }, icono('no')), titulo),
    h('main', { class: 'quiz-medio' }, h('div', {}, gente, tiras, cuerpo)), pie);
  llenar(app, marco);

  const pinta = () => {
    if (L === undefined) return;
    const todos = lecciones(L).flatMap(pasosDe), k = todos.findIndex(p => p.l.id === lid && p.id === tid), p = todos[k];
    if (!p) return ir('profesor/curso');
    const todosAqui = presentes(A, D), aqui = todosAqui.filter(en(p)), P = p.q ? p.q.preguntas : tarjetas(p.l.contenido, p.l.titulo);
    const yo = aid && todosAqui.find(x => x.aid === aid), esta = yo && en(p)(yo);
    if (esta) ultima[clave] = i = yo.d.i || 0;
    i = Math.min(i, P.length - 1);
    titulo.textContent = p.q ? p.q.titulo : p.l.titulo;

    const f = JSON.stringify([aqui.map(x => [x.aid, x.nombre, x.d.i]), i, P.length, aid]);
    if (f !== firma) {
      firma = f;
      llenar(gente, aqui.length || aid ? [h('a', { class: 'persona todas', href: '#/' + ruta(p), 'aria-current': aid ? null : 'true' }, icono('si'), h('span', {}, p.q ? 'Respuestas' : 'Guía')), aqui.map(x => persona(x, p, x.aid === aid))] : null);
      llenar(tiras, aid ? null : cuadros(P.map(() => ({ n: 1 })), { elegido: i, alTocar: mover }));
      if (!aid) {
        // Un punto rojo en la pregunta donde está cada alumno.
        [...tiras.querySelectorAll('.cuadro')].forEach((c, j) => { const q = aqui.filter(x => x.d.i === j).map(x => x.nombre); if (q.length) { c.classList.add('hay'); c.title = q.join(', '); } });
        const caja = tiras.firstChild, c = caja.children[i];
        caja.scrollLeft = c.offsetLeft - caja.clientWidth / 2 + c.clientWidth / 2;
      }
    }
    if (aid) return seguido(p, P, yo, esta);
    const nueva = JSON.stringify(P[i]) + i;
    if (nueva === hoja) return;
    hoja = nueva;
    llenar(cuerpo, p.q ? resuelta(P[i]) : tarjeta(P[i]));
    estirar(cuerpo);
    const sigue = todos[k + 1], fin = i === P.length - 1;
    const avanzar = () => { if (!fin) return mover(i + 1); ultima[clave] = 0; if (sigue) { ultima[sigue.l.id + sigue.id] = 0; ir(ruta(sigue)); } else ir('profesor/curso'); };
    teclas = e => { if (e.key === 'ArrowRight') avanzar(); if (e.key === 'ArrowLeft' && i) mover(i - 1); };
    llenar(pie, i ? h('button', { class: 'boton blanco', 'aria-label': 'Anterior', onclick: () => mover(i - 1) }, icono('atras')) : h('span'),
      h('button', { class: 'boton' + (fin ? ' verde' : ''), onclick: avanzar }, !fin ? 'Siguiente' : sigue ? 'Siguiente tarea' : 'Volver al curso'));
  };
  function mover(n) { ultima[clave] = i = n; pinta(); scrollTo(0, 0); }

  function seguido(p, P, yo, esta) {
    if (!esta) {
      hoja = '';
      const n = A?.[aid]?.nombre;
      if (A === undefined || D === undefined) return;
      return llenar(cuerpo, h('div', { class: 'vacio' }, n ? letra(n) : null, h('h2', {}, n ? `${n} ya no está en esta tarea` : 'Ese alumno ya no existe'),
        yo ? h('a', { class: 'boton', href: `#/profesor/curso/${yo.d.l}/${yo.d.q}/${aid}` }, 'Ir a donde está') : null));
    }
    if (!p.q) {
      const C = yo.d.duda ? JSON.parse(yo.d.duda) : [], nueva = JSON.stringify([P[i], i, C]);
      if (nueva !== hoja) { hoja = nueva; llenar(cuerpo, tarjeta(P[i]), C.length ? h('section', { class: 'duda' }, h('div', { class: 'charla' }, charla(C))) : null); }
      return;
    }
    if (!yo.d.p) return;
    if (panel.el.parentNode !== cuerpo) llenar(cuerpo, panel.el);
    const t = I?.[yo.d.t], visto = JSON.stringify([yo.d, t?.res]);
    if (visto === hoja) return;
    hoja = visto;
    panel.pintar(yo.d, { titulo: yo.nombre, t, alTocar: j => { elegir(yo.d.t, j); ir(`profesor/alumnos/${aid}/${yo.d.t}`); } });
  }

  const s = [db.escuchar('lecciones', v => { L = v || {}; pinta(); }), db.escuchar('alumnos', v => { A = v || {}; pinta(); }), db.escuchar('directo', v => { D = v || {}; pinta(); })];
  if (aid) s.push(db.escuchar('intentos/' + aid, v => { I = v || {}; pinta(); }));
  const oye = e => teclas?.(e);
  addEventListener('keydown', oye);
  return () => { s.forEach(f => f()); panel.soltar(); removeEventListener('keydown', oye); };
}

// La pregunta con la respuesta correcta ya puesta, sin poder cambiarla.
function resuelta(p) {
  const r = respuestaDe(p), m = montarPregunta(p, { semilla: 1, respuesta: r });
  m.marcar(1);
  if (p.tipo === 'abierta') {
    const nota = m.el.querySelector('.nota');
    if (p.minPalabras) nota.textContent = `Mínimo ${p.minPalabras} palabras`; else nota.remove();
    if (!p.modelo) m.el.querySelector('textarea').replaceWith(h('p', { class: 'libre' }, icono('abierta'), h('span', {}, 'Texto libre: no hay una respuesta única')));
  }
  return h('div', {}, m.el, p.explicacion ? h('p', { class: 'porque' }, icono('chispa'), h('span', {}, p.explicacion)) : null);
}
