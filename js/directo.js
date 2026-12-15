// Lo que está pasando ahora mismo en el quiz, para que el profesor lo vea mientras se escribe.
// Va en directo/<alumno>: solo existe durante el quiz y no forma parte del historial.
import { db } from './datos.js';

const CADA = 250; // Milisegundos entre envíos mientras se escribe.

// tid es el intento; lid y qid, la tarea del curso. En una guía, qid es «guia».
export function emisor(aid, lid, qid, tid = null) {
  const ruta = 'directo/' + aid;
  let pendiente = {}, reloj = null, cerrado = false;
  const enviar = () => { clearTimeout(reloj); reloj = null; const x = pendiente; pendiente = {}; if (!cerrado) db.unir(ruta, x).catch(() => {}); };
  const pon = (x, ya) => { Object.assign(pendiente, x); if (ya) enviar(); else reloj ??= setTimeout(enviar, CADA); };
  return {
    // fase: quiz, practica o historia. e: cómo salió, cuando ya se respondió.
    nueva: (i, fase, p, semilla = 1, x = {}) => pon({ l: lid, q: qid, t: tid, i, fase, p: JSON.stringify(p), s: semilla, r: null, n: null, e: null, pct: null, racha: null, regla: null, duda: null, ...x }, true),
    lee: i => pon({ l: lid, q: qid, t: null, p: null, duda: null, i }, true),
    escribe: r => pon({ r: JSON.stringify(r ?? null) }),
    pon: x => pon(x, true),
    soltar() { cerrado = true; clearTimeout(reloj); db.quitar(ruta); },
  };
}
