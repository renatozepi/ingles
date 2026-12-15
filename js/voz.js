// Lee en voz alta. Con el servicio conectado usa una voz neuronal que se genera en el momento;
// sin él, o si falla, la mejor voz en inglés que tenga el aparato.
import { SERVICIO } from './config.js';

const MUDA = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
const cinta = new Audio(), hechas = new Map();
let turno = 0;
cinta.preservesPitch = true;
// Los móviles solo dejan sonar un audio que ya se tocó una vez.
if (SERVICIO) addEventListener('pointerdown', () => { cinta.src = MUDA; cinta.play().catch(() => {}); }, { once: true });

// De la más natural a la menos: neuronales de Edge y Apple, luego las de Google y las del sistema.
const GUSTOS = [/natural/i, /premium/i, /enhanced|mejorada/i, /^Google US/i, /Ava|Zoe|Allison|Evan|Nathan/i, /Samantha/i, /^Google/i];
const RARAS = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Fred|Good News|Jester|Junior|Kathy|Organ|Ralph|Superstar|Trinoids|Whisper|Zarvox|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|eSpeak/i;
function delAparato(texto, velocidad) {
  const s = window.speechSynthesis;
  if (!s) return false;
  s.cancel();
  const voces = s.getVoices().filter(v => /^en/i.test(v.lang) && !RARAS.test(v.name)), de = v => { const g = GUSTOS.findIndex(x => x.test(v.name)); return (g < 0 ? 99 : g) * 2 + (/US/i.test(v.lang) ? 0 : 1); };
  const u = new SpeechSynthesisUtterance(texto);
  u.voice = voces.sort((a, b) => de(a) - de(b))[0] || null;
  u.lang = u.voice?.lang || 'en-US'; u.rate = velocidad;
  s.speak(u);
  return true;
}

export function callar() { turno++; cinta.pause(); window.speechSynthesis?.cancel(); }

// Devuelve false solo si el aparato no puede hablar de ninguna manera.
export function decir(texto, velocidad = 1) {
  callar();
  if (!SERVICIO) return delAparato(texto, velocidad);
  const mio = turno;
  const pide = hechas.get(texto) || fetch(`${SERVICIO}/voz?t=${encodeURIComponent(texto)}`, { signal: AbortSignal.timeout(8000) })
    .then(r => { if (!r.ok) throw new Error('voz ' + r.status); return r.blob(); }).then(b => URL.createObjectURL(b));
  hechas.set(texto, pide);
  pide.then(u => { if (mio !== turno) return; cinta.src = u; cinta.playbackRate = velocidad; return cinta.play(); })
    .catch(() => { hechas.delete(texto); if (mio === turno) delAparato(texto, velocidad); });
  return true;
}
window.speechSynthesis?.getVoices();
