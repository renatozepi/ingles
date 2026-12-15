// Servicio de Hello: corrige con Claude y habla con voz natural.
// La clave vive aquí como secreto (ANTHROPIC_API_KEY), nunca en la página.
import Anthropic from '@anthropic-ai/sdk';
import { explicar, practicar, calificarTexto } from './pedidos.js';

const ACCIONES = { explicar, practicar, texto: calificarTexto };
const MAXIMO = 24000;

export default {
  async fetch(pedido, env, ctx) {
    const origen = pedido.headers.get('origin'), vale = (env.PERMITIDOS || '').split(',').includes(origen);
    const cors = { vary: 'origin', ...(vale && { 'access-control-allow-origin': origen, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET, POST' }) };
    const decir = (estado, cuerpo) => new Response(cuerpo ? JSON.stringify(cuerpo) : null, { status: estado, headers: { ...cors, ...(cuerpo && { 'content-type': 'application/json' }) } });
    if (!vale) return decir(403, { error: 'origen' });
    if (pedido.method === 'OPTIONS') return decir(204);
    if (env.LIMITE && !(await env.LIMITE.limit({ key: pedido.headers.get('cf-connecting-ip') || 'local' })).success) return decir(429, { error: 'limite' });

    const url = new URL(pedido.url);
    if (pedido.method === 'GET' && url.pathname === '/voz') return hablar(url, env, ctx, cors, decir);
    if (pedido.method !== 'POST') return decir(405, { error: 'metodo' });

    let d;
    try { const t = await pedido.text(); if (t.length > MAXIMO) return decir(413, { error: 'largo' }); d = JSON.parse(t); } catch { return decir(400, { error: 'json' }); }
    const hacer = Object.hasOwn(ACCIONES, d?.accion) && ACCIONES[d.accion];
    if (!hacer || (d.accion !== 'practicar' && !String(d.respuesta ?? '').trim()) || (d.accion === 'practicar' && !d.regla)) return decir(400, { error: 'datos' });
    try {
      const cliente = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 30000, maxRetries: 1, ...(env.BASE && { baseURL: env.BASE }) });
      return decir(200, await hacer(cliente, d));
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) console.error('La clave de la API no es válida');
      else if (e instanceof Anthropic.RateLimitError) console.error('Límite de la API alcanzado');
      else if (e instanceof Anthropic.APIError) console.error('La API respondió', e.status, e.message);
      else console.error(e.message);
      return decir(502, { error: 'claude' });
    }
  },
};

// Cada frase se genera la primera vez que alguien la pide y queda un día en la memoria de Cloudflare.
async function hablar(url, env, ctx, cors, decir) {
  const t = (url.searchParams.get('t') || '').trim();
  if (!t || t.length > 300) return decir(400, { error: 'datos' });
  const memoria = globalThis.caches?.default, llave = new Request(`https://voz.interno/thalia/${encodeURIComponent(t)}`);
  const ya = await memoria?.match(llave);
  if (ya) return new Response(ya.body, { headers: { ...cors, 'content-type': 'audio/mpeg' } });
  try {
    const audio = await new Response(await env.AI.run('@cf/deepgram/aura-2-en', { text: t, speaker: 'thalia', encoding: 'mp3' })).arrayBuffer();
    if (memoria) ctx.waitUntil(memoria.put(llave, new Response(audio, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=86400' } })));
    return new Response(audio, { headers: { ...cors, 'content-type': 'audio/mpeg' } });
  } catch (e) { console.error('Voz:', e.message); return decir(503, { error: 'voz' }); }
}
