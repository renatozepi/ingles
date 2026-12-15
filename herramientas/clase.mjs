#!/usr/bin/env node
// Crea lecciones y quizzes en la página y lee los resultados, desde la terminal.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { FIREBASE } from '../js/config.js';
import { validar, resumen, FORMATOS, COMPLEJIDAD, enTexto, solucion, estadoDe } from '../js/preguntas.js';
import { claseDe, problemas } from '../js/formato.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEMILLA = path.join(RAIZ, 'contenido/semilla.json');
const [orden, ...args] = process.argv.slice(2);
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const morir = m => { console.error(m); process.exit(1); };
const leerJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const porOrden = (a, b) => (a[1].orden ?? 0) - (b[1].orden ?? 0);

let token;
async function pedir(url, opciones) {
  const r = await fetch(url, opciones), t = await r.json();
  if (!r.ok) morir(`Firebase respondió ${r.status}: ${JSON.stringify(t.error ?? t)}`);
  return t;
}
async function entrar() {
  if (token) return;
  const s = await pedir(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE.apiKey}`,
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"returnSecureToken":true}' });
  token = s.idToken;
  const llave = createHash('sha256').update('deep-end/llave/' + fs.readFileSync(path.join(RAIZ, '.clave'), 'utf8').trim()).digest('hex');
  await rest('PUT', 'profesores/' + s.localId, llave);
}
const rest = (method, ruta, valor) => pedir(`${FIREBASE.databaseURL}/${ruta}.json?auth=${token}`, { method, body: valor === undefined ? undefined : JSON.stringify(valor) });

async function leer(ruta) {
  if (FIREBASE) { await entrar(); return rest('GET', ruta); }
  return ruta.split('/').reduce((n, k) => n?.[k], leerJson(SEMILLA)) ?? null;
}
async function poner(ruta, valor) {
  if (FIREBASE) { await entrar(); return rest('PUT', ruta, valor); }
  const s = leerJson(SEMILLA), p = ruta.split('/'), ult = p.pop();
  let n = s; for (const k of p) n = n[k] ??= {};
  n[ult] = valor; s.version++;
  fs.writeFileSync(SEMILLA, JSON.stringify(s, null, 1) + '\n');
  console.log('Sin Firebase: guardado en contenido/semilla.json. Hay que hacer commit y push para que llegue a la página.');
}

function revisar(quiz, nombre = quiz.titulo) {
  const e = [];
  if (!quiz.titulo) e.push('falta el título');
  if (!quiz.preguntas?.length) e.push('no tiene preguntas');
  quiz.preguntas?.forEach((p, i) => {
    validar(p).forEach(m => e.push(`pregunta ${i + 1} (${p.tipo}): ${m}`));
    if (!p.enunciado) e.push(`pregunta ${i + 1}: falta enunciado`);
    if (!p.complejidad) e.push(`pregunta ${i + 1}: falta complejidad`);
  });
  if (e.length) morir(`«${nombre}» tiene errores:\n- ${e.join('\n- ')}`);
  const c = {}; quiz.preguntas.forEach(p => { c[p.tipo] = (c[p.tipo] || 0) + 1; });
  console.log(`«${nombre}» está bien: ${quiz.preguntas.length} preguntas. ${Object.entries(c).map(([k, n]) => `${FORMATOS[k].nombre} ${n}`).join(', ')}`);
}

const ORDENES = {
  async lecciones() {
    for (const [l, x] of Object.entries(await leer('lecciones') || {}).sort(porOrden)) {
      console.log(`${l}  ${x.titulo}${x.oculta ? ' (borrador)' : ''}`);
      for (const [q, y] of Object.entries(x.quizzes || {}).sort(porOrden)) console.log(`    ${q}  ${y.titulo}, ${y.preguntas?.length || 0} preguntas, ${y.dificultad}${y.oculto ? ' (borrador)' : ''}`);
    }
  },
  validar() { revisar(leerJson(args[0])); },
  async quiz() {
    const [lid, f] = args, q = leerJson(f);
    revisar(q);
    const l = await leer('lecciones/' + lid) || morir(`No existe la lección «${lid}». Mira la lista con: lecciones`);
    const qid = q.id || id(); delete q.id;
    await poner(`lecciones/${lid}/quizzes/${qid}`, { dificultad: 'media', correccion: 'inmediata', orden: Object.keys(l.quizzes || {}).length, creado: Date.now(), ...q });
    console.log(`Publicado en «${l.titulo}» con id ${qid}`);
  },
  async leccion() {
    const l = leerJson(args[0]), todas = await leer('lecciones') || {}, lid = l.id || id(); delete l.id;
    const sinSub = String(l.contenido || '').split(/^## /m).slice(1).map(x => x.split('\n').filter(y => y.trim())).filter(x => !x[1] || claseDe(x[1]));
    // Un pronombre suelto donde caben otros con la misma regla: van juntos, {I|You|We|They}. Si solo vale uno, {I}.
    const solos = String(l.contenido || '').split('\n').filter(x => /^[->] /.test(x) && /(^[->] |[.?!=] |\b(?:do|does|did|am|is|are|was|were|have|has|can|will|don't|doesn't) )\**(I|you|we|they|he|she|it)\b/i.test(x));
    const mal = problemas(l.contenido);
    if (mal.length) morir(`La guía tiene gráficos mal escritos:\n- ${mal.join('\n- ')}`);
    if (solos.length) morir(`Agrupa los pronombres que siguen la misma regla, por ejemplo {I|You|We|They}:\n${solos.join('\n')}`);
    if (sinSub.length) morir(`Falta el subtítulo explicativo debajo de: ${sinSub.map(x => x[0]).join(', ')}`);
    Object.values(l.quizzes || {}).forEach(q => revisar(q));
    await poner('lecciones/' + lid, { orden: Object.keys(todas).length, creado: Date.now(), ...l });
    console.log(`Lección «${l.titulo}» publicada con id ${lid}`);
  },
  async sembrar() {
    if (!FIREBASE) morir('Falta conectar Firebase en js/config.js');
    const ya = await leer('lecciones') || {};
    for (const [k, l] of Object.entries(leerJson(SEMILLA).lecciones)) {
      if (ya[k]) { console.log(`Ya estaba: ${l.titulo}`); continue; }
      Object.values(l.quizzes || {}).forEach(q => revisar(q));
      await poner('lecciones/' + k, l);
    }
  },
  async resultados() {
    if (!FIREBASE) morir('Sin Firebase los resultados viven solo en el navegador de cada alumno.');
    const A = await leer('alumnos') || {}, I = await leer('intentos') || {}, filtro = (args[0] || '').toLowerCase();
    for (const [a, x] of Object.entries(A)) {
      if (!x.nombre?.toLowerCase().includes(filtro)) continue;
      console.log(`\n${x.nombre} (${a})`);
      for (const [t, y] of Object.entries(I[a] || {}).sort((m, n) => m[1].inicio - n[1].inicio)) {
        const R = resumen(y);
        console.log(`  ${new Date(y.inicio).toLocaleString('es')}  ${y.titulo}: ${R.pct == null ? 'sin nota' : R.pct + ' %'}, ${R.respondidas} de ${R.total} respondidas${y.fin ? '' : ', sin terminar'}${R.porRevisar ? `, ${R.porRevisar} por revisar` : ''}  [${t}]`);
        if (!filtro) continue;
        JSON.parse(y.preguntas).forEach((p, i) => {
          const r = y.res?.['q' + i], e = estadoDe(r);
          if (r && e !== 'bien') console.log(`     ${i + 1}. [${e}, ${p.tipo}, ${p.complejidad}] ${p.enunciado}\n        puso: ${enTexto(p, JSON.parse(r.r)).replace(/\n/g, ' / ')}\n        era: ${solucion(p).replace(/\n/g, ' / ')}`);
        });
      }
    }
  },
};
if (!ORDENES[orden]) morir(`Órdenes:
  lecciones                      lista lecciones y quizzes con sus id
  validar quiz.json              comprueba un quiz sin publicarlo
  quiz <leccion> quiz.json       publica un quiz en una lección
  leccion leccion.json           publica una lección
  sembrar                        sube el contenido inicial a Firebase
  resultados [nombre]            resultados; con nombre, también los fallos
Formatos: ${Object.keys(FORMATOS).join(', ')}
Complejidad: ${Object.keys(COMPLEJIDAD).join(', ')}`);
await ORDENES[orden]();
