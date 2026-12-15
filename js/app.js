import { conectar, db } from './datos.js';
import { HUELLA, LARGO } from './config.js';
import { sha, aviso } from './util.js';
import { callar } from './voz.js';
import * as alumno from './alumno.js';
import * as profesor from './profesor.js';

const app = document.getElementById('app');
let salir = null;

export const sesion = {
  get profesor() { return sessionStorage.getItem('profesor') === '1'; },
  get alumno() { try { return JSON.parse(localStorage.getItem('deep-end/alumno')); } catch { return null; } },
  set alumno(v) { v ? localStorage.setItem('deep-end/alumno', JSON.stringify(v)) : localStorage.removeItem('deep-end/alumno'); },
};
export const ir = ruta => { if (location.hash === '#/' + ruta) pintar(); else location.hash = '#/' + ruta; };

export function pintar() {
  salir?.(); salir = null;
  document.querySelectorAll('dialog').forEach(d => d.close());
  document.querySelectorAll('.confeti').forEach(c => c.remove());
  callar();
  const ruta = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  if (sesion.profesor) {
    document.body.className = 'es-profesor';
    if (ruta[0] !== 'profesor') { history.replaceState(null, '', '#/profesor/alumnos'); return pintar(); }
    salir = profesor.montar(app, ruta.slice(1));
  } else {
    document.body.className = 'es-alumno';
    if (ruta[0] === 'profesor') { history.replaceState(null, '', '#/'); return pintar(); }
    salir = alumno.montar(app, ruta);
  }
  scrollTo(0, 0);
}

// La palabra del profesor: se escribe en cualquier parte de la página, sin cuadro de texto.
export async function probarPalabra(texto) {
  const palabra = texto.toLowerCase().slice(-LARGO);
  if (sesion.profesor || palabra.length < LARGO || await sha('deep-end/ver/' + palabra) !== HUELLA) return false;
  try { await db.serProfesor(palabra); } catch { aviso('No se pudo abrir la vista de profesor. Revisa la conexión.', true); return false; }
  sessionStorage.setItem('profesor', '1');
  ir('profesor/alumnos');
  return true;
}
export function dejarDeSerProfesor() { sessionStorage.removeItem('profesor'); ir(''); }

let tecleado = '';
addEventListener('keydown', e => {
  if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest?.('input:not([type=radio]):not([type=checkbox]), textarea, select')) { tecleado = ''; return; }
  tecleado = (tecleado + e.key).slice(-LARGO);
  probarPalabra(tecleado);
});
addEventListener('hashchange', pintar);

conectar().then(pintar).catch(e => {
  console.error(e);
  app.innerHTML = '<p class="cargando">No se pudo conectar con el curso. Revisa tu internet y vuelve a cargar la página.</p>';
});
