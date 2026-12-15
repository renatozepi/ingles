import { db, enLaNube } from './datos.js';
import { h, llenar, lista, porOrden, nuevoId, copia, cuando, duracion, aviso, confirmar, dialogo } from './util.js';
import { FORMATOS, COMPLEJIDAD, DIFICULTAD, validar, solucion, resumen, calificar } from './preguntas.js';
import { montarPregunta } from './pregunta-ui.js';
import { icono, pieza, suena } from './arte.js';
import { tira, cuadros, SIGNO } from './cuerda.js';
import { respuestas, elegir, letra, nivel, tarjetas, tarjeta, COLORES } from './alumno.js';
import { ir, dejarDeSerProfesor } from './app.js';

const P = '#/profesor/';
const redondo = (ic, nombre, onclick, extra = {}) => h('button', { type: 'button', class: 'redondo ' + (extra.clase || ''), 'aria-label': nombre, title: nombre, disabled: extra.disabled, onclick }, icono(ic));
const volver = (a, nombre, clase = '') => h('a', { class: 'redondo ' + clase, href: P + a, 'aria-label': nombre, title: nombre }, icono('atras'));
const pct = (a, n) => Math.round(100 * a / n);

export function montar(app, ruta) {
  const enLecciones = ['lecciones', 'leccion', 'quiz'].includes(ruta[0]);
  const cuerpo = h('main', { class: 'despacho' });
  const enlace = (a, ic, texto, activo) => h('a', { href: P + a, 'aria-current': activo ? 'page' : null }, icono(ic), texto);
  llenar(app, h('div', { class: 'profesor' },
    h('header', { class: 'mando' },
      h('div', { class: 'logo' }, h('img', { src: 'icono.svg', alt: '', width: 34, height: 34 }), h('span', {}, 'Hello')),
      h('nav', { 'aria-label': 'Secciones' }, enlace('alumnos', 'gente', 'Alumnos', !enLecciones), enlace('lecciones', 'libro', 'Lecciones', enLecciones)),
      redondo('salir', 'Salir de la vista de profesor', dejarDeSerProfesor)),
    enLaNube ? null : h('p', { class: 'sin-nube' }, 'Base de datos sin conectar: todo se guarda solo en este navegador.'),
    cuerpo));
  if (ruta[0] === 'lecciones') return lecciones(cuerpo);
  if (ruta[0] === 'leccion') return leccion(cuerpo, ruta[1]);
  if (ruta[0] === 'quiz') return quiz(cuerpo, ruta[1], ruta[2]);
  return alumnos(cuerpo, ruta[1], ruta[2]);
}

