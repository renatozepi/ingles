import { db } from './datos.js';
import { h, llenar, lista, porOrden, sha, nuevoId, duracion, aviso, confirmar, esc } from './util.js';
import { DIFICULTAD, solucion, enTexto, resumen, estadoDe } from './preguntas.js';
import { icono, pieza, suena, confeti } from './arte.js';
import { cuadros, DICE, SIGNO } from './cuerda.js';
import { revisarAlFinal, hayIA, guiaTexto } from './corrector.js';
import { caja } from './duda.js';
import { jugar } from './jugar.js';
import { emisor } from './directo.js';
import { decir } from './voz.js';
import { claseDe, bloques } from './formato.js';
import { GRAFICOS } from './graficos.js';
import { sesion, ir, pintar, probarPalabra } from './app.js';

let soltarPresencia = null;
export const COLORES = ['verde', 'morado', 'coral', 'celeste', 'ambar', 'rosa'];
export const letra = n => h('span', { class: 'avatar ' + COLORES[[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % 6], 'aria-hidden': 'true' }, n.trim()[0].toUpperCase());
export const nivel = d => h('span', { role: 'img', 'aria-label': 'Dificultad ' + DIFICULTAD[d || 'media'].toLowerCase(), class: 'nivel n' + ['facil', 'media', 'dificil'].indexOf(d || 'media'), title: 'Dificultad ' + DIFICULTAD[d || 'media'].toLowerCase() }, h('i'), h('i'), h('i'));

export function montar(app, ruta) {
  if (ruta[0] === 'entrar' && ruta[1]) { entrarPorEnlace(ruta[1]); return; }
  const yo = sesion.alumno;
  if (!yo) { soltarPresencia?.(); soltarPresencia = null; return entrada(app); }
  if (!soltarPresencia) {
    soltarPresencia = () => {};
    db.quitar('directo/' + yo.id); db.quitar(`alumnos/${yo.id}/vivo`); // Por si se cerró la página en mitad de un quiz.
    db.leer(`alumnos/${yo.id}/nombre`).then(n => {
      if (sesion.alumno?.id !== yo.id) return;
      if (!n) { soltarPresencia = null; sesion.alumno = null; return ir(''); } // La cuenta ya no existe.
      soltarPresencia = db.presencia(`alumnos/${yo.id}/enLinea`);
      db.unir(`alumnos/${yo.id}`, { visto: db.ahora() });
    }).catch(() => { soltarPresencia = null; });
  }
  if (ruta[0] === 'leccion') return guia(app, yo, ruta[1]);
  if (ruta[0] === 'quiz') return quiz(app, yo, ruta[1], ruta[2], ruta[3] === 'nuevo');
  if (ruta[0] === 'resultado') return resultado(app, yo, ruta[1]);
  return inicio(app, yo);
}

async function entrarPorEnlace(id) {
  const a = await db.leer('alumnos/' + id);
  if (a?.nombre) sesion.alumno = { id, nombre: a.nombre };
  else aviso('Ese enlace ya no sirve. Entra con tu número.', true);
  ir('');
}

/* ---------- Entrada: número, y el nombre solo la primera vez ---------- */
function entrada(app) {
  let pin = '', teclas = null;
  // Al tocar el logo se abre el teclado del móvil, para quien no tiene teclado físico.
  const oculto = () => h('input', { class: 'oculto', tabindex: -1, 'aria-hidden': 'true', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', oninput: e => probarPalabra(e.target.value.trim()) });
  const marco = (...x) => llenar(app, h('main', { class: 'entrada' }, h('label', { class: 'logo' }, h('img', { src: 'icono.svg', alt: '', width: 44, height: 44 }), 'Hello', oculto()), h('div', { class: 'paso' }, x)));
  const idDe = async () => (await sha('deep-end/alumno/' + pin)).slice(0, 24);
  const dentro = (id, n) => { sesion.alumno = { id, nombre: n }; suena('bien'); pintar(); };
  const otro = () => h('button', { class: 'boton ancho blanco', onclick: pedirPin }, 'No, probar otro número');

  function pedirPin() {
    pin = '';
    const puntos = h('div', { class: 'puntos', role: 'status' });
    const dibuja = () => { llenar(puntos, [0, 1, 2, 3].map(i => h('i', { class: i < pin.length ? 'lleno' : '' }, pin[i] || ''))); puntos.setAttribute('aria-label', `${pin.length} de 4 cifras`); };
    const pulsa = async k => {
      if (k !== 'borra' && pin.length === 4) return;
      pin = k === 'borra' ? pin.slice(0, -1) : pin + k;
      suena('toque'); dibuja();
      if (pin.length < 4) return;
      teclas = null;
      const id = await idDe();
      try { const a = await db.leer('alumnos/' + id); if (a?.nombre) saludar(id, a.nombre); else primeraVez(id); }
      catch { aviso('No se pudo entrar. Revisa tu internet.', true); pedirPin(); }
    };
    dibuja();
    marco(h('h1', {}, 'Tu número secreto'), puntos,
      h('div', { class: 'teclado' }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => h('button', { onclick: () => pulsa(String(n)) }, n)),
        h('span'), h('button', { onclick: () => pulsa('0') }, 0), h('button', { class: 'plano', 'aria-label': 'Borrar', onclick: () => pulsa('borra') }, icono('no'))));
    teclas = e => { if (e.target.matches?.('input')) return; if (/^\d$/.test(e.key)) pulsa(e.key); else if (e.key === 'Backspace') pulsa('borra'); };
  }
  function saludar(id, nombre) {
    marco(letra(nombre), h('h1', {}, `¡Hola, ${nombre}!`), h('button', { class: 'boton ancho verde', onclick: () => dentro(id, nombre) }, 'Entrar'), otro());
  }
  function primeraVez(id) {
    marco(h('div', { class: 'pin-visto' }, [...pin].map(x => h('b', {}, x))), h('h1', {}, '¿Primera vez? Recuerda este número'),
      h('button', { class: 'boton ancho verde', onclick: () => { suena('toque'); pedirNombre(id); } }, 'Sí, empezar'), otro());
  }
  function pedirNombre(id) {
    let nombre = '';
    const boton = h('button', { class: 'boton ancho', disabled: true }, 'Continuar');
    const campo = h('input', { class: 'campo enorme', maxlength: 30, placeholder: 'Tu nombre', 'aria-label': 'Tu nombre', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false',
      oninput: e => { nombre = e.target.value.trim().replace(/\s+/g, ' '); boton.disabled = !nombre; probarPalabra(nombre); } });
    const crear = async e => {
      e.preventDefault();
      if (!nombre || boton.disabled) return;
      boton.disabled = true;
      try {
        const ya = await db.leer('alumnos/' + id);
        if (ya?.nombre) { aviso('Ese número acaba de ocuparse. Elige otro.', true); return pedirPin(); }
        await db.poner('alumnos/' + id, { nombre, creado: db.ahora(), visto: db.ahora() });
        dentro(id, nombre);
      } catch { boton.disabled = false; aviso('No se guardó tu nombre. Revisa tu internet.', true); }
    };
    marco(h('h1', { lang: 'en' }, 'What’s your name?'), h('form', { onsubmit: crear }, campo, boton));
    campo.focus();
  }
  const oye = e => teclas?.(e);
  addEventListener('keydown', oye);
  pedirPin();
  return () => removeEventListener('keydown', oye);
}

/* ---------- Inicio: el camino ---------- */
export const visibles = l => lista(l.quizzes).filter(q => !q.oculto && q.preguntas?.length).sort(porOrden);
const estrellasDe = pct => pct == null ? 0 : pct >= 95 ? 3 : pct >= 75 ? 2 : pct >= 50 ? 1 : 0;
const tresEstrellas = n => h('span', { class: 'estrellas', role: 'img', 'aria-label': `${n} de 3 estrellas` }, [0, 1, 2].map(i => icono('estrella', i < n ? 'si' : '')));

export function logros(intentos) {
  const fin = intentos.filter(x => x.fin), mejor = {};
  let puntos = 0;
  for (const t of fin) { const R = resumen(t); puntos += Math.round(R.suma * 10); mejor[t.qid] = Math.max(mejor[t.qid] ?? 0, R.pct ?? 0); }
  const dias = new Set(fin.map(t => new Date(t.fin).toDateString())), d = new Date();
  let racha = 0;
  if (!dias.has(d.toDateString())) d.setDate(d.getDate() - 1);
  while (dias.has(d.toDateString())) { racha++; d.setDate(d.getDate() - 1); }
  return { puntos, racha, mejor, estrellas: Object.values(mejor).reduce((s, p) => s + estrellasDe(p), 0) };
}

function inicio(app, yo) {
  let L, I, yoVivo = null, abierto = null;
  const pinta = () => {
    if (L === undefined || I === undefined) return;
    const lecciones = lista(L).filter(x => !x.oculta).sort(porOrden), intentos = lista(I), G = logros(intentos), leidas = yoVivo?.guias || {};
    // El siguiente paso: la primera guía sin leer o el primer quiz sin terminar.
    const pasos = lecciones.flatMap((l, n) => [...(l.contenido ? [{ tipo: 'guia', l, n, k: 'g' + l.id, listo: leidas[l.id] }] : []),
      ...visibles(l).map(q => ({ tipo: 'quiz', l, n, q, k: q.id + l.id, listo: q.id in G.mejor }))]);
    const sig = pasos.find(p => !p.listo), hechos = pasos.filter(p => p.listo).length;
    const dato = (n, color, v, t) => h('div', { class: 'dato ' + color, title: `${v} ${t}`, role: 'img', 'aria-label': `${v} ${t}` }, icono(n), h('b', {}, v));
    const datos = () => [dato('llama', 'coral', G.racha, G.racha === 1 ? 'día seguido' : 'días seguidos'), dato('rayo', 'ambar', G.puntos, 'puntos'), dato('estrella', 'morado', G.estrellas, 'estrellas')];
    let vuelta = 0;
    llenar(app,
      h('header', { class: 'alto' }, h('div', { class: 'logo' }, h('img', { src: 'icono.svg', alt: '', width: 34, height: 34 }), h('span', {}, 'Hello')),
        h('button', { class: 'yo', 'aria-label': `Salir de la cuenta de ${yo.nombre}`, onclick: async () => {
          if (await confirmar('¿Salir?', 'Tu progreso queda guardado.', 'Salir')) { soltarPresencia?.(); soltarPresencia = null; sesion.alumno = null; ir(''); }
        } }, h('span', {}, yo.nombre), letra(yo.nombre))),
      h('main', { class: 'casa' },
        h('div', { class: 'datos' }, datos()),
        pasos.length ? h('div', { class: 'meta' }, h('div', { class: 'barra-p', 'aria-label': 'Progreso del curso', role: 'progressbar', 'aria-valuenow': hechos, 'aria-valuemax': pasos.length }, h('i', { style: { width: 100 * hechos / pasos.length + '%' } })), h('b', {}, `${hechos}/${pasos.length}`)) : null,
        h('div', { class: 'camino' }, lecciones.length ? lecciones.map((l, n) => {
          const mios = pasos.filter(p => p.l === l), color = COLORES[n % 6], listos = mios.filter(p => p.listo).length;
          return h('section', { class: 'unidad ' + color },
            h('div', { class: 'rotulo-u' }, h('h2', {}, l.titulo), h('b', { 'aria-label': `${listos} de ${mios.length} pasos` }, `${listos}/${mios.length}`)),
            h('ol', { class: 'nodos' }, mios.map(p => nodo(p, vuelta++)),
              mios.length ? h('li', { style: { '--dx': 0 } }, h('span', { class: 'nodo copa' + (listos === mios.length ? ' listo' : ''), title: 'Lección completa' }, icono('trofeo'))) : null));
        }) : h('div', { class: 'vacio' }, pieza('libro', 'verde', 'grande'), h('h2', {}, 'Aún no hay lecciones')))));

    function nodo(p, v) {
      const dx = [0, 1, 1.6, 1, 0, -1, -1.6, -1][v % 8], es = p === sig;
      const mios = p.q ? intentos.filter(x => x.qid === p.q.id).sort((a, b) => b.inicio - a.inicio) : [];
      const aMedias = mios[0] && !mios[0].fin, ultimo = mios.find(x => x.fin);
      const ver = abierto === p.k, rotulo = aMedias ? 'A medias' : es ? (hechos ? 'Sigue aquí' : 'Empieza') : null;
      return h('li', { style: { '--dx': dx }, class: (ver ? 'abierto' : '') + (aMedias ? ' a-medias' : '') },
        rotulo && !ver ? h('span', { class: 'empieza' }, rotulo) : null,
        h('button', { class: 'nodo' + (p.listo ? ' listo' : '') + (es ? ' sigue' : ''), 'aria-expanded': String(ver), 'aria-label': p.q ? p.q.titulo + (aMedias ? ', a medias' : '') : 'Guía de ' + p.l.titulo,
          onclick: () => { suena('toque'); abierto = ver ? null : p.k; pinta(); app.querySelector('.abierto')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, icono(p.tipo === 'guia' ? 'libro' : p.listo ? 'si' : 'estrella')),
        p.q && p.listo && !ver ? tresEstrellas(estrellasDe(G.mejor[p.q.id])) : null,
        ver ? h('div', { class: 'ficha-n' }, h('h3', {}, p.q ? p.q.titulo : 'Guía rápida'),
          p.q ? h('div', { class: 'fila' }, nivel(p.q.dificultad)) : null,
          h('a', { class: 'boton blanco ancho', href: p.q ? `#/quiz/${p.l.id}/${p.q.id}${p.listo && !aMedias ? '/nuevo' : ''}` : '#/leccion/' + p.l.id }, !p.q ? 'Ver guía' : aMedias ? 'Continuar' : p.listo ? 'Repetir' : 'Empezar'),
          ultimo ? h('a', { class: 'boton hueco-b ancho', href: '#/resultado/' + ultimo.id }, 'Mis respuestas') : null) : null);
    }
  };
  const s = [db.escuchar('lecciones', v => { L = v || {}; pinta(); }), db.escuchar('intentos/' + yo.id, v => { I = v || {}; pinta(); }),
    db.escuchar(`alumnos/${yo.id}/guias`, v => { yoVivo = { guias: v || {} }; pinta(); })];
  return () => s.forEach(f => f());
}

/* ---------- Guía: tarjetas que se pasan ---------- */
export function tarjetas(contenido, titulo) {
  const partes = [];
  for (const l of String(contenido || '').split('\n')) {
    if (/^## /.test(l)) partes.push({ t: l.slice(3), x: [] });
    else if (l.trim()) {
      if (!partes.length) partes.push({ t: titulo, x: [] });
      const p = partes.at(-1);
      // El texto que va justo debajo del título es su subtítulo explicativo.
      if (!p.sub && !p.x.length && !claseDe(l)) p.sub = l; else p.x.push(l);
    }
  }
  return partes;
}
// «{I|you|we|they} work»: todas las palabras que siguen la misma regla, juntas en la misma frase.
// Al tocar una, se oye la frase con ella; los demás grupos del mismo largo cambian a la vez.
const partir = s => String(s).split(/(\{[^{}]+\})/).filter(Boolean).map(x => x[0] === '{' ? { g: x.slice(1, -1).split('|').map(y => y.trim()) } : { t: x });
function conGrupos(texto, oir) {
  const P = partir(texto).map(x => x.g?.length === 1 ? { t: x.g[0] } : x), pr = P.filter(x => x.g).sort((a, b) => b.g.length - a.g.length)[0], caja = h('div', { class: 'juntas' + (oir ? ' oye' : ''), lang: 'en' });
  const con = i => P.map(x => x.t ?? (x.g.length === pr.g.length ? x.g[i] : x.g[0])).join('').replace(/\*/g, '');
  if (!pr) return null;
  const pinta = i => llenar(caja, P.map(x => x.t ? h('span', { html: enLinea(x.t).replace(/\*\*/g, '') })
    : x === pr ? h('span', { class: 'grupo' }, x.g.map((y, k) => h('button', { type: 'button', 'aria-pressed': String(k === i), 'aria-label': con(k), onclick: () => { pinta(k); caja.querySelectorAll('.grupo button')[k].focus({ preventScroll: true }); decir(con(k)); } }, y)))
    : h('mark', {}, x.g.length === pr.g.length ? x.g[i] : x.g.join(', '))),
    oir ? h('button', { type: 'button', class: 'oir', 'aria-label': 'Escuchar: ' + con(i), onclick: () => decir(con(i)) }, pieza('escuchar', 'celeste', 'chica')) : null);
  pinta(0);
  return caja;
}
const enLinea = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<mark>$1</mark>');
const liso = l => l.replace(/[{}]/g, '');
// Una frase en inglés que se oye; con {I|You} lleva juntas todas las que siguen la regla.
export const frase = l => /\{[^}]*\|/.test(l) ? conGrupos(l, true) : h('button', { type: 'button', class: 'frase-oir', lang: 'en', 'aria-label': 'Escuchar: ' + liso(l), onclick: () => decir(liso(l).replace(/\*/g, '')) }, pieza('escuchar', 'celeste', 'chica'), h('span', { html: enLinea(liso(l)) }));
export function tarjeta(p) {
  return h('article', { class: 'tarjeta' }, h('header', {}, h('h1', {}, p.t), p.sub ? h('p', { class: 'sub', html: enLinea(p.sub) }) : null), bloques(p.x).map(({ c, L: [l, ...mas] }) => GRAFICOS[c] ? GRAFICOS[c]([l, ...mas])
    : /^[->] .*\{[^}]*\|/.test(l) ? conGrupos(l.slice(2), l[0] === '>')
    : /^> /.test(l) ? frase(l.slice(2))
    : /^- /.test(l) ? h('div', { class: 'regla', html: enLinea(liso(l.slice(2))) }) : h('p', { html: enLinea(l) })));
}
function guia(app, yo, id) {
  let vivo = true, i = 0, teclas = null;
  const vista = emisor(yo.id, id, 'guia');
  db.leer('lecciones/' + id).then(l => {
    if (!vivo) return;
    if (!l || l.oculta) return ir('');
    const P = tarjetas(l.contenido, l.titulo);
    if (!P.length) return ir('');
    const dudas = []; // Una conversación por tarjeta, que sigue ahí al volver a ella.
    const duda = n => dudas[n] ??= caja({ leccion: l.titulo, guia: guiaTexto(l.contenido), tarjeta: guiaTexto([P[n].t, P[n].sub, ...P[n].x].filter(Boolean).join('\n')), alCambiar: C => { if (n === i) vista.pon({ duda: JSON.stringify(C.slice(-3)) }); } });
    const pinta = () => {
      vista.lee(i); dudas[i]?.avisar();
      const fin = i === P.length - 1;
      const seguir = () => { suena('toque'); if (!fin) { i++; return pinta(); } db.poner(`alumnos/${yo.id}/guias/${id}`, true); const q = visibles({ ...l })[0]; ir(q ? `quiz/${id}/${q.id}` : ''); };
      teclas = e => { if (e.target.matches('input')) return; if (e.key === 'ArrowRight') seguir(); if (e.key === 'ArrowLeft' && i) { i--; pinta(); } };
      llenar(app, h('div', { class: 'quiz' },
        h('header', { class: 'quiz-alto' }, h('a', { class: 'redondo', href: '#/', 'aria-label': 'Cerrar' }, icono('no')), h('div', { class: 'barra-p' }, h('i', { style: { width: 100 * (i + 1) / P.length + '%' } }))),
        h('main', { class: 'quiz-medio' }, h('div', {}, tarjeta(P[i]), hayIA ? duda(i).el : null)),
        h('footer', { class: 'quiz-bajo' }, i ? h('button', { class: 'boton blanco', 'aria-label': 'Anterior', onclick: () => { i--; pinta(); } }, icono('atras')) : h('span'), h('button', { class: 'boton' + (fin ? ' verde' : ''), onclick: seguir }, fin ? 'A practicar' : 'Continuar'))));
    };
    pinta();
  });
  const oye = e => teclas?.(e);
  addEventListener('keydown', oye);
  return () => { vivo = false; vista.soltar(); removeEventListener('keydown', oye); };
}

/* ---------- Quiz ---------- */
function quiz(app, yo, lid, qid, nuevo) {
  let vivo = true, vista = null;
  llenar(app, h('p', { class: 'cargando' }, 'Cargando…'));
  (async () => {
    const [l, I] = await Promise.all([db.leer('lecciones/' + lid), db.leer('intentos/' + yo.id)]);
    const q = l?.quizzes?.[qid];
    if (!vivo) return;
    if (!q?.preguntas?.length) { aviso('Ese quiz ya no está disponible.', true); return ir(''); }
    let t = nuevo ? null : lista(I).filter(x => x.qid === qid && !x.fin).sort((a, b) => b.inicio - a.inicio)[0];
    if (!t) {
      const id = nuevoId();
      t = { lid, qid, leccion: l.titulo, titulo: q.titulo, dificultad: q.dificultad || 'media', correccion: q.correccion || 'inmediata',
        inicio: db.ahora(), total: q.preguntas.length, semilla: Math.floor(Math.random() * 1e9), preguntas: JSON.stringify(q.preguntas) };
      await db.poner(`intentos/${yo.id}/${id}`, t);
      t.id = id;
    }
    if (!vivo) return;
    if (nuevo) history.replaceState(null, '', `#/quiz/${lid}/${qid}`);
    db.poner(`alumnos/${yo.id}/vivo`, t.id);
    vista = emisor(yo.id, lid, qid, t.id);
    jugar(app, yo, t, lista(I), vista);
  })();
  return () => { vivo = false; vista?.soltar(); db.quitar(`alumnos/${yo.id}/vivo`); };
}

/* ---------- Respuestas: cuadros que se tocan. También lo usa el profesor ---------- */
const elegidas = {};
export const elegir = (tid, i) => { elegidas[tid] = i; };
export function respuestas(t, { alCalificar } = {}) {
  const preguntas = JSON.parse(t.preguntas || '[]'), notas = preguntas.map((_, i) => t.res?.['q' + i]);
  const caja = h('div', { class: 'respuestas' });
  const inicial = () => { const b = e => notas.findIndex(x => estadoDe(x) === e); return [alCalificar ? b('revisar') : -1, b('mal'), b('medio'), 0].find(x => x >= 0); };
  const pinta = () => {
    const i = elegidas[t.id] ??= inicial(), p = preguntas[i], x = notas[i], e = estadoDe(x), r = x ? JSON.parse(x.r) : null;
    llenar(caja, cuadros(notas, { elegido: i, alTocar: k => { suena('toque'); elegidas[t.id] = k; pinta(); } }),
      h('article', { class: 'detalle-r ' + e }, h('h3', {}, p.enunciado),
        h('div', { class: 'compara' },
          h('div', { class: 'dijo ' + e }, h('span', {}, SIGNO[e] ? icono(SIGNO[e]) : null, p.tipo === 'abierta' && typeof x?.n === 'number' ? `${Math.round(x.n * 100)} %` : DICE[e][0].toUpperCase() + DICE[e].slice(1)), h('p', { lang: 'en' }, x ? enTexto(p, r) : 'Sin respuesta')),
          x && e !== 'bien' && (x.arreglo || p.tipo !== 'abierta') ? h('div', { class: 'dijo bien' }, h('span', {}, icono('si'), x.arreglo ? 'Corregido' : 'Correcto'), h('p', { lang: 'en' }, x.arreglo || solucion(p))) : null),
        p.explicacion && x && !x.nota && !x.porque && e !== 'bien' ? h('p', { class: 'nota' }, p.explicacion) : null,
        x?.textos ? h('div', { class: 'intentos-t', role: 'group', 'aria-label': 'Textos entregados' }, lista(x.textos).map(z => h('details', { class: z.pct > 90 && !z.repetido ? 'bien' : 'mal' }, h('summary', {}, z.repetido ? 'Repetida' : z.pct + ' %'), h('p', { lang: 'en' }, z.t)))) : null,
        x?.porque ? h('div', { class: 'regla-ia' }, h('h2', {}, x.regla), h('p', {}, x.porque), x.repaso?.hechas ? h('p', { class: 'patron' }, icono(x.repaso.listo ? 'si' : 'espera'), h('span', {}, `${x.repaso.hechas} de práctica`)) : null) : null,
        x?.nota ? h('div', { class: 'comentario' }, pieza('abierta', 'ambar', 'chica'), h('p', {}, x.nota)) : null,
        alCalificar && (p.tipo === 'abierta' || x?.ia) && x ? alCalificar(i, x) : null));
  };
  pinta();
  return caja;
}

let celebrado = null;
function resultado(app, yo, tid) {
  let repasado = false;
  return db.escuchar(`intentos/${yo.id}/${tid}`, t => {
    if (!t) return ir('');
    t.id = tid;
    if (t.fin && !repasado) { repasado = true; JSON.parse(t.preguntas).forEach((p, i) => { if (t.res?.['q' + i]) revisarAlFinal(`intentos/${yo.id}/${tid}`, i, p, t.res['q' + i]); }); }
    const R = resumen(t), reciente = t.fin && db.ahora() - t.fin < 6000 && celebrado !== tid, n = estrellasDe(R.pct);
    const modulo = (color, titulo, valor, ic) => h('div', { class: 'modulo ' + color, role: 'img', 'aria-label': `${titulo}: ${valor}` }, icono(ic), h('b', {}, valor));
    llenar(app, h('main', { class: 'resultado' },
      h('div', { class: 'gran-estrellas' + (reciente ? ' anima' : ''), role: 'img', 'aria-label': `${n} de 3 estrellas` }, [0, 1, 2].map(i => icono('estrella', i < n ? 'si' : ''))),
      h('h1', {}, R.pct == null ? '¡Enviado!' : R.pct >= 95 ? '¡Perfecto!' : R.pct >= 75 ? '¡Muy bien!' : R.pct >= 50 ? '¡Vas bien!' : 'Sigue practicando'),
      h('div', { class: 'modulos' }, modulo('ambar', 'Puntos', `+${Math.round(R.suma * 10)}`, 'rayo'), modulo('verde', 'Aciertos', R.pct == null ? '–' : R.pct + ' %', 'si'), modulo('celeste', 'Tiempo', duracion((t.fin || db.ahora()) - t.inicio), 'espera')),
      h('div', { class: 'dos-botones' }, h('a', { class: 'boton blanco', href: `#/quiz/${t.lid}/${t.qid}/nuevo` }, 'Repetir'), h('a', { class: 'boton verde', href: '#/' }, 'Continuar')),
      respuestas(t)));
    if (reciente) { celebrado = tid; suena('fin'); if (n) confeti(); }
  });
}
