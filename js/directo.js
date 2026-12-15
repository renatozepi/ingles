// Lo que está pasando ahora mismo en el quiz, para que el profesor lo vea mientras se escribe.
// Va en directo/<alumno>: solo existe durante el quiz y no forma parte del historial.
import { db } from './datos.js';

const CADA = 250; // Milisegundos entre envíos mientras se escribe.

export function emisor(aid, tid) {
  const ruta = 'directo/' + aid;
  let pendiente = {}, reloj = null, cerrado = false;
  const enviar = () => { clearTimeout(reloj); reloj = null; const x = pendiente; pendiente = {}; if (!cerrado) db.unir(ruta, x).catch(() => {}); };
  const pon = (x, ya) => { Object.assign(pendiente, x); if (ya) enviar(); else reloj ??= setTimeout(enviar, CADA); };
  return {
    // fase: quiz, practica o historia. e: cómo salió, cuando ya se respondió.
    nueva: (i, fase, p, semilla = 1, x = {}) => pon({ t: tid, i, fase, p: JSON.stringify(p), s: semilla, r: null, n: null, e: null, pct: null, racha: null, regla: null, ...x }, true),
    escribe: r => pon({ r: JSON.stringify(r ?? null) }),
    pon: x => pon(x, true),
    soltar() { cerrado = true; clearTimeout(reloj); db.quitar(ruta); },
  };
}