/* ---------- Alumnos ---------- */
function alumnos(el, aid, tid) {
  let A, I, sueltaI = null, elegido = null;
  const lado = h('section', { class: 'lado', 'aria-label': 'Alumnos' }), detalle = h('section', { class: 'detalle' });
  el.classList.add('doble');
  if (aid) el.classList.add('con-detalle');
  llenar(el, lado, detalle);

  const orden = () => lista(A).filter(a => a.nombre).sort((a, b) => (!!b.enLinea - !!a.enLinea) || (b.visto || 0) - (a.visto || 0));
  const copiar = async (texto, ok) => { await navigator.clipboard.writeText(texto); aviso(ok); };
  const base = location.origin + location.pathname;
  const seguir = id => {
    if (id === elegido) return;
    sueltaI?.(); sueltaD?.(); elegido = id; I = undefined; D = null;
    if (!id) return;
    sueltaI = db.escuchar('intentos/' + id, v => { I = v || {}; if (D) pintaVivo(false); pintaDetalle(); });
    sueltaD = db.escuchar('directo/' + id, llegaVivo);
  };
  const foto = a => h('span', { class: 'foto' + (a.enLinea ? ' viva' : ''), title: a.enLinea ? 'Conectado' : a.visto ? 'Entró ' + cuando(a.visto) : '' }, letra(a.nombre));
  function pintaLado() {
    const v = orden();
    llenar(lado, v.length ? h('ul', { class: 'gente' }, v.map(a => h('li', {}, h('a', { href: `${P}alumnos/${a.id}`, 'aria-current': a.id === elegido ? 'true' : null }, foto(a), a.nombre, a.enLinea && a.vivo ? h('span', { class: 'en-vivo' }, 'En vivo') : null)))) : null,
      h('button', { class: 'boton blanco ancho', onclick: () => copiar(base, 'Enlace copiado') }, icono('enlace'), v.length ? 'Copiar enlace' : 'Invitar alumnos'));
  }
  // No se repinta mientras se escribe un comentario, para no borrarlo.
  const ocupado = () => detalle.contains(document.activeElement) && document.activeElement.matches('input,textarea');
  function pintaDetalle() {
    if (A === undefined || ocupado()) return;
    const a = A?.[elegido];
    if (!a?.nombre) return llenar(detalle, h('div', { class: 'vacio' }, pieza('gente', 'verde', 'grande'), h('h2', {}, 'Aquí verás a tus alumnos')));
    if (I === undefined) return;
    const todos = lista(I).map(t => ({ ...t, R: resumen(t) })).sort((x, y) => y.inicio - x.inicio);
    const vivo = a.enLinea && D && todos.some(t => t.id === D.t && !t.fin);
    if (tid) {
      const t = todos.find(x => x.id === tid);
      return llenar(detalle, h('div', { class: 'fila' }, volver('alumnos/' + elegido, 'Volver'), h('h1', {}, t ? t.titulo : 'Ese intento ya no existe')),
        vivo && D.t === tid ? caja : null,
        t ? respuestas(t, { alCalificar: (i, x) => calificador(elegido, t.id, i, x) }) : null);
    }
    const conNota = todos.filter(t => t.fin && t.R.pct != null);
    const prom = conNota.length ? Math.round(conNota.reduce((s, t) => s + t.R.pct, 0) / conNota.length) : null;
    const pend = todos.filter(t => t.R.porRevisar && t.fin);
    const modulo = (color, ic, v, que) => h('div', { class: 'modulo ' + color, role: 'img', 'aria-label': `${que}: ${v}`, title: que }, icono(ic), h('b', {}, v));
    llenar(detalle,
      h('div', { class: 'fila entre' }, h('div', { class: 'quien' }, volver('alumnos', 'Todos los alumnos', 'solo-movil'), foto(a), h('h1', {}, a.nombre)),
        h('div', { class: 'fila' }, redondo('enlace', 'Copiar su enlace de acceso', () => copiar(`${base}#/entrar/${elegido}`, 'Acceso copiado')),
          redondo('basura', 'Eliminar alumno', async () => {
            if (!await confirmar(`¿Eliminar a ${a.nombre}?`, 'Se borra todo su historial. No se puede recuperar.', 'Eliminar')) return;
            await db.quitar('intentos/' + elegido); await db.quitar('directo/' + elegido); await db.quitar('alumnos/' + elegido); aviso('Eliminado'); ir('profesor/alumnos');
          }, { clase: 'rojo' }))),
      vivo ? caja : null,
      pend.length ? h('a', { class: 'boton ancho', href: `${P}alumnos/${elegido}/${pend[0].id}` }, icono('abierta'), `Calificar ${pend.length === 1 ? 'una redacción' : pend.length + ' redacciones'}`) : null,
      todos.length ? h('div', { class: 'modulos' }, modulo('verde', 'si', prom == null ? '–' : prom + ' %', 'Promedio'), modulo('morado', 'trofeo', todos.filter(t => t.fin).length, 'Quizzes terminados'),
        modulo('celeste', 'espera', duracion(todos.filter(t => t.fin).reduce((s, t) => s + t.fin - t.inicio, 0)), 'Tiempo total')) : h('div', { class: 'vacio' }, pieza('espera', 'celeste', 'grande'), h('h2', {}, 'Aún no hace ningún quiz')),
      destrezas(todos),
      todos.length ? h('div', { class: 'historial' }, todos.map(t => h('a', { href: `${P}alumnos/${elegido}/${t.id}`, title: t.fin ? cuando(t.fin) : 'Sin terminar' }, pieza(t.fin ? 'trofeo' : 'espera', t.fin ? 'ambar' : 'celeste', 'chica'), h('span', {}, t.titulo), tira(t.R.notas), h('b', {}, t.fin && t.R.pct != null ? t.R.pct + ' %' : '…')))) : null);
  }
  // La pregunta que tiene delante el alumno, tal como la ve y según la va respondiendo.
  const caja = h('section', { class: 'vivo', 'aria-label': 'En vivo' });
  let D = null, sueltaD = null, reloj = null;
  const FASE = { quiz: i => `Pregunta ${i + 1}`, practica: () => 'Práctica', historia: () => 'Historia nueva' };
  function pintaVivo(escribe) {
    const t = I?.[D.t], p = JSON.parse(D.p), r = D.r == null ? null : JSON.parse(D.r), vale = solucion(p);
    const m = montarPregunta(p, { semilla: D.s, respuesta: r });
    if (D.e) m.marcar(typeof D.n === 'number' ? D.n : null);
    m.el.setAttribute('inert', '');
    const marca = D.e ? h('span', { class: 'sello ' + D.e }, icono(SIGNO[D.e]), D.pct || { bien: 'Bien', medio: 'A medias', mal: 'Mal', revisar: 'Enviado' }[D.e]) : h('span', { class: 'sello escribe', hidden: !escribe }, icono('escrita'), 'Respondiendo');
    llenar(caja, h('div', { class: 'fila entre' }, h('h2', {}, tid ? 'En vivo' : t?.titulo || 'En vivo'), marca),
      tid || !t ? null : cuadros(resumen(t).notas, { actual: D.i, alTocar: i => { elegir(D.t, i); ir(`profesor/alumnos/${elegido}/${D.t}`); } }),
      h('div', { class: 'vivo-hoja' }, h('div', { class: 'fila entre' }, h('h3', {}, pieza(p.tipo, 'morado', 'chica'), FASE[D.fase](D.i)),
        D.racha == null ? null : h('div', { class: 'racha chica', role: 'img', 'aria-label': `${D.racha} de 3 seguidas` }, [0, 1, 2].map(j => h('b', { class: j < D.racha ? 'si' : '' }, icono('si'))))), m.el),
      D.regla ? h('p', { class: 'patron' }, icono('chispa'), h('span', {}, D.regla)) : null,
      vale ? h('p', { class: 'vale', lang: 'en' }, icono('si'), h('span', {}, vale)) : null);
    for (const x of caja.querySelectorAll('textarea')) { x.style.height = 'auto'; x.style.height = x.scrollHeight + 4 + 'px'; }
    clearTimeout(reloj);
    if (escribe) reloj = setTimeout(() => { const x = caja.querySelector('.escribe'); if (x) x.hidden = true; }, 2000);
  }
  function llegaVivo(v) {
    const antes = D;
    D = v?.p ? v : null;
    if (!D) return antes && pintaDetalle();
    pintaVivo(!!antes && antes.p === D.p && antes.r !== D.r);
    if (!antes || antes.t !== D.t) pintaDetalle();
    // Recién puesta en la página ya se puede medir el alto del texto.
    if (!antes) pintaVivo(false);
  }
  const s = db.escuchar('alumnos', v => {
    A = v || {};
    if (aid) seguir(aid);
    else if (!elegido && matchMedia('(min-width: 800px)').matches) seguir(orden()[0]?.id || null);
    pintaLado(); pintaDetalle();
  });
  return () => { s(); sueltaI?.(); sueltaD?.(); clearTimeout(reloj); };
}

