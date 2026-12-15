export function h(tag, props, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (['value', 'checked', 'selected', 'disabled'].includes(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat(Infinity).filter(x => x != null && x !== false));
  return el;
}

// Como replaceChildren, pero se salta los huecos (null, false).
export const llenar = (el, ...hijos) => el.replaceChildren(...hijos.flat(Infinity).filter(x => x != null && x !== false));

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const lista = obj => Object.entries(obj || {}).filter(([, v]) => v).map(([id, v]) => ({ ...v, id }));
export const porOrden = (a, b) => (a.orden ?? 0) - (b.orden ?? 0) || (a.creado ?? 0) - (b.creado ?? 0);
export const copia = x => JSON.parse(JSON.stringify(x));
export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export async function sha(texto) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function barajar(n, semilla) {
  const r = azar(semilla), v = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
  if (n > 2 && v.every((x, i) => x === i)) v.push(v.shift());
  return v;
}

export function cuando(ms) {
  if (!ms) return '';
  const d = new Date(ms), dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 864e5);
  const hora = d.toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' });
  if (dias === 0) return `hoy a las ${hora}`;
  if (dias === 1) return `ayer a las ${hora}`;
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}
export function duracion(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`;
}

export function aviso(texto, mal) {
  const el = h('div', { class: 'aviso' + (mal ? ' mal' : '') }, texto);
  document.getElementById('avisos').append(el);
  setTimeout(() => el.remove(), 3600);
}

export function dialogo(contenido, clase = '') {
  const d = h('dialog', { class: clase }, contenido);
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.showModal();
  return d;
}
export function confirmar(titulo, texto, accion) {
  return new Promise(res => {
    let si = false;
    const grave = /^(Eliminar|Salir sin)/.test(accion);
    const d = dialogo([
      h('h2', {}, titulo), h('p', {}, texto),
      h('div', { class: 'fila fin' },
        h('button', { class: 'boton suave', onclick: () => d.close() }, 'Cancelar'),
        h('button', { class: 'boton ' + (grave ? 'peligro' : 'sol'), autofocus: !grave, onclick: () => { si = true; d.close(); } }, accion)),
    ]);
    d.addEventListener('close', () => res(si));
  });
}

// Texto de las lecciones: ## título, - lista, > ejemplo, **negrita**
export function rico(texto) {
  const linea = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/_(.+?)_/g, '<em>$1</em>');
  let html = '', ul = false;
  for (const l of String(texto || '').split('\n')) {
    const esLista = /^- /.test(l);
    if (ul && !esLista) { html += '</ul>'; ul = false; }
    if (esLista) { if (!ul) { html += '<ul>'; ul = true; } html += `<li>${linea(l.slice(2))}</li>`; }
    else if (/^## /.test(l)) html += `<h2>${linea(l.slice(3))}</h2>`;
    else if (/^> /.test(l)) html += `<p class="ejemplo" lang="en">${linea(l.slice(2))}</p>`;
    else if (l.trim()) html += `<p>${linea(l)}</p>`;
  }
  return html + (ul ? '</ul>' : '');
}
