// Dibuja una pregunta y recoge la respuesta. Lo usan el quiz, la revisión y la vista previa del profesor.
import { h, llenar, barajar, rico } from './util.js';
import { icono, suena } from './arte.js';
import { trocear, huecos, palabrasConError, palabrasOrden, fichasBanco, fichasCasillas, normal } from './preguntas.js';

export function decir(texto, velocidad = 0.95) {
  const s = window.speechSynthesis;
  if (!s) return false;
  s.cancel();
  const u = new SpeechSynthesisUtterance(texto);
  const voces = s.getVoices().filter(v => v.lang.startsWith('en'));
  u.voice = voces.find(v => /Samantha|Google US|Aria|Jenny/.test(v.name)) || voces.find(v => v.lang === 'en-US') || voces[0] || null;
  u.lang = u.voice?.lang || 'en-US';
  u.rate = velocidad;
  s.speak(u);
  return true;
}

/* Fichas que se llevan a zonas, tocando o arrastrando. estado = { zona: [índices de ficha] } */
function tablero({ fichas, cupos, estado, semilla, alCambiar, armar }) {
  const raiz = h('div', { class: 'tablero' });
  const orden = barajar(fichas.length, semilla);
  let tomada = null, marca = null, sinClic = false;
  cupos.forEach((_, z) => { estado[z] ??= []; });
  const dondeEsta = i => cupos.findIndex((_, z) => estado[z].includes(i));

  function colocar(i, z, pos) {
    const de = dondeEsta(i);
    if (de >= 0) {
      const viejo = estado[de].indexOf(i);
      estado[de].splice(viejo, 1);
      if (de === z && pos != null && pos > viejo) pos--;
    }
    if (z >= 0) {
      if (cupos[z] === 1 && estado[z].length) {
        const otra = estado[z].pop();
        if (de >= 0 && de !== z && cupos[de] === 1) estado[de].push(otra);
      }
      estado[z].splice(pos ?? estado[z].length, 0, i);
    }
    tomada = null;
    suena('toque');
    pintar(i);
    alCambiar();
  }

  function ficha(i, z) {
    const clase = marca && z >= 0 ? (marca(i, z) ? ' bien' : ' mal') : '';
    return h('button', {
      type: 'button', class: 'ficha' + clase + (tomada === i ? ' tomada' : ''), 'data-f': i, lang: 'en',
      disabled: !!marca, 'aria-pressed': String(tomada === i),
      onclick: e => {
        e.stopPropagation();
        if (sinClic) return;
        if (tomada !== null && tomada !== i && z >= 0) return colocar(tomada, z);
        if (z >= 0 && tomada === null) return colocar(i, -1);
        if (cupos.length === 1) return colocar(i, 0);
        tomada = tomada === i ? null : i;
        pintar(i);
      },
      onpointerdown: e => arrastre(e, i),
    }, fichas[i]);
  }

  function arrastre(e, i) {
    if (marca || e.button) return;
    const origen = e.currentTarget, x0 = e.clientX, y0 = e.clientY, caja = origen.getBoundingClientRect();
    let fantasma = null, encima = null;
    const bajo = ev => document.elementFromPoint(ev.clientX, ev.clientY);
    const mover = ev => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!fantasma) {
        if (Math.hypot(dx, dy) < 7) return;
        fantasma = origen.cloneNode(true);
        fantasma.classList.add('fantasma');
        Object.assign(fantasma.style, { left: caja.left + 'px', top: caja.top + 'px', width: caja.width + 'px' });
        document.body.append(fantasma);
        origen.classList.add('hueca');
      }
      fantasma.style.transform = `translate(${dx}px,${dy}px) rotate(-2deg)`;
      const z = bajo(ev)?.closest('[data-z]');
      if (z !== encima) { encima?.classList.remove('encima'); z?.classList.add('encima'); encima = z; }
    };
    const fin = ev => {
      removeEventListener('pointermove', mover); removeEventListener('pointerup', fin); removeEventListener('pointercancel', fin);
      if (!fantasma) return;
      fantasma.remove(); origen.classList.remove('hueca'); encima?.classList.remove('encima');
      sinClic = true; setTimeout(() => { sinClic = false; });
      const zona = ev.type === 'pointerup' && bajo(ev)?.closest('[data-z]');
      if (!zona || !raiz.contains(zona)) return;
      const z = +zona.dataset.z;
      let pos;
      if (z >= 0 && cupos[z] !== 1) {
        const otras = [...zona.querySelectorAll('[data-f]')];
        const k = otras.findIndex(o => { const c = o.getBoundingClientRect(); return ev.clientY < c.bottom && ev.clientX < c.left + c.width / 2; });
        pos = k < 0 ? undefined : k;
      }
      colocar(i, z, pos);
    };
    addEventListener('pointermove', mover); addEventListener('pointerup', fin); addEventListener('pointercancel', fin);
  }

  function zona(z, clase, nombre) {
    const dentro = estado[z];
    const tocar = () => { if (tomada !== null && !marca) colocar(tomada, z); };
    return h('div', { class: 'zona ' + clase + (tomada !== null ? ' espera' : ''), 'data-z': z, onclick: tocar },
      dentro.map(i => ficha(i, z)),
      (!dentro.length || (cupos[z] !== 1 && tomada !== null)) && !marca
        ? h('button', { type: 'button', class: 'hueco', 'aria-label': `Poner en ${nombre}`, disabled: tomada === null, onclick: e => { e.stopPropagation(); tocar(); } }) : null);
  }

  function pintar(foco) {
    const tenia = raiz.contains(document.activeElement);
    const libres = orden.filter(i => dondeEsta(i) < 0);
    llenar(raiz, 
      ...armar(zona),
      h('div', { class: 'bandeja' + (libres.length ? '' : ' vacia'), 'data-z': -1 }, libres.map(i => ficha(i, -1))));
    if (tenia && foco != null) raiz.querySelector(`[data-f="${foco}"]`)?.focus({ preventScroll: true });
  }
  pintar();
  return { el: raiz, marcar(f) { marca = f; tomada = null; pintar(); } };
}