// En qué acierta y en qué falla, de lo más flojo a lo más fuerte.
let corte = 'tipo';
function destrezas(intentos) {
  const caja = h('section', { class: 'detalle' });
  const pinta = () => {
    const nombres = corte === 'tipo' ? FORMATOS : COMPLEJIDAD, s = {};
    for (const t of intentos) JSON.parse(t.preguntas).forEach((p, i) => {
      const n = t.res?.['q' + i]?.n;
      if (typeof n !== 'number' || !nombres[p[corte]]) return;
      (s[p[corte]] ??= [0, 0])[0] += n; s[p[corte]][1]++;
    });
    const filas = Object.entries(s).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]);
    if (!filas.length) return llenar(caja);
    const IC = { recordar: 'repetir', comprender: 'ojo', aplicar: 'escrita', analizar: 'corregir', crear: 'chispa' };
    llenar(caja, segmentos({ tipo: 'Por formato', complejidad: 'Por complejidad' }, corte, v => { corte = v; pinta(); }),
      h('div', { class: 'bloques' }, filas.map(([k, [a, n]]) => h('div', { class: 'bloque', title: `${Math.round(a * 10) / 10} de ${n} preguntas` }, pieza(IC[k] || k, 'morado', 'chica'), h('span', {}, nombres[k].nombre), h('b', {}, pct(a, n) + ' %'), h('div', { class: 'barra-p' }, h('i', { style: { width: pct(a, n) + '%' } }))))));
  };
  pinta();
  return caja;
}

function calificador(aid, tid, i, x) {
  const nota = h('textarea', { class: 'campo', rows: 2, value: x.nota || '', placeholder: 'Comentario', 'aria-label': 'Comentario para el alumno' });
  const poner = async n => {
    document.activeElement?.blur(); suena('bien');
    await db.unir(`intentos/${aid}/${tid}/res/q${i}`, { n, nota: nota.value.trim() || null, mano: true, ok: n > .9 });
    aviso('Calificado');
  };
  return h('div', { class: 'calificar' }, nota, h('div', { class: 'notas-b' }, [[0, 'Flojo'], [.5, 'Regular'], [.75, 'Bien'], [1, 'Excelente']].map(([n, t]) => h('button', { 'aria-pressed': String(x.n === n), title: n * 100 + ' %', onclick: () => poner(n) }, t))));
}

