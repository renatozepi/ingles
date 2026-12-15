// Los formatos de pregunta: qué son, cómo se califican y cómo se comprueba que estén bien escritos.
// Sin nada del navegador, porque también lo usa herramientas/clase.mjs.

export const FORMATOS = {
  opcion:     { nombre: 'Opción múltiple', pista: 'Una sola respuesta correcta', enunciado: 'Elige la respuesta correcta.' },
  varias:     { nombre: 'Varias correctas', pista: 'Hay que marcar todas las correctas', enunciado: 'Marca todas las correctas.' },
  vf:         { nombre: 'Verdadero o falso', pista: 'Una afirmación que se juzga', enunciado: '¿Verdadero o falso?' },
  escrita:    { nombre: 'Respuesta corta', pista: 'Se escribe una palabra o frase', enunciado: 'Escribe la respuesta.' },
  completar:  { nombre: 'Completar escribiendo', pista: 'Frase con huecos para escribir', enunciado: 'Completa la frase.' },
  banco:      { nombre: 'Completar con fichas', pista: 'Huecos que se llenan con palabras dadas', enunciado: 'Llena los huecos.' },
  ordenar:    { nombre: 'Ordenar la frase', pista: 'Palabras desordenadas', enunciado: 'Arma la frase.' },
  clasificar: { nombre: 'Cada cosa en su casilla', pista: 'Fichas que se reparten en grupos', enunciado: 'Pon cada palabra en su casilla.' },
  emparejar:  { nombre: 'Emparejar', pista: 'Unir cada elemento con su pareja', enunciado: 'Une las parejas.' },
  corregir:   { nombre: 'Encontrar el error', pista: 'Se toca lo que está mal y se corrige', enunciado: 'Encuentra el error.' },
  escuchar:   { nombre: 'Dictado', pista: 'Se escucha una frase y se escribe', enunciado: '¿Qué oyes?' },
  abierta:    { nombre: 'Redacción', pista: 'Texto libre', enunciado: 'Escribe un texto corto.' },
};

export const COMPLEJIDAD = {
  recordar:   { nombre: 'Recordar', pista: 'Reconocer una palabra o una regla ya vista' },
  comprender: { nombre: 'Comprender', pista: 'Entender qué dice una frase o un texto' },
  aplicar:    { nombre: 'Aplicar', pista: 'Usar la regla en una frase nueva' },
  analizar:   { nombre: 'Analizar', pista: 'Comparar, clasificar o detectar errores' },
  crear:      { nombre: 'Crear', pista: 'Producir inglés propio' },
};

export const DIFICULTAD = { facil: 'Fácil', media: 'Media', dificil: 'Difícil' };

const CONTRACCIONES = [[/\bcan't\b|\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/\bshan't\b/g, 'shall not'],
  [/n't\b/g, ' not'], [/\bi'm\b/g, 'i am'], [/'re\b/g, ' are'], [/'ll\b/g, ' will'], [/'ve\b/g, ' have']];
export function normal(s) {
  let t = String(s ?? '').toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”]/g, '"');
  for (const [a, b] of CONTRACCIONES) t = t.replace(a, b);
  return t.replace(/[.,;:!?¿¡"]/g, ' ').replace(/\s+/g, ' ').trim();
}
const coincide = (texto, aceptadas) => !!normal(texto) && aceptadas.some(a => normal(a) === normal(texto));

// "She [goes|walks] home" → [{t:'She '},{acepta:['goes','walks']},{t:' home'}]
export function trocear(frase) {
  return String(frase || '').split(/(\[[^\]]+\])/).filter(Boolean).map(x =>
    x[0] === '[' ? { acepta: x.slice(1, -1).split('|').map(s => s.trim()) } : { t: x });
}
export const huecos = p => trocear(p.frase).filter(x => x.acepta);

// "She [go>goes] home." → [{t:'She'},{t:'go',bien:['goes']},{t:'home.'}]
export function palabrasConError(frase) {
  const sal = [];
  for (const x of String(frase || '').split(/(\[[^\]]+\])/).filter(Boolean)) {
    if (x[0] === '[') {
      const [mal, bien = ''] = x.slice(1, -1).split('>');
      sal.push({ t: mal.trim(), bien: bien.split('|').map(s => s.trim()), cola: '' });
    } else {
      let resto = x;
      const pegado = resto.match(/^[^\s]+/);
      if (pegado && sal.length && sal.at(-1).bien) { sal.at(-1).cola = pegado[0]; resto = resto.slice(pegado[0].length); }
      for (const t of resto.split(/\s+/).filter(Boolean)) sal.push({ t });
    }
  }
  return sal;
}