export function montarPregunta(p, { semilla = 1, respuesta = null, alCambiar = () => {} } = {}) {
  let r = respuesta, marcar = () => {}, lista = () => r != null, foco = null;
  const cambio = () => alCambiar(lista());
  const campo = (extra) => h('input', {
    type: 'text', lang: 'en', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', ...extra });
  let cuerpo;

  if (p.tipo === 'opcion' || p.tipo === 'varias') {
    const muchas = p.tipo === 'varias', nombre = 'o' + Math.random().toString(36).slice(2);
    if (muchas) { r ??= []; lista = () => r.length > 0; }
    const filas = barajar(p.opciones.length, semilla).map((i, k) => {
      const caja = h('input', { type: muchas ? 'checkbox' : 'radio', name: nombre, checked: muchas ? r.includes(i) : r === i,
        onchange: e => { r = muchas ? (e.target.checked ? [...r, i] : r.filter(x => x !== i)) : i; suena('toque'); cambio(); } });
      const fila = h('label', { class: 'opcion' }, caja, h('b', { class: 'tecla' }, k + 1), h('span', { lang: 'en' }, p.opciones[i]));
      return { i, caja, fila };
    });
    cuerpo = h('div', { class: 'opciones' }, filas.map(x => x.fila));
    marcar = () => filas.forEach(({ i, caja, fila }) => {
      const bien = muchas ? p.correctas.includes(i) : i === p.correcta;
      caja.disabled = true;
      if (bien) fila.classList.add('bien'); else if (caja.checked) fila.classList.add('mal');
    });

  } else if (p.tipo === 'vf') {
    const nombre = 'v' + Math.random().toString(36).slice(2);
    const filas = [true, false].map(v => {
      const caja = h('input', { type: 'radio', name: nombre, checked: r === v, onchange: () => { r = v; suena('toque'); cambio(); } });
      return { v, caja, fila: h('label', { class: 'opcion grandota ' + (v ? 'v' : 'f') }, caja, icono(v ? 'si' : 'no'), h('span', {}, v ? 'Verdadero' : 'Falso')) };
    });
    cuerpo = h('div', { class: 'opciones dos' }, filas.map(x => x.fila));
    marcar = () => filas.forEach(({ v, caja, fila }) => {
      caja.disabled = true;
      if (v === p.correcta) fila.classList.add('bien'); else if (caja.checked) fila.classList.add('mal');
    });

  } else if (p.tipo === 'escrita' || p.tipo === 'escuchar') {
    lista = () => !!normal(r);
    foco = campo({ class: 'campo grande', value: r || '', 'aria-label': 'Tu respuesta', placeholder: 'Escribe en inglés', oninput: e => { r = e.target.value; cambio(); } });
    const sinVoz = h('p', { class: 'nota', hidden: true }, 'Este navegador no puede leer en voz alta. Prueba con Chrome o Safari.');
    const oir = v => { sinVoz.hidden = decir(p.audio, v); };
    cuerpo = h('div', {}, p.tipo === 'escuchar' ? h('div', { class: 'oir' },
      h('button', { type: 'button', class: 'altavoz', 'aria-label': 'Escuchar', onclick: () => oir(0.95) }, icono('escuchar')),
      h('button', { type: 'button', class: 'altavoz chico', 'aria-label': 'Escuchar más lento', onclick: () => oir(0.6) }, icono('tortuga'))) : null, sinVoz, foco);
    marcar = n => { foco.disabled = true; foco.classList.add(n >= 1 ? 'bien' : 'mal'); };

  } else if (p.tipo === 'completar') {
    const hs = huecos(p);
    r ??= hs.map(() => '');
    lista = () => r.every(x => normal(x));
    let k = 0;
    const campos = [];
    cuerpo = h('p', { class: 'frase', lang: 'en' }, trocear(p.frase).map(x => {
      if (x.t) return x.t;
      const i = k++, c = campo({ class: 'campo linea', value: r[i] || '', 'aria-label': `Hueco ${i + 1}`,
        style: { '--ancho': Math.max(5, ...x.acepta.map(a => a.length)) + 2 + 'ch' }, oninput: e => { r[i] = e.target.value; cambio(); } });
      campos.push(c); return c;
    }));
    foco = campos[0];
    marcar = () => campos.forEach((c, i) => { c.disabled = true; c.classList.add(hs[i].acepta.some(a => normal(a) === normal(r[i])) ? 'bien' : 'mal'); });

  } else if (['banco', 'ordenar', 'clasificar', 'emparejar'].includes(p.tipo)) {
    r ??= {};
    let t;
    const llenas = n => () => Array.from({ length: n }, (_, z) => r[z]?.length).every(Boolean);
    if (p.tipo === 'banco') {
      const hs = huecos(p), f = fichasBanco(p);
      lista = llenas(hs.length);
      t = tablero({ fichas: f, cupos: hs.map(() => 1), estado: r, semilla, alCambiar: cambio,
        armar: zona => { let k = 0; return [h('p', { class: 'frase', lang: 'en' }, trocear(p.frase).map(x => x.t ?? zona(k, 'en-linea', `el hueco ${++k}`)))]; } });
      marcar = () => t.marcar((i, z) => hs[z].acepta.some(a => normal(a) === normal(f[i])));
    } else if (p.tipo === 'ordenar') {
      const o = palabrasOrden(p), exactas = !(p.distractores || []).length;
      lista = () => exactas ? r[0]?.length === o.fichas.length : r[0]?.length > 0;
      t = tablero({ fichas: o.fichas, cupos: [99], estado: r, semilla, alCambiar: cambio,
        armar: zona => [h('div', { class: 'renglon' }, zona(0, 'tira', 'la frase'), o.cierre ? h('span', { class: 'cierre' }, o.cierre) : null)] });
      marcar = n => t.marcar(() => n >= 1);
    } else if (p.tipo === 'clasificar') {
      const f = fichasCasillas(p);
      lista = () => p.casillas.reduce((s, _, z) => s + (r[z]?.length || 0), 0) === f.length;
      t = tablero({ fichas: f.map(x => x.t), cupos: p.casillas.map(() => 99), estado: r, semilla, alCambiar: cambio,
        armar: zona => [h('div', { class: 'casillas' }, p.casillas.map((c, z) => h('div', { class: 'casilla' }, h('h3', {}, c.nombre), zona(z, 'caja', c.nombre))))] });
      marcar = () => t.marcar((i, z) => p.casillas[z].items.includes(f[i].t));
    } else {
      lista = llenas(p.pares.length);
      const raiz = h('div', { class: 'pares' }), orden = barajar(p.pares.length, semilla);
      let izq = null, der = null, hecho = false;
      const de = i => p.pares.findIndex((_, z) => r[z]?.[0] === i);
      const clase = (z, sel) => 'lado-par' + (sel ? ' tomada' : '') + (z != null && z >= 0 && r[z]?.length ? (hecho ? (p.pares[r[z][0]][1] === p.pares[z][1] ? ' bien' : ' mal') : ` unido u${z % 6}`) : '');
      const numero = z => z >= 0 && r[z]?.length ? h('b', {}, z + 1) : null;
      const unir = () => { if (izq === null || der === null) { suena('toque'); return dibuja(); } r[izq] = [der]; izq = der = null; suena('toque'); dibuja(); cambio(); };
      const dibuja = () => llenar(raiz,
        h('div', {}, p.pares.map(([x], z) => h('button', { type: 'button', lang: 'en', disabled: hecho, class: clase(z, izq === z), onclick: () => { if (r[z]?.length) { delete r[z]; izq = null; dibuja(); return cambio(); } izq = izq === z ? null : z; unir(); } }, x, numero(z)))),
        h('div', {}, orden.map(i => { const z = de(i); return h('button', { type: 'button', disabled: hecho, class: clase(z, der === i), onclick: () => { if (z >= 0) { delete r[z]; der = null; dibuja(); return cambio(); } der = der === i ? null : i; unir(); } }, p.pares[i][1], numero(z)); })));
      dibuja();
      t = { el: raiz };
      marcar = () => { hecho = true; dibuja(); };
    }
    cuerpo = t.el;

  } else if (p.tipo === 'corregir') {
    const w = palabrasConError(p.frase), malo = w.findIndex(x => x.bien);
    lista = () => r && !!normal(r.texto);
    const arreglo = campo({ class: 'campo grande', value: r?.texto || '', placeholder: 'Escríbelo bien', oninput: e => { r.texto = e.target.value; cambio(); } });
    const caja = h('label', { class: 'arreglo', hidden: !r }, h('span', {}), arreglo);
    const rotulo = () => { if (r) caja.firstChild.textContent = `En vez de «${w[r.i].t}» debería decir`; };
    const botones = w.map((x, i) => h('button', { type: 'button', class: 'palabra' + (r?.i === i ? ' elegida' : ''), lang: 'en', onclick: () => {
      r = { i, texto: '' }; arreglo.value = ''; caja.hidden = false; rotulo();
      botones.forEach((b, j) => b.classList.toggle('elegida', j === i));
      arreglo.focus(); cambio();
    } }, x.t + (x.cola || '')));
    rotulo();
    cuerpo = h('div', {}, h('p', { class: 'frase tocable' }, botones), caja);
    marcar = n => {
      botones.forEach((b, i) => { b.disabled = true; b.classList.remove('elegida'); if (i === malo) b.classList.add('bien'); else if (i === r?.i) b.classList.add('mal'); });
      arreglo.disabled = true; arreglo.classList.add(n >= 1 ? 'bien' : 'mal');
    };

  } else {
    const min = p.minPalabras || 0;
    const palabras = () => (String(r || '').match(/\S+/g) || []).length;
    lista = () => palabras() >= Math.max(1, min);
    const cuenta = h('p', { class: 'nota' });
    const contar = () => { cuenta.textContent = min ? `${palabras()} de ${min} palabras como mínimo` : `${palabras()} palabras`; };
    foco = h('textarea', { class: 'campo', rows: 7, lang: 'en', 'aria-label': 'Tu texto', placeholder: 'Escribe en inglés', value: r || '', oninput: e => { r = e.target.value; contar(); cambio(); } });
    contar();
    cuerpo = h('div', {}, foco, cuenta);
    marcar = () => { foco.disabled = true; };
  }

  const el = h('div', { class: 'pregunta' },
    p.texto ? h('div', { class: 'lectura', lang: 'en', html: rico(p.texto) }) : null,
    h('h2', { class: 'enunciado' }, p.enunciado), cuerpo);
  const teclas = [...el.querySelectorAll('.opcion input')];
  return { el, tecla: n => teclas[n - 1]?.click(), valor: () => r, lista: () => !!lista(), marcar, enfocar: () => foco?.focus({ preventScroll: true }) };
}