/* ---------- Lecciones ---------- */
const listaQuizzes = (l, crear) => h('div', { class: 'quizzes' }, lista(l.quizzes).sort(porOrden).map(x =>
  h('a', { href: `${P}quiz/${l.id}/${x.id}` }, pieza('estrella', '', 'chica'), h('span', {}, x.titulo), x.oculto ? h('span', { class: 'sello' }, 'Borrador') : nivel(x.dificultad))),
  h('button', { class: 'nuevo', onclick: crear }, icono('mas'), 'Quiz'));
const crearQuiz = async l => {
  const q = nuevoId();
  await db.poner(`lecciones/${l.id}/quizzes/${q}`, { titulo: 'Quiz nuevo', dificultad: 'media', correccion: 'inmediata', oculto: true, orden: lista(l.quizzes).length, creado: db.ahora(), preguntas: [] });
  ir(`profesor/quiz/${l.id}/${q}`);
};

function lecciones(el) {
  return db.escuchar('lecciones', v => {
    const L = lista(v).sort(porOrden);
    const mover = async (i, d) => {
      const n = [...L]; [n[i], n[i + d]] = [n[i + d], n[i]];
      await db.unir('lecciones', Object.fromEntries(n.map((l, k) => [l.id + '/orden', k])));
    };
    llenar(el,
      h('div', { class: 'fila entre' }, h('h1', {}, 'Lecciones'), h('div', { class: 'fila' },
        h('button', { class: 'boton blanco', onclick: () => pedir(L) }, icono('chispa'), 'Pedir a Claude'),
        h('button', { class: 'boton', onclick: async () => {
          const id = nuevoId();
          await db.poner('lecciones/' + id, { titulo: 'Lección nueva', descripcion: '', contenido: '', oculta: true, orden: L.length, creado: db.ahora() });
          ir('profesor/leccion/' + id);
        } }, icono('mas'), 'Lección'))),
      L.length ? h('div', { class: 'indice' }, L.map((l, i) => h('section', { class: 'mod-l ' + COLORES[i % 6] },
        h('header', {}, h('a', { href: P + 'leccion/' + l.id }, h('span', { class: 'numero' }, i + 1), l.titulo), l.oculta ? h('span', { class: 'sello' }, 'Borrador') : null,
          h('div', { class: 'herramientas' }, redondo('arriba', `Subir ${l.titulo}`, () => mover(i, -1), { disabled: !i }), redondo('abajo', `Bajar ${l.titulo}`, () => mover(i, 1), { disabled: i === L.length - 1 }))),
        listaQuizzes(l, () => crearQuiz(l))))) : h('div', { class: 'vacio' }, pieza('libro', 'verde', 'grande'), h('h2', {}, 'Crea tu primera lección')));
  });
}

const rotulo = (texto, campo) => h('label', { class: 'rotulo' }, h('span', {}, texto), campo);
const segmentos = (opciones, valor, cambio, nombre) => {
  const caja = h('div', { class: 'segmentos', role: 'group', 'aria-label': nombre });
  const pinta = v => llenar(caja, Object.entries(opciones).map(([k, x]) => h('button', { type: 'button', 'aria-pressed': String(k === v), title: x.pista, onclick: () => { pinta(k); cambio(k); } }, x.nombre || x)));
  pinta(valor);
  return caja;
};

// Avisa antes de perder cambios sin guardar.
function guardia() {
  let sucio = false;
  const f = e => { if (sucio) e.preventDefault(); };
  const g = e => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!sucio || !a) return;
    e.preventDefault(); e.stopPropagation();
    confirmar('Tienes cambios sin guardar', 'Si sales ahora, se pierden.', 'Salir sin guardar').then(si => { if (si) { sucio = false; location.hash = a.getAttribute('href'); } });
  };
  addEventListener('beforeunload', f); document.addEventListener('click', g, true);
  return { tocar: () => { sucio = true; }, limpio: () => { sucio = false; }, soltar: () => { removeEventListener('beforeunload', f); document.removeEventListener('click', g, true); } };
}

