// Lee en voz alta con la mejor voz en inglés que tenga el aparato.

// De la más natural a la menos: neuronales de Edge y Apple, luego las de Google y las del sistema.
const GUSTOS = [/natural/i, /premium/i, /enhanced|mejorada/i, /^Google US/i, /Ava|Zoe|Allison|Evan|Nathan/i, /Samantha/i, /^Google/i];
const RARAS = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Fred|Good News|Jester|Junior|Kathy|Organ|Ralph|Superstar|Trinoids|Whisper|Zarvox|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|eSpeak/i;
// Devuelve false si el aparato no puede hablar.
export function decir(texto, velocidad = 1) {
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

export function callar() { window.speechSynthesis?.cancel(); }
window.speechSynthesis?.getVoices();
