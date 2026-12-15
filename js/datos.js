// Un solo modo de leer y guardar, con dos almacenes: Firebase (todos los dispositivos, en vivo)
// o este navegador (cuando Firebase no está conectado).
import { FIREBASE } from './config.js';
import { sha } from './util.js';

export const enLaNube = !!FIREBASE;
const limpio = v => v === undefined ? null : JSON.parse(JSON.stringify(v));
export let db;

export async function conectar() {
  db = FIREBASE ? await nube() : await local();
  return db;
}

async function nube() {
  const v = 'https://www.gstatic.com/firebasejs/11.6.0/';
  const [{ initializeApp }, A, D] = await Promise.all([
    import(v + 'firebase-app.js'), import(v + 'firebase-auth.js'), import(v + 'firebase-database.js')]);
  const app = initializeApp(FIREBASE), auth = A.getAuth(app), base = D.getDatabase(app);
  await auth.authStateReady();
  if (!auth.currentUser) await A.signInAnonymously(auth);
  const r = ruta => D.ref(base, ruta);
  return {
    escuchar: (ruta, cb) => D.onValue(r(ruta), s => cb(s.val()), () => cb(null)),
    leer: async ruta => (await D.get(r(ruta))).val(),
    poner: (ruta, valor) => D.set(r(ruta), limpio(valor)),
    unir: (ruta, valor) => D.update(r(ruta), limpio(valor)),
    quitar: ruta => D.remove(r(ruta)),
    ahora: () => Date.now(),
    presencia(ruta) {
      const ref = r(ruta);
      return D.onValue(r('.info/connected'), s => {
        if (s.val()) D.onDisconnect(ref).set(false).then(() => D.set(ref, true));
      });
    },
    serProfesor: async palabra => D.set(r('profesores/' + auth.currentUser.uid), await sha('deep-end/llave/' + palabra)),
  };
}

async function local() {
  const LLAVE = 'deep-end/datos', canal = new BroadcastChannel('deep-end'), oyentes = new Set();
  let arbol = JSON.parse(localStorage.getItem(LLAVE) || '{}');
  const partes = ruta => ruta.split('/').filter(Boolean);
  const ver = ruta => partes(ruta).reduce((n, k) => n?.[k], arbol) ?? null;
  const repartir = () => oyentes.forEach(o => {
    const v = ver(o.ruta), t = JSON.stringify(v);
    if (t !== o.ultimo) { o.ultimo = t; o.cb(v && JSON.parse(t)); }
  });
  const guardar = () => { localStorage.setItem(LLAVE, JSON.stringify(arbol)); canal.postMessage(1); repartir(); };
  const recargar = () => { arbol = JSON.parse(localStorage.getItem(LLAVE) || '{}'); };
  const escribir = (ruta, valor) => {
    const p = partes(ruta), ult = p.pop();
    let n = arbol;
    for (const k of p) n = n[k] ??= {};
    if (valor == null) delete n[ult]; else n[ult] = limpio(valor);
  };
  canal.onmessage = () => { recargar(); repartir(); };

  // Lecciones que vienen con la página: se suman las que falten cuando hay una versión nueva.
  const semilla = await fetch('contenido/semilla.json', { cache: 'no-cache' }).then(x => x.json()).catch(() => null);
  if (semilla && (arbol.version || 0) < semilla.version) {
    if ((arbol.version || 0) < (semilla.limpiarHasta || 0)) arbol = {};
    arbol.lecciones ??= {};
    for (const [id, l] of Object.entries(semilla.lecciones)) {
      const mia = arbol.lecciones[id] ??= { ...l, quizzes: {} };
      mia.quizzes ??= {};
      for (const [q, quiz] of Object.entries(l.quizzes || {})) mia.quizzes[q] ??= quiz;
    }
    arbol.version = semilla.version;
    guardar();
  }
  return {
    escuchar(ruta, cb) {
      const o = { ruta, cb, ultimo: undefined };
      oyentes.add(o);
      queueMicrotask(() => { if (oyentes.has(o) && o.ultimo === undefined) { const v = ver(ruta); o.ultimo = JSON.stringify(v); cb(limpio(v)); } });
      return () => oyentes.delete(o);
    },
    leer: async ruta => limpio(ver(ruta)),
    poner: async (ruta, v) => { recargar(); escribir(ruta, v); guardar(); },
    unir: async (ruta, v) => { recargar(); for (const [k, x] of Object.entries(v)) escribir(ruta + '/' + k, x); guardar(); },
    quitar: async ruta => { recargar(); escribir(ruta, null); guardar(); },
    ahora: () => Date.now(),
    presencia(ruta) {
      const marcar = v => { recargar(); escribir(ruta, v); guardar(); };
      const fuera = () => marcar(false);
      marcar(true);
      addEventListener('pagehide', fuera);
      return () => { removeEventListener('pagehide', fuera); fuera(); };
    },
    serProfesor: async () => {},
  };
}
