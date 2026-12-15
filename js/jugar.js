// El quiz en marcha. Al fallar, Claude explica la regla y hay que acertar tres seguidas para seguir.
// Los textos se aceptan con más del 90 %; si no, se escribe otra historia distinta.
import { db } from './datos.js';
import { h, llenar, aviso, confirmar, lista } from './util.js';
import { calificar, solucion, enTexto, estadoDe } from './preguntas.js';
import { montarPregunta } from './pregunta-ui.js';
import { icono, pieza, suena, silencio } from './arte.js';
import { SIGNO } from './cuerda.js';
import { hayIA, PASA, guiaTexto, explicar, practicar, revisarTexto, revisarAlFinal, deTexto, fallosDe } from './corrector.js';
import { frase } from './alumno.js';
import { ir } from './app.js';

const META = 3;

export function jugar(app, yo, t, anteriores, vista) {
  const ruta = `intentos/${yo.id}/${t.id}`, preguntas = JSON.parse(t.preguntas), res = t.res ||= {};
  // Con la guía delante, las explicaciones y la práctica no se salen del tema de la lección.
  const guiaL = db.leer(`lecciones/${t.lid}/contenido`).then(guiaTexto, () => '');
  const inmediata = t.correccion !== 'final', conIA = hayIA && inmediata;
  // Una pregunta está pendiente si no se respondió, si le falta el repaso o si su texto aún no pasa.
  const falta = k => { const x = res['q' + k]; return !x || (conIA && ((x.repaso && !x.repaso.listo) || (x.textos && !x.ok && !x.libre && !x.mano))); };
  const siguiente = () => preguntas.findIndex((_, k) => falta(k));
  let i = siguiente(), accion = null, atajo = null;
  const terminar = async () => { await db.unir(ruta, { fin: db.ahora(), actual: null }); db.quitar(`alumnos/${yo.id}/vivo`); ir('resultado/' + t.id); };
  if (i < 0) return terminar();

  const barra = h('i', {}), guia = h('div', { class: 'guia-q' }), zona = h('div', {}), abajo = h('div', { class: 'tras' }), dice = h('div', { class: 'dice', role: 'status' });
  const boton = h('button', { class: 'boton verde' });
  const mudo = h('button', { type: 'button', class: 'redondo', onclick: () => { silencio.si = !silencio.si; pintaMudo(); } });
  const pintaMudo = () => { llenar(mudo, icono(silencio.si ? 'mudo' : 'sonido')); mudo.setAttribute('aria-label', silencio.si ? 'Activar sonidos' : 'Silenciar sonidos'); };
  pintaMudo();
  const form = h('form', { class: 'quiz', onsubmit: e => { e.preventDefault(); accion?.(); } },
    h('header', { class: 'quiz-alto' },
      h('button', { type: 'button', class: 'redondo', 'aria-label': 'Salir del quiz', onclick: async () => { if (await confirmar('¿Dejarlo para después?', 'Lo que respondiste queda guardado.', 'Salir')) ir(''); } }, icono('no')),
      h('div', { class: 'barra-p' }, barra), mudo),
    h('main', { class: 'quiz-medio' }, h('div', {}, guia, zona, abajo)),
    h('footer', { class: 'quiz-bajo' }, dice, boton));
  llenar(app, form);
  form.addEventListener('keydown', e => { if (/^[1-9]$/.test(e.key) && accion && !e.target.matches('input[type=text], textarea')) atajo?.(+e.key); });

  const guardar = (k, v) => db.unir(`${ruta}/res/q${k}`, v);
  const vivo = () => form.isConnected;
  const fallos = k => fallosDe([...anteriores.filter(x => x.id !== t.id), { ...t, res }], { id: t.id, i: k });
  const pintaBarra = () => { barra.style.width = 100 * preguntas.filter((_, k) => !falta(k)).length / preguntas.length + '%'; };
  const estado = (...c) => { form.className = ['quiz', ...c].join(' '); };
  const pon = (texto, hacer, listo = true) => { boton.textContent = texto; boton.disabled = !listo; accion = hacer; };
  const pensando = texto => { estado(...form.className.split(' ').slice(1).filter(c => c !== 'pensando'), 'pensando'); pon(texto, null, false); };
  const quieto = () => form.classList.remove('pensando');
  const seguir = () => { i = siguiente(); if (i < 0) return terminar(); mostrar(); };

  function entra(...x) {
    llenar(dice); llenar(abajo); llenar(guia); estado(); atajo = null;
    llenar(zona, x);
    zona.className = 'entra'; void zona.offsetWidth; zona.className = 'entra ya';
    scrollTo(0, 0);
  }
  function veredicto(e, titulo, ...resto) {
    estado(e);
    suena({ bien: 'bien', medio: 'casi', mal: 'mal', revisar: 'bien' }[e]);
    llenar(dice, h('span', { class: 'veredicto' }, icono(SIGNO[e])), h('div', {}, h('strong', {}, titulo), resto));
    atajo = null;
  }
  const bravo = () => ['¡Muy bien!', '¡Excelente!', '¡Perfecto!', '¡Correcto!'][Math.floor(Math.random() * 4)];
  const correcta = p => h('p', { class: 'sol-texto', lang: 'en' }, solucion(p));

  function mostrar() {
    db.unir(ruta, { actual: i });
    pintaBarra();
    const x = res['q' + i], p = preguntas[i];
    if (!x) return pregunta(p);
    if (x.textos) return otraHistoria(p, x);
    return explicacion(p, x, true);
  }

  /* ----- Una pregunta del quiz ----- */
  function pregunta(p) {
    const k = i, desde = db.ahora(), semilla = t.semilla + k * 101;
    const m = montarPregunta(p, { semilla, alCambiar: ok => { vista.escribe(m.valor()); if (accion) boton.disabled = !ok; } });
    vista.nueva(k, 'quiz', p, semilla);
    entra(m.el);
    const responder = async () => {
      if (!m.lista()) return;
      const r = m.valor(), n = calificar(p, r), mal = n != null && n < 1;
      const x = { r: JSON.stringify(r), ms: db.ahora() - desde, n: n == null ? 'revisar' : Math.round(n * 1000) / 1000 };
      if (mal && conIA) x.repaso = { racha: 0, hechas: 0, listo: false };
      pon(boton.textContent, null, false);
      try { await db.poner(`${ruta}/res/q${k}`, x); res['q' + k] = x; }
      catch { aviso('No se guardó la respuesta. Revisa tu internet y vuelve a intentarlo.', true); return pon(boton.textContent, responder); }
      if (!inmediata) { revisarAlFinal(ruta, k, p, x); return seguir(); }
      if (p.tipo === 'abierta' && conIA) return texto(p, x, m);

      // Una respuesta escrita puede ser válida aunque no esté en la lista: Claude lo decide antes de marcarla.
      let y = null;
      if (mal && conIA && ['escrita', 'completar'].includes(p.tipo)) {
        pensando('Revisando…');
        y = await explicar(p, r, t.leccion, fallos(k), await guiaL).catch(() => null);
        if (!vivo()) return;
        quieto();
        if (y?.acepta) { Object.assign(x, { n: 1, ia: true }); delete x.repaso; guardar(k, { n: 1, ia: true, repaso: null }); }
      }
      const e = estadoDe(x);
      vista.pon({ r: x.r, n: x.n, e });
      m.marcar(typeof x.n === 'number' ? x.n : null);
      veredicto(e, { bien: bravo(), medio: '¡Casi!', mal: 'Respuesta correcta:', revisar: '¡Enviado!' }[e],
        e === 'medio' || e === 'mal' ? correcta(p) : null, !conIA && p.explicacion && e !== 'revisar' && e !== 'bien' ? h('p', {}, p.explicacion) : null);
      if (x.repaso) return explicacion(p, x, false, y);
      pintaBarra();
      pon(siguiente() < 0 ? 'Ver resultado' : 'Continuar', seguir); boton.focus({ preventScroll: true });
    };
    pon(!inmediata ? 'Continuar' : p.tipo === 'abierta' ? 'Enviar' : 'Comprobar', responder, m.lista());
    atajo = n => m.tecla(n);
    if (matchMedia('(hover: hover)').matches) m.enfocar();
  }

  /* ----- La regla que faltó, debajo de la pregunta ----- */
  async function explicacion(p, x, sola, y = null) {
    const k = i;
    if (sola) { entra(h('div', { class: 'dijo mal' }, h('p', { lang: 'en' }, solucion(p)))); vista.nueva(k, 'quiz', p, t.semilla + k * 101, { r: x.r, n: x.n, e: estadoDe(x) }); }
    const poner = d => llenar(abajo, h('section', { class: 'regla-ia' },
      h('h2', {}, d.regla), d.error ? h('p', { class: 'fallo' }, icono('no'), h('span', {}, d.error)) : null, h('p', {}, d.porque),
      d.ejemplo ? frase(d.ejemplo) : null, d.patron ? h('p', { class: 'patron' }, icono('repetir'), h('span', {}, d.patron)) : null));
    let d = y || (x.porque && x);
    if (!d) {
      llenar(abajo, h('section', { class: 'regla-ia espera', 'aria-label': 'Preparando la explicación' }, h('i'), h('i'), h('i')));
      pensando('Un momento…');
      try { d = await explicar(p, JSON.parse(x.r), t.leccion, fallos(k), await guiaL); }
      catch { if (vivo()) { quieto(); llenar(abajo); sinConexion(() => explicacion(p, x, sola), () => saltar(k, x)); } return; }
      if (!vivo()) return;
      quieto();
    }
    if (!x.porque) { const v = { regla: d.regla, error: d.error, porque: d.porque, patron: d.patron || null, ejemplo: d.ejemplo || null }; Object.assign(x, v); guardar(k, v); }
    poner(d);
    vista.pon({ regla: d.regla });
    const R = repaso(p, x, k);
    pon('Practicar', R.siguiente);
    boton.focus({ preventScroll: true });
    if (matchMedia('(max-width: 720px)').matches) abajo.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  /* ----- Tres aciertos seguidos ----- */
  function repaso(p, x, k) {
    const cola = [], hechas = [(p.frase || p.enunciado || '').replace(/_{2,}/g, '____')], malas = [];
    let trae = null, marcador = null;
    const R = x.repaso;
    const traer = () => trae ??= guiaL.then(guia => practicar({ leccion: t.leccion, guia, pregunta: hechas[0], regla: x.regla, porque: x.porque, error: x.error || '', hechas: [...hechas, ...cola.map(q => q.frase || q.enunciado)].slice(-20).join('\n'), fallos: malas.slice(-5).join('\n') }))
      .then(Q => { cola.push(...Q); }).finally(() => { trae = null; });
    const adelantar = () => { if (cola.length < META - R.racha) traer().catch(() => {}); };
    const pintaRacha = () => { marcador.setAttribute('aria-label', `${R.racha} de ${META} seguidas`); [...marcador.children].forEach((b, j) => { b.className = j < R.racha ? 'si' : ''; }); };
    adelantar();

    async function siguienteQ() {
      if (!cola.length) {
        pensando('Preparando…');
        try { await traer(); } catch { if (vivo()) { quieto(); sinConexion(siguienteQ, () => saltar(k, x)); } return; }
        if (!vivo()) return;
        quieto();
      }
      const q = cola.shift(); hechas.push(q.frase || q.enunciado);
      adelantar();
      const semilla = Math.floor(Math.random() * 1e9);
      const m = montarPregunta(q, { semilla, alCambiar: ok => { vista.escribe(m.valor()); if (accion) boton.disabled = !ok; } });
      vista.nueva(k, 'practica', q, semilla, { racha: R.racha, regla: x.regla });
      entra(m.el);
      marcador = h('div', { class: 'racha', role: 'img' }, Array.from({ length: META }, () => h('b', {}, icono('si'))));
      llenar(guia, marcador); pintaRacha();
      atajo = n => m.tecla(n);
      if (matchMedia('(hover: hover)').matches) m.enfocar();
      pon('Comprobar', () => {
        if (!m.lista()) return;
        const n = calificar(q, m.valor()), bien = n >= 1;
        m.marcar(n);
        R.racha = bien ? R.racha + 1 : 0; R.hechas++; R.listo = R.racha >= META;
        guardar(k, { repaso: { ...R } });
        vista.pon({ r: JSON.stringify(m.valor()), n, e: bien ? 'bien' : 'mal', racha: R.racha });
        pintaRacha(); if (!bien) { marcador.classList.add('cae'); malas.push(`${q.tipo === 'opcion' ? q.enunciado : solucion(q)} | respondió «${enTexto(q, m.valor())}», lo correcto era «${solucion(q)}»`); adelantar(); }
        veredicto(bien ? 'bien' : 'mal', R.listo ? '¡Regla dominada!' : bien ? bravo() : 'Respuesta correcta:', bien ? null : correcta(q), !bien && q.explicacion ? h('p', {}, q.explicacion) : null);
        pintaBarra();
        pon(R.listo ? (siguiente() < 0 ? 'Ver resultado' : 'Continuar') : bien ? 'Otra' : 'Empezar de cero', R.listo ? seguir : siguienteQ);
        boton.focus({ preventScroll: true });
      }, m.lista());
    }
    return { siguiente: siguienteQ };
  }

  /* ----- Textos: más del 90 % o una historia nueva ----- */
  async function texto(p, x, m) {
    const k = i, escrito = m.valor(), antes = lista(x.textos).map(z => z.t);
    pensando('Revisando…');
    let y;
    try { y = await revisarTexto(p, escrito, antes, fallos(k)); }
    catch {
      if (!vivo()) return;
      quieto();
      return sinConexion(() => texto(p, x, m), () => { Object.assign(x, { libre: true, n: 'revisar' }); guardar(k, { r: JSON.stringify(escrito), n: 'revisar', libre: true }); aviso('Lo revisará tu profesor'); seguir(); });
    }
    if (!vivo()) return;
    quieto();
    const v = { r: JSON.stringify(escrito), ...deTexto(y) }, nuevo = { t: escrito, pct: y.porcentaje, ...(y.repetido && { repetido: true }) };
    x.textos = { ...x.textos, ['t' + (antes.length + 10)]: nuevo };
    Object.assign(x, v);
    guardar(k, { ...v, textos: x.textos });
    m.marcar(null);
    const pasa = x.ok;
    vista.pon({ r: v.r, n: v.n, e: pasa ? 'bien' : 'mal', pct: y.repetido ? 'Repetida' : y.porcentaje + ' %' });
    veredicto(pasa ? 'bien' : 'mal', pasa ? '¡Aprobado!' : y.repetido ? 'No vale: cuenta algo parecido' : y.estado === 'no_ingles' ? 'Tiene que estar en inglés' : y.estado === 'sin_sentido' ? 'Escribe frases completas' : `Necesitas más del ${PASA} %`);
    llenar(abajo, h('section', { class: 'nota-ia' },
      y.repetido ? null : h('div', { class: 'medidor ' + (y.porcentaje > PASA ? 'bien' : 'mal'), role: 'img', 'aria-label': `${y.porcentaje} por ciento` }, h('b', {}, y.porcentaje + ' %'), h('div', {}, h('i', { style: { width: y.porcentaje + '%' } }), h('u', { style: { left: PASA + '%' } }))),
      y.repetido && y.parecido ? h('p', { class: 'fallo' }, icono('repetir'), h('span', {}, y.parecido)) : null,
      y.errores.length ? h('ul', { class: 'errores' }, y.errores.map(e => h('li', {}, h('div', { lang: 'en' }, h('s', {}, e.fragmento), icono('adelante'), h('b', {}, e.correcto)), h('p', {}, e.porque)))) : null,
      y.consejo ? h('p', { class: 'patron' }, icono('chispa'), h('span', {}, y.consejo)) : null));
    pintaBarra();
    if (pasa) pon(siguiente() < 0 ? 'Ver resultado' : 'Continuar', seguir); else pon('Escribir otra historia', () => otraHistoria(p, x));
    boton.focus({ preventScroll: true });
    abajo.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  function otraHistoria(p, x) {
    const q = { tipo: 'abierta', enunciado: 'Escribe una historia nueva', minPalabras: p.minPalabras };
    const m = montarPregunta(q, { alCambiar: ok => { vista.escribe(m.valor()); if (accion) boton.disabled = !ok; } });
    vista.nueva(i, 'historia', q);
    entra(m.el);
    llenar(guia, h('p', { class: 'aviso-h' }, icono('repetir'), h('span', {}, 'Con otro tema y otros hechos. Si cuentas algo parecido a lo anterior, no vale.')));
    pon('Enviar', () => { if (m.lista()) texto(p, x, m); }, m.lista());
    m.enfocar();
  }

  /* ----- Si la IA no responde, nadie se queda sin poder seguir ----- */
  function sinConexion(otraVez, dejar) {
    llenar(abajo, h('section', { class: 'regla-ia' }, h('h2', {}, 'No hubo respuesta'), h('p', {}, 'Revisa tu internet y vuelve a intentarlo.'), h('button', { type: 'button', class: 'boton blanco', onclick: dejar }, 'Seguir sin esto')));
    pon('Reintentar', otraVez);
  }
  function saltar(k, x) { x.repaso = { ...x.repaso, listo: true, saltado: true }; guardar(k, { repaso: x.repaso }); seguir(); }

  mostrar();
}
