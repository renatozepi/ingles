// Preguntarle a Claude por la tarjeta de la guía que se está leyendo.
import { h, llenar, esc } from './util.js';
import { icono } from './arte.js';
import { preguntar } from './corrector.js';
import { frase } from './alumno.js';

const negrita = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b lang="en">$1</b>').replace(/\*|~~/g, '');
// Las preguntas y respuestas de una tarjeta. También las pinta el profesor cuando sigue al alumno.
export const charla = C => C.map(c => h('div', { class: 'turno' }, h('p', { class: 'duda-p' }, c.p),
  c.r ? h('div', { class: 'duda-r' }, h('p', { html: negrita(c.r) }), (c.ej || []).map(frase)) : h('div', { class: 'regla-ia espera', 'aria-label': 'Pensando la respuesta' }, h('i'), h('i'), h('i'))));

// alCambiar recibe la conversación cada vez que crece, para que el profesor la vea.
export function caja({ leccion, guia, tarjeta, alCambiar }) {
  const C = [], dicho = h('div', { class: 'charla', 'aria-live': 'polite' });
  const campo = h('input', { class: 'campo', type: 'text', maxlength: 300, placeholder: '¿Qué no entiendes?', 'aria-label': 'Tu pregunta', autocomplete: 'off', enterkeyhint: 'send', oninput: () => { enviar.disabled = espera || !campo.value.trim(); } });
  const enviar = h('button', { class: 'boton cuadrado', 'aria-label': 'Enviar', disabled: true }, icono('arriba'));
  let espera = false;
  const pinta = () => { llenar(dicho, charla(C)); alCambiar?.(C); };
  const mandar = async e => {
    e.preventDefault();
    const p = campo.value.trim();
    if (!p || espera) return;
    espera = enviar.disabled = true; campo.value = '';
    const antes = C.filter(c => c.r).slice(-4), c = { p };
    C.push(c); pinta();
    form.scrollIntoView({ block: 'end', behavior: 'smooth' });
    try { const y = await preguntar({ leccion, guia, tarjeta, respuesta: p, charla: antes.map(x => `Estudiante: ${x.p}\nTú: ${x.r}`).join('\n') }); c.r = y.respuesta; c.ej = y.ejemplos; }
    catch { C.pop(); campo.value = p; }
    espera = false; pinta(); enviar.disabled = !campo.value.trim();
    if (!c.r) dicho.append(h('p', { class: 'fallo-red', role: 'alert' }, 'No hubo respuesta. Prueba otra vez.'));
    form.scrollIntoView({ block: 'end', behavior: 'smooth' });
    if (matchMedia('(hover: hover)').matches && form.isConnected) campo.focus({ preventScroll: true });
  };
  const form = h('form', { class: 'duda-f', hidden: true, onsubmit: mandar }, campo, enviar);
  const abrir = h('button', { type: 'button', class: 'boton blanco', onclick: () => { abrir.hidden = true; form.hidden = false; campo.focus(); } }, icono('chispa'), 'Preguntar');
  return { el: h('section', { class: 'duda', 'aria-label': 'Preguntar sobre esta tarjeta' }, dicho, abrir, form), avisar: () => C.length && alCambiar?.(C) };
}
