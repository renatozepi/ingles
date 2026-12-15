// La conexión con Claude, a través del servicio de la carpeta corrector/, que es quien guarda la clave.
import { db } from './datos.js';
import { SERVICIO } from './config.js';
import { solucion, enTexto } from './preguntas.js';

export const hayIA = !!SERVICIO;
export const PASA = 90; // Un texto se acepta con más de este porcentaje.

async function llamar(accion, datos) {
  const r = await fetch(SERVICIO, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000), body: JSON.stringify({ accion, ...datos }) });
  if (!r.ok) throw new Error(`El servicio respondió ${r.status}`);
  return r.json();
}

// Lo que ya falló antes, en este intento y en los anteriores, para que la explicación sea personal.
export function fallosDe(intentos, fuera) {
  const L = [];
  for (const t of [...intentos].sort((a, b) => b.inicio - a.inicio)) {
    const P = JSON.parse(t.preguntas || '[]');
    P.forEach((p, i) => {
      const x = t.res?.['q' + i];
      if (!x || (fuera && t.id === fuera.id && i === fuera.i)) return;
      if (x.regla) L.push(`${x.regla}: respondió «${enTexto(p, JSON.parse(x.r))}», lo correcto era «${solucion(p)}»`);
      for (const e of x.errores ? JSON.parse(x.errores) : []) L.push(`En un texto escribió «${e.fragmento}» en vez de «${e.correcto}»: ${e.porque}`);
    });
  }
  return L.slice(0, 12).join('\n').slice(0, 3000);
}

// La guía tal como la lee el alumno, para que Claude sepa qué se ha explicado.
export const guiaTexto = c => String(c || '').replace(/\{([^{}]+)\}/g, (_, x) => x.split('|').join(' / ')).slice(0, 5000);
export const preguntar = datos => llamar('preguntar', datos);
export const explicar = (p, r, leccion, fallos, guia = '') => llamar('explicar', {
  leccion, guia, tipo: p.tipo, enunciado: p.enunciado || '', fallos,
  contexto: [p.texto, p.tipo === 'completar' ? p.frase.replace(/\[[^\]]+\]/g, '____') : p.opciones ? 'Opciones: ' + p.opciones.join(' | ') : ''].filter(Boolean).join('\n').slice(0, 4000),
  esperada: p.tipo === 'escrita' ? p.respuestas.join(' | ') : solucion(p), respuesta: enTexto(p, r) });
export const practicar = datos => llamar('practicar', datos).then(x => x.preguntas);
export const revisarTexto = (p, respuesta, anteriores, fallos) => llamar('texto', { enunciado: p.enunciado || '', respuesta, fallos, anteriores: anteriores.map(t => t.slice(0, 2000)) });

// En los quizzes que se corrigen al final no hay repaso: solo se califica lo que una comparación no puede juzgar.
const enCurso = new Set();
export async function revisarAlFinal(ruta, i, p, x) {
  const k = `${ruta}/res/q${i}`;
  if (!hayIA || enCurso.has(k) || x.ia || x.mano) return;
  const abierta = p.tipo === 'abierta';
  if (!(abierta ? typeof x.n !== 'number' : ['escrita', 'completar'].includes(p.tipo) && x.n < 1)) return;
  enCurso.add(k);
  try {
    if (abierta) await db.unir(k, deTexto(await revisarTexto(p, JSON.parse(x.r), [], '')));
    else { const y = await explicar(p, JSON.parse(x.r), '', ''); await db.unir(k, y.acepta ? { n: 1, ia: true } : { regla: y.regla, nota: y.porque, ia: true }); }
  } catch (e) { console.warn('Sin corrección automática:', e.message); }
  enCurso.delete(k);
}
// Cómo se guarda la calificación de un texto.
export const deTexto = y => ({ n: y.porcentaje / 100, ok: y.porcentaje > PASA && !y.repetido, nota: y.consejo || null, arreglo: y.corregido || null, errores: JSON.stringify(y.errores), ia: true });