function leccion(el, id) {
  const G = guardia();
  let vivo = true, suelta = () => {};
  db.leer('lecciones/' + id).then(l => {
    if (!vivo) return;
    if (!l) return ir('profesor/lecciones');
    const t = { titulo: l.titulo, contenido: l.contenido || '', oculta: !!l.oculta };
    const c = (k, extra = {}) => h(extra.rows ? 'textarea' : 'input', { class: 'campo', value: t[k], oninput: e => { t[k] = e.target.value; G.tocar(); }, ...extra });
    const guardar = async () => {
      if (!t.titulo.trim()) return aviso('Falta el título', true);
      await db.unir('lecciones/' + id, t); G.limpio(); aviso('Guardado');
    };
    const ver = () => {
      const T = tarjetas(t.contenido, t.titulo); let i = 0;
      if (!T.length) return aviso('Escribe primero la guía', true);
      const caja = h('div'); dialogo(caja, 'ancho');
      const pinta = () => llenar(caja, tarjeta(T[i]), h('div', { class: 'fila entre' }, redondo('atras', 'Anterior', () => { i--; pinta(); }, { disabled: !i }), h('b', {}, `${i + 1}/${T.length}`), redondo('adelante', 'Siguiente', () => { i++; pinta(); }, { disabled: i === T.length - 1 })));
      pinta();
    };
    const quizzes = h('div', {});
    llenar(el,
      h('div', { class: 'fila' }, volver('lecciones', 'Todas las lecciones'), h('h1', {}, l.titulo)),
      h('div', { class: 'editor' },
        h('section', {}, quizzes,
          rotulo('Título', c('titulo', { maxlength: 60 })),
          rotulo('Guía', c('contenido', { rows: 14, placeholder: '## Título de la tarjeta\nSubtítulo que explica por qué\n> {I|You|We|They} work every day.\n- Una regla' }))),
        h('section', { class: 'aparte' },
          h('label', { class: 'interruptor' }, 'Visible', h('input', { type: 'checkbox', checked: !t.oculta, onchange: e => { t.oculta = !e.target.checked; G.tocar(); } })),
          h('button', { class: 'boton ancho', onclick: guardar }, 'Guardar'),
          h('button', { class: 'boton blanco ancho', onclick: ver }, icono('ojo'), 'Ver tarjetas'),
          h('button', { class: 'boton blanco ancho', onclick: async () => pedir([{ ...await db.leer('lecciones/' + id), id }], id) }, icono('chispa'), 'Pedir a Claude'),
          redondo('basura', 'Eliminar lección', async () => {
            if (await confirmar(`¿Eliminar «${l.titulo}»?`, 'Se borra con todos sus quizzes.', 'Eliminar')) { G.limpio(); await db.quitar('lecciones/' + id); ir('profesor/lecciones'); }
          }, { clase: 'rojo' }))));
    quizzes.className = 'verde';
    suelta = db.escuchar('lecciones/' + id, v => { if (v) llenar(quizzes, listaQuizzes({ ...v, id }, () => { G.limpio(); crearQuiz({ ...v, id }); })); });
  });
  return () => { vivo = false; suelta(); G.soltar(); };
}

/* ---------- Pedir a Claude ---------- */
function pedir(L, lid) {
  if (!L.length) return aviso('Crea primero una lección', true);
  const o = { leccion: lid || L[0].id, tema: '', n: 10, dificultad: 'media', formatos: new Set(), complejidad: new Set() };
  const texto = () => {
    const f = [...o.formatos].map(k => FORMATOS[k].nombre.toLowerCase()), c = [...o.complejidad].map(k => COMPLEJIDAD[k].nombre.toLowerCase());
    return `Crea en mi página de inglés (Hello) un quiz de ${o.n} preguntas con dificultad ${DIFICULTAD[o.dificultad].toLowerCase()} sobre ${o.tema}, en la lección «${L.find(x => x.id === o.leccion).titulo}». Formatos: ${f.length ? f.join(', ') : 'variados'}. Complejidad: ${c.length ? c.join(', ') : 'variada'}.`;
  };
  const marcar = (set, k) => h('input', { type: 'checkbox', onchange: e => { suena('toque'); e.target.checked ? set.add(k) : set.delete(k); } });
  const n = h('b', {}, o.n), suma = d => { o.n = Math.min(40, Math.max(1, o.n + d)); n.textContent = o.n; suena('toque'); };
  const tema = h('input', { class: 'campo enorme', placeholder: 'Tema del quiz', 'aria-label': 'Tema del quiz', oninput: e => { o.tema = e.target.value.trim(); } });
  const d = dialogo(h('div', {}, tema,
    L.length > 1 ? h('select', { class: 'campo', 'aria-label': 'Lección', onchange: e => { o.leccion = e.target.value; } }, L.map(l => h('option', { value: l.id }, l.titulo))) : null,
    h('div', { class: 'tres' }, h('div', { class: 'contador', role: 'group', 'aria-label': 'Número de preguntas' }, redondo('mitad', 'Menos preguntas', () => suma(-1)), n, redondo('mas', 'Más preguntas', () => suma(1))), segmentos(DIFICULTAD, o.dificultad, v => { o.dificultad = v; }, 'Dificultad')),
    h('div', { class: 'formatos' }, Object.entries(FORMATOS).map(([k, v], i) => h('label', { title: v.pista }, marcar(o.formatos, k), pieza(k, COLORES[i % 6]), v.nombre))),
    h('div', { class: 'fila chips' }, Object.entries(COMPLEJIDAD).map(([k, v]) => h('label', { title: v.pista }, marcar(o.complejidad, k), h('span', {}, v.nombre)))),
    h('button', { class: 'boton ancho', onclick: async () => { if (!o.tema) { aviso('Escribe el tema', true); return tema.focus(); } await navigator.clipboard.writeText(texto()); d.close(); aviso('Copiado. Pégalo en Claude Code'); } }, icono('copiar'), 'Copiar pedido')), 'ancho');
}

