// Iconos, sonidos y confeti. Todo dibujado aquí, sin imágenes externas.
import { h } from './util.js';

const I = {
  opcion: '<circle cx="5.5" cy="7" r="2.5" fill="currentColor"/><path d="M11 7h9M11 17h9"/><circle cx="5.5" cy="17" r="2"/>',
  varias: '<rect x="3" y="4" width="6" height="6" rx="1.5"/><path d="M4.8 7l1 1 2-2M13 7h8M13 17h8"/><rect x="3" y="14" width="6" height="6" rx="1.5"/><path d="M4.8 17l1 1 2-2"/>',
  vf: '<path d="M3 12.5l3 3 5-6M15 9.5l6 6M21 9.5l-6 6"/>',
  escrita: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM13.5 7l3.5 3.5"/>',
  completar: '<path d="M3 17h5M16 17h5M3 9h4M11 9h10"/><path d="M11 19v-5h2v5z" fill="currentColor"/>',
  banco: '<rect x="3" y="13" width="8" height="7" rx="2"/><rect x="13" y="13" width="8" height="7" rx="2" fill="currentColor"/><path d="M4 7h16"/>',
  ordenar: '<path d="M7 4v16M7 20l-3.5-3.5M7 20l3.5-3.5M17 20V4M17 4l-3.5 3.5M17 4l3.5 3.5"/>',
  clasificar: '<path d="M3 11h8v9H3zM13 11h8v9h-8z"/><circle cx="7" cy="5.5" r="2" fill="currentColor"/><circle cx="17" cy="5.5" r="2" fill="currentColor"/>',
  emparejar: '<circle cx="5" cy="6" r="2.5" fill="currentColor"/><circle cx="19" cy="18" r="2.5" fill="currentColor"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="6" r="2.5"/><path d="M7 8l10 8"/>',
  corregir: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M8.5 8.5l4 4M12.5 8.5l-4 4"/>',
  escuchar: '<path d="M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  abierta: '<path d="M4 5h16M4 10h16M4 15h10M4 20h6"/>',
  llama: '<path d="M12 2.5c.6 3.8 6 6 6 11.3A6 6 0 0 1 12 21a6 6 0 0 1-6-6.2c0-2.6 1.4-4 2.3-5.3.5 1.3 1.2 1.9 2 2.1C10 8.5 10.5 5 12 2.5z" fill="currentColor"/>',
  estrella: '<path d="M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z" fill="currentColor"/>',
  rayo: '<path d="M13.5 2.5L5 13.5h5.5L9.5 21.5 19 10h-6z" fill="currentColor"/>',
  libro: '<path d="M12 6.5C10 4.8 7 4.5 3.5 5v13c3.5-.5 6.5-.2 8.5 1.5 2-1.7 5-2 8.5-1.5V5c-3.5-.5-6.5-.2-8.5 1.5zM12 6.5v13"/>',
  si: '<path d="M4.5 12.5l5 5L19.5 7"/>', no: '<path d="M6 6l12 12M18 6L6 18"/>',
  mitad: '<path d="M5 12h14"/>', espera: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  trofeo: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.5c0 3 1 5 4 5M17 6h3.5c0 3-1 5-4 5M12 15v4M8 20.5h8"/>',
  tortuga: '<path d="M3 16c0-5 3-8 7.5-8S17 11 17 15l3-.5c1.5-.5 1.5-3 0-3.5M3 16h14M6 16v3M14 16v3"/>',
  mas: '<path d="M12 5v14M5 12h14"/>', basura: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  arriba: '<path d="M5 15l7-7 7 7"/>', abajo: '<path d="M5 9l7 7 7-7"/>', atras: '<path d="M15 5l-7 7 7 7"/>', adelante: '<path d="M9 5l7 7-7 7"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V4H4v12h4"/>', ojo: '<path d="M2.5 12c2.5-4.5 6-6.5 9.5-6.5s7 2 9.5 6.5c-2.5 4.5-6 6.5-9.5 6.5S5 16.5 2.5 12z"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/>',
  chispa: '<path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="currentColor"/>', salir: '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9.5"/>',
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 2.5-6 6-6s6 2 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3 2.7 3 5.5"/>', enlace: '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.5-5.5L12 7.5M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.5 5.5L12 16.5"/>',
  sonido: '<path d="M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5z"/><path d="M16 9a4.5 4.5 0 0 1 0 6"/>', mudo: '<path d="M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>', repetir: '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 3.5V8h4.5"/>',
};
export const icono = (n, clase = '') => h('span', { class: 'ico ' + clase, 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${I[n] || ''}</svg>` });

// Icono dentro de una pieza de color.
export const pieza = (n, color = 'verde', clase = '') => h('span', { class: `pieza ${color} ${clase}` }, icono(n));

/* Sonidos cortos: acierto y error son grabaciones secas; lo demás son notas */
let ctx;
export const silencio = { get si() { return localStorage.getItem('mudo') === '1'; }, set si(v) { localStorage.setItem('mudo', v ? '1' : '0'); } };
const NOTAS = { toque: [[520, 0, .05, .05]], fin: [[523, 0, .14, .13], [659, .12, .14, .13], [784, .24, .14, .13], [1047, .36, .5, .14]] };
const GRABADOS = { bien: ['plop', 1], casi: ['plop', .72], mal: ['madera', 1] }, cintas = {};
const cargar = n => cintas[n] ??= fetch(`sonidos/${n}.wav`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).catch(() => { delete cintas[n]; });
export async function suena(cual) {
  if (silencio.si) return;
  try {
    ctx ??= new AudioContext(); ctx.resume();
    cargar('plop'); cargar('madera');
    if (GRABADOS[cual]) {
      const [n, velocidad] = GRABADOS[cual], cinta = await cargar(n), s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = cinta; s.playbackRate.value = velocidad; g.gain.value = .6;
      s.connect(g).connect(ctx.destination); s.start();
      return;
    }
    for (const [f, t, d, v] of NOTAS[cual]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), a = ctx.currentTime + t;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + .012); g.gain.exponentialRampToValueAtTime(.01, a + d);
      o.connect(g).connect(ctx.destination); o.start(a); o.stop(a + d + .02);
    }
  } catch { /* sin audio no pasa nada */ }
}

export function confeti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const C = ['#18A55E', '#8A63F4', '#FF7A66', '#45B5F0', '#FFB938', '#F26FA6'];
  const caja = h('div', { class: 'confeti', 'aria-hidden': 'true' }, Array.from({ length: 70 }, (_, i) => h('i', { style: {
    '--x': Math.random() * 100 + 'vw', '--d': Math.random() * .6 + 's', '--t': 1.8 + Math.random() * 1.6 + 's', '--g': Math.random() * 900 - 450 + 'deg', '--v': Math.random() * 160 - 80 + 'px', background: C[i % 6] } })));
  document.body.append(caja); setTimeout(() => caja.remove(), 4200);
}
