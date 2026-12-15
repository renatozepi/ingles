# Hello

Curso de inglés con lecciones y quizzes interactivos, para móvil, tablet y computadora.

**Abrir:** https://renatozepi.github.io/ingles/

- `js/preguntas.js`: los 12 formatos de pregunta, su calificación y su validación.
- `js/pregunta-ui.js`: cómo se dibuja y se responde cada formato.
- `js/alumno.js` y `js/profesor.js`: las dos vistas.
- `js/jugar.js`: el quiz en marcha, con el repaso de tres aciertos seguidos y los textos de más del 90 %.
- `js/directo.js`: lo que se está escribiendo ahora, para que el profesor lo vea en vivo.
- `js/voz.js`: lee en voz alta.
- `js/datos.js`: guarda en Firebase o, si no está conectado, en el navegador.
- `corrector/`: servicio de Cloudflare que corrige con Claude (Haiku 5.5) y genera la voz. La clave se guarda allí como secreto.
- `contenido/semilla.json`: lecciones iniciales.
- `herramientas/clase.mjs`: crea quizzes y lee resultados desde la terminal.

## Conectar el corrector
En `corrector/`: `npm install`, `npx wrangler login`, `npx wrangler secret put ANTHROPIC_API_KEY` y `npx wrangler deploy`.
La dirección que devuelve va en `SERVICIO`, en `js/config.js`.

Sonidos: burbuja (Freesound 221091) y bloque de madera (Freesound 218460), ambos CC0.