/* ---------- Editor de quiz ---------- */
const PLANTILLA = {
  opcion: { opciones: ['', '', ''], correcta: 0 }, varias: { opciones: ['', '', '', ''], correctas: [] }, vf: { correcta: true },
  escrita: { respuestas: [] }, completar: { frase: '' }, banco: { frase: '', distractores: [] }, ordenar: { frase: '' },
  clasificar: { casillas: [{ nombre: '', items: [] }, { nombre: '', items: [] }] }, emparejar: { pares: [['', ''], ['', ''], ['', '']] },
  corregir: { frase: '' }, escuchar: { audio: '' }, abierta: { minPalabras: 30 },
};

function quiz(el, lid, qid) {
  const G = guardia();
  let vivo = true;
  db.leer('lecciones/' + lid).then(l => {
    if (!vivo) return;
    const q = l?.quizzes?.[qid];
    if (!q) return ir('profesor/lecciones');
    q.preguntas ??= []; q.correccion ??= 'inmediata'; q.dificultad ??= 'media';
    let abierta = -1;
    const listaP = h('ol', { class: 'preguntas' });

    const guardar = async () => {
      if (!q.titulo.trim()) return aviso('Falta el título', true);
      const mala = q.preguntas.findIndex(p => validar(p).length);
      if (mala >= 0 && !q.oculto) { abierta = mala; pinta(); aviso(`Revisa la pregunta ${mala + 1}: ${validar(q.preguntas[mala])[0]}`, true); return; }
      await db.unir(`lecciones/${lid}/quizzes/${qid}`, q); G.limpio(); aviso('Guardado');
    };
    const pinta = () => {
      llenar(listaP, ...q.preguntas.map((p, i) => {
        const e = validar(p);
        const abre = h('button', { class: 'abre', 'aria-expanded': String(abierta === i), 'aria-label': `Pregunta ${i + 1}: ${FORMATOS[p.tipo].nombre}`, onclick: () => { abierta = abierta === i ? -1 : i; pinta(); } },
          pieza(p.tipo, COLORES[Object.keys(FORMATOS).indexOf(p.tipo) % 6], 'chica'), h('span', { lang: 'en' }, vista(p)), e.length ? h('span', { class: 'sello mal' }, 'Incompleta') : null);
        return h('li', {}, abre, abierta === i ? editarPregunta(p, i) : null);
      }));
    };
    const toca = () => G.tocar();

    function editarPregunta(p, i) {
      const errores = h('p', { class: 'problema' });
      const rev = () => { errores.textContent = validar(p).join('. '); };
      const cambia = () => { toca(); rev(); };
      const c = (k, extra = {}) => h(extra.rows ? 'textarea' : 'input', { class: 'campo', value: p[k] ?? '', oninput: e => { p[k] = extra.type === 'number' ? +e.target.value || 0 : e.target.value; cambia(); }, ...extra });
      const comas = (obj, k, extra = {}) => h('input', { class: 'campo', lang: 'en', value: (obj[k] || []).join(', '), oninput: e => { obj[k] = e.target.value.split(',').map(s => s.trim()).filter(Boolean); cambia(); }, ...extra });
      const filas = (arr, dibuja, nueva, texto, min) => {
        const caja = h('div', { class: 'filas' });
        const re = () => { llenar(caja, ...arr.map((x, k) => h('div', { class: 'fila-e' }, dibuja(x, k), redondo('no', 'Quitar', () => { quitar(k); re(); cambia(); }, { disabled: arr.length <= min }))),
          redondo('mas', texto, () => { arr.push(nueva()); re(); cambia(); })); };
        const quitar = k => {
          arr.splice(k, 1);
          if (p.tipo === 'opcion') p.correcta = p.correcta === k ? 0 : p.correcta > k ? p.correcta - 1 : p.correcta;
          if (p.tipo === 'varias') p.correctas = p.correctas.filter(x => x !== k).map(x => x > k ? x - 1 : x);
        };
        re(); return caja;
      };
      const T = {
        opcion: () => filas(p.opciones, (o, k) => [h('input', { type: 'radio', name: 'ok' + i, checked: p.correcta === k, 'aria-label': 'Es la correcta', onchange: () => { p.correcta = k; cambia(); } }), h('input', { class: 'campo', lang: 'en', value: o, 'aria-label': `Opción ${k + 1}`, oninput: e => { p.opciones[k] = e.target.value; cambia(); } })], () => '', 'Añadir opción', 2),
        varias: () => { p.correctas ??= []; return filas(p.opciones, (o, k) => [h('input', { type: 'checkbox', checked: p.correctas.includes(k), 'aria-label': 'Es correcta', onchange: e => { p.correctas = e.target.checked ? [...p.correctas, k].sort() : p.correctas.filter(x => x !== k); cambia(); } }), h('input', { class: 'campo', lang: 'en', value: o, 'aria-label': `Opción ${k + 1}`, oninput: e => { p.opciones[k] = e.target.value; cambia(); } })], () => '', 'Añadir opción', 3); },
        vf: () => segmentos({ si: 'Verdadero', no: 'Falso' }, p.correcta ? 'si' : 'no', v => { p.correcta = v === 'si'; cambia(); }, 'Respuesta'),
        escrita: () => rotulo('Respuestas aceptadas', comas(p, 'respuestas', { placeholder: 'Do you speak English?, You speak English?' })),
        completar: () => rotulo('Frase con huecos', c('frase', { rows: 2, lang: 'en', placeholder: 'She [goes] to school. He [does not|doesn\'t] run.' })),
        banco: () => [rotulo('Frase con huecos', c('frase', { rows: 2, lang: 'en', placeholder: 'She [goes] to [school].' })), rotulo('Palabras de más', comas(p, 'distractores', { placeholder: 'go, going' }))],
        ordenar: () => [rotulo('Frase ya ordenada', c('frase', { lang: 'en' })), rotulo('Palabras de más', comas(p, 'distractores', { placeholder: 'go, going' }))],
        clasificar: () => filas(p.casillas, x => [h('input', { class: 'campo corto', value: x.nombre, placeholder: 'Nombre de la casilla', 'aria-label': 'Nombre de la casilla', oninput: e => { x.nombre = e.target.value; cambia(); } }), comas(x, 'items', { placeholder: 'Palabras, separadas con comas', 'aria-label': 'Palabras de la casilla' })], () => ({ nombre: '', items: [] }), 'Añadir casilla', 2),
        emparejar: () => filas(p.pares, x => [0, 1].map(k => h('input', { class: 'campo', value: x[k], placeholder: k ? 'Pareja' : 'Palabra', 'aria-label': k ? 'Pareja' : 'Palabra', oninput: e => { x[k] = e.target.value; cambia(); } })), () => ['', ''], 'Añadir pareja', 2),
        corregir: () => rotulo('Frase con el error', c('frase', { lang: 'en', placeholder: 'She [go>goes] to school.' })),
        escuchar: () => rotulo('Frase que se escucha', c('audio', { lang: 'en' })),
        abierta: () => [rotulo('Mínimo de palabras', c('minPalabras', { type: 'number', min: 0 })), rotulo('Texto de ejemplo', c('modelo', { rows: 3, lang: 'en' }))],
      };
      rev();
      return h('div', { class: 'edita' },
        rotulo('Pregunta o instrucción', c('enunciado')), T[p.tipo](), errores,
        h('details', { open: !!p.texto }, h('summary', {}, 'Más opciones'),
          rotulo('Texto para leer antes', c('texto', { rows: 3, lang: 'en' })),
          rotulo('Explicación', c('explicacion', { rows: 2 })),
          h('div', { class: 'edita' }, rotulo('Complejidad', segmentos(COMPLEJIDAD, p.complejidad || 'aplicar', v => { p.complejidad = v; toca(); })), rotulo('Dificultad', segmentos(DIFICULTAD, p.dificultad || q.dificultad, v => { p.dificultad = v; toca(); })))),
        h('div', { class: 'fila' },
          h('button', { class: 'boton blanco', onclick: () => { const e = validar(p); if (e.length) return aviso(e[0], true); probar(p); } }, icono('ojo'), 'Probar'),
          redondo('arriba', 'Subir', () => salta(i, -1), { disabled: !i }),
          redondo('abajo', 'Bajar', () => salta(i, 1), { disabled: i === q.preguntas.length - 1 }),
          redondo('copiar', 'Duplicar', () => { q.preguntas.splice(i + 1, 0, copia(p)); abierta = i + 1; toca(); pinta(); }),
          redondo('basura', 'Eliminar', () => { q.preguntas.splice(i, 1); abierta = -1; toca(); pinta(); }, { clase: 'rojo' })));
    }
    const salta = (i, d) => { [q.preguntas[i], q.preguntas[i + d]] = [q.preguntas[i + d], q.preguntas[i]]; abierta = i + d; toca(); pinta(); };
    const anadir = () => {
      const d = dialogo(h('div', { class: 'formatos' }, Object.entries(FORMATOS).map(([k, f], i) => h('button', { title: f.pista, onclick: () => {
        q.preguntas.push({ tipo: k, enunciado: f.enunciado, complejidad: k === 'abierta' ? 'crear' : 'aplicar', dificultad: q.dificultad, ...copia(PLANTILLA[k]) });
        abierta = q.preguntas.length - 1; toca(); suena('toque'); d.close(); pinta(); listaP.lastChild.scrollIntoView({ block: 'start' });
      } }, pieza(k, COLORES[i % 6]), f.nombre))), 'ancho');
    };

    llenar(el,
      h('div', { class: 'fila' }, volver('leccion/' + lid, 'Volver a la lección'), h('h1', {}, l.titulo)),
      h('div', { class: 'editor' },
        h('section', {}, listaP, h('button', { class: 'boton blanco ancho', onclick: anadir }, icono('mas'), 'Pregunta')),
        h('section', { class: 'aparte' },
          h('input', { class: 'campo', value: q.titulo, maxlength: 60, 'aria-label': 'Título del quiz', oninput: e => { q.titulo = e.target.value; toca(); } }),
          segmentos(DIFICULTAD, q.dificultad, v => { q.dificultad = v; toca(); }, 'Dificultad'),
          h('label', { class: 'interruptor', title: 'Apagado: se corrige todo al terminar' }, 'Corregir al momento', h('input', { type: 'checkbox', checked: q.correccion !== 'final', onchange: e => { q.correccion = e.target.checked ? 'inmediata' : 'final'; toca(); } })),
          h('label', { class: 'interruptor' }, 'Visible', h('input', { type: 'checkbox', checked: !q.oculto, onchange: e => { q.oculto = !e.target.checked; toca(); } })),
          h('button', { class: 'boton ancho', onclick: guardar }, 'Guardar'),
          redondo('basura', 'Eliminar quiz', async () => { if (await confirmar(`¿Eliminar «${q.titulo}»?`, 'El historial de los alumnos se conserva.', 'Eliminar')) { G.limpio(); await db.quitar(`lecciones/${lid}/quizzes/${qid}`); ir('profesor/leccion/' + lid); } }, { clase: 'rojo' }))));
    pinta();
  });
  return () => { vivo = false; G.soltar(); };
}

const vista = p => ({ clasificar: () => p.casillas.map(c => c.nombre).filter(Boolean).join(', '), emparejar: () => p.pares.map(x => x[0]).filter(Boolean).join(', '), escuchar: () => p.audio }[p.tipo]?.()
  || (p.frase || '').replace(/\[([^\]>|]*)[^\]]*\]/g, '$1') || p.enunciado);

function probar(p) {
  const dice = h('p', { class: 'nota', role: 'status' }), b = h('button', { class: 'boton sol' }, 'Comprobar');
  const m = montarPregunta(p, { semilla: 5, alCambiar: ok => { b.disabled = !ok; } });
  b.disabled = !m.lista();
  b.onclick = () => { const n = calificar(p, m.valor()); m.marcar(n); b.disabled = true; dice.textContent = n == null ? 'Este texto lo calificas tú.' : `${Math.round(n * 100)} % de la pregunta. ${p.explicacion || ''}`; };
  dialogo(h('div', { class: 'prueba' }, m.el, dice, h('div', { class: 'fila fin' }, b)), 'ancho');
}