export function palabrasOrden(p) {
  const m = String(p.frase || '').trim().match(/^(.*?)([.?!]*)$/s);
  return { fichas: [...m[1].split(/\s+/).filter(Boolean), ...(p.distractores || [])], cierre: m[2] };
}
export const fichasBanco = p => [...huecos(p).map(x => x.acepta[0]), ...(p.distractores || [])];
export const fichasCasillas = p => (p.casillas || []).flatMap((c, z) => c.items.map(t => ({ t, z })));

/* Devuelve la fracción acertada (0 a 1), o null si la tiene que calificar el profesor. */
export function calificar(p, r) {
  switch (p.tipo) {
    case 'opcion': return r === p.correcta ? 1 : 0;
    case 'vf': return r === p.correcta ? 1 : 0;
    case 'varias': {
      const bien = new Set(p.correctas), marcadas = r || [];
      const a = marcadas.filter(x => bien.has(x)).length, m = marcadas.length - a;
      return Math.max(0, (a - m) / bien.size);
    }
    case 'escrita': return coincide(r, p.respuestas) ? 1 : 0;
    case 'escuchar': return coincide(r, [p.audio, ...(p.respuestas || [])]) ? 1 : 0;
    case 'completar': {
      const hs = huecos(p);
      return hs.filter((x, i) => coincide(r?.[i], x.acepta)).length / hs.length;
    }
    case 'banco': {
      const hs = huecos(p), f = fichasBanco(p);
      return hs.filter((x, i) => coincide(f[r?.[i]?.[0]], x.acepta)).length / hs.length;
    }
    case 'ordenar': {
      const f = palabrasOrden(p).fichas;
      return coincide((r?.[0] || []).map(i => f[i]).join(' '), [p.frase, ...(p.alternativas || [])]) ? 1 : 0;
    }
    case 'clasificar': {
      const f = fichasCasillas(p);
      let a = 0;
      p.casillas.forEach((c, z) => (r?.[z] || []).forEach(i => { if (c.items.includes(f[i].t)) a++; }));
      return a / f.length;
    }
    case 'emparejar': {
      const a = p.pares.filter(([, b], i) => p.pares[r?.[i]?.[0]]?.[1] === b).length;
      return a / p.pares.length;
    }
    case 'corregir': {
      const w = palabrasConError(p.frase), i = w.findIndex(x => x.bien);
      if (r?.i !== i) return 0;
      return coincide(r.texto, w[i].bien) ? 1 : 0.5;
    }
    default: return null;
  }
}

// La respuesta correcta con la misma forma que la del alumno, para enseñar la pregunta resuelta.
export function respuestaDe(p) {
  const cada = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, f(i)]));
  switch (p.tipo) {
    case 'opcion': case 'vf': return p.correcta;
    case 'varias': return [...p.correctas];
    case 'completar': return huecos(p).map(x => x.acepta[0]);
    case 'banco': return cada(huecos(p).length, i => [i]);
    case 'ordenar': return { 0: palabrasOrden({ frase: p.frase }).fichas.map((_, i) => i) };
    case 'clasificar': { const f = fichasCasillas(p); return cada(p.casillas.length, z => f.flatMap((x, i) => x.z === z ? [i] : [])); }
    case 'emparejar': return cada(p.pares.length, i => [i]);
    case 'corregir': { const w = palabrasConError(p.frase), i = w.findIndex(x => x.bien); return { i, texto: w[i].bien[0] }; }
    default: return solucion(p);
  }
}

export function solucion(p) {
  switch (p.tipo) {
    case 'opcion': return p.opciones[p.correcta];
    case 'varias': return p.correctas.map(i => p.opciones[i]).join('\n');
    case 'vf': return p.correcta ? 'Verdadero' : 'Falso';
    case 'escrita': return p.respuestas[0];
    case 'escuchar': return p.audio;
    case 'completar': case 'banco': return trocear(p.frase).map(x => x.t ?? x.acepta[0]).join('');
    case 'ordenar': return p.frase;
    case 'clasificar': return p.casillas.map(c => `${c.nombre}: ${c.items.join(', ')}`).join('\n');
    case 'emparejar': return p.pares.map(([a, b]) => `${a} = ${b}`).join('\n');
    case 'corregir': return palabrasConError(p.frase).map(x => x.bien ? x.bien[0] + x.cola : x.t).join(' ');
    default: return p.modelo || '';
  }
}

export function enTexto(p, r) {
  const vacio = '(sin responder)';
  if (r == null) return vacio;
  switch (p.tipo) {
    case 'opcion': return p.opciones[r] ?? vacio;
    case 'varias': return r.map(i => p.opciones[i]).join('\n') || vacio;
    case 'vf': return r ? 'Verdadero' : 'Falso';
    case 'completar': { let i = 0; return trocear(p.frase).map(x => x.t ?? (r[i++] || '____')).join(''); }
    case 'banco': { const f = fichasBanco(p); let i = 0; return trocear(p.frase).map(x => x.t ?? (f[r[i++]?.[0]] ?? '____')).join(''); }
    case 'ordenar': { const o = palabrasOrden(p); return (r[0] || []).map(i => o.fichas[i]).join(' ') + o.cierre; }
    case 'clasificar': { const f = fichasCasillas(p); return p.casillas.map((c, z) => `${c.nombre}: ${(r[z] || []).map(i => f[i].t).join(', ') || 'nada'}`).join('\n'); }
    case 'emparejar': return p.pares.map(([a], i) => `${a} = ${p.pares[r[i]?.[0]]?.[1] ?? '?'}`).join('\n');
    case 'corregir': { const w = palabrasConError(p.frase); return w[r.i] ? `Cambió «${w[r.i].t}» por «${r.texto}»` : vacio; }
    default: return String(r) || vacio;
  }
}

/* Devuelve la lista de problemas. Vacía quiere decir que la pregunta está bien escrita. */
export function validar(p) {
  const e = [], falta = (c, m) => { if (c) e.push(m); };
  if (!FORMATOS[p?.tipo]) return [`No existe el formato «${p?.tipo}»`];
  falta(p.complejidad && !COMPLEJIDAD[p.complejidad], `No existe la complejidad «${p.complejidad}»`);
  falta(p.dificultad && !DIFICULTAD[p.dificultad], `No existe la dificultad «${p.dificultad}»`);
  const op = (p.opciones || []).filter(x => String(x).trim());
  const hs = ['completar', 'banco'].includes(p.tipo) ? huecos(p) : [];
  switch (p.tipo) {
    case 'opcion':
      falta(op.length < 2, 'Escribe al menos dos opciones');
      falta(!p.opciones?.[p.correcta], 'Marca cuál opción es la correcta'); break;
    case 'varias':
      falta(op.length < 3, 'Escribe al menos tres opciones');
      falta(!p.correctas?.length || p.correctas.some(i => !p.opciones?.[i]), 'Marca cuáles opciones son correctas'); break;
    case 'vf': falta(typeof p.correcta !== 'boolean', 'Indica si es verdadero o falso'); break;
    case 'escrita': falta(!p.respuestas?.some(x => normal(x)), 'Escribe al menos una respuesta aceptada'); break;
    case 'escuchar': falta(!normal(p.audio), 'Escribe la frase que se va a escuchar'); break;
    case 'completar': case 'banco':
      falta(!hs.length, 'Pon entre corchetes lo que va en el hueco, por ejemplo: She [goes] home.');
      falta(hs.some(x => !normal(x.acepta[0])), 'Hay un hueco sin respuesta');
      falta(p.tipo === 'banco' && hs.length && fichasBanco(p).length < 2, 'Añade palabras de más para que haya entre qué elegir'); break;
    case 'ordenar': falta(palabrasOrden(p).fichas.length < 3, 'La frase necesita al menos tres palabras'); break;
    case 'clasificar':
      falta((p.casillas || []).length < 2, 'Hacen falta al menos dos casillas');
      falta((p.casillas || []).some(c => !c.nombre || !c.items?.length), 'Cada casilla necesita nombre y al menos una palabra'); break;
    case 'emparejar':
      falta((p.pares || []).length < 2, 'Hacen falta al menos dos parejas');
      falta((p.pares || []).some(x => !x[0] || !x[1]), 'Hay una pareja incompleta'); break;
    case 'corregir': {
      const w = palabrasConError(p.frase).filter(x => x.bien);
      falta(w.length !== 1 || !w[0].bien[0], 'Marca un solo error así: She [go>goes] home.'); break;
    }
  }
  falta(['opcion', 'varias', 'vf', 'escrita', 'abierta'].includes(p.tipo) && !String(p.enunciado || '').trim(), 'Escribe la pregunta');
  return e;
}

/* Nota de un intento: solo cuenta lo respondido y ya calificado. */
export function resumen(intento) {
  const res = intento.res || {}, total = intento.total || 0;
  const notas = Array.from({ length: total }, (_, i) => res['q' + i]);
  const calificadas = notas.filter(x => x && typeof x.n === 'number');
  const porRevisar = notas.filter(x => x && typeof x.n !== 'number').length;
  const suma = calificadas.reduce((s, x) => s + x.n, 0);
  return {
    notas, total, porRevisar, respondidas: notas.filter(Boolean).length, suma,
    sobre: calificadas.length, pct: calificadas.length ? Math.round(100 * suma / calificadas.length) : null,
  };
}
export const estadoDe = x => !x ? 'nada' : x.ok ? 'bien' : typeof x.n !== 'number' ? 'revisar' : x.n >= 0.999 ? 'bien' : x.n > 0 ? 'medio' : 'mal';
