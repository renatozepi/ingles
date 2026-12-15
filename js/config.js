// Datos de conexión de Firebase. Mientras sea null, todo se guarda solo en este dispositivo.
export const FIREBASE = {
  apiKey: 'AIzaSyB6taymQFNb2SDikAM2uTD9ni_5Q_DNTaI', // Identifica el proyecto; no es secreta. Lo que protege los datos son las reglas.
  authDomain: 'hello-ingles.firebaseapp.com',
  databaseURL: 'https://hello-ingles-default-rtdb.firebaseio.com',
  projectId: 'hello-ingles',
  appId: '1:683509673115:web:930ef12be2d57dc12c6a3e',
};

// Dirección del servicio de la carpeta corrector/ (correcciones con Claude), sin barra al final.
// Con null no hay repaso y las redacciones las califica el profesor.
export const SERVICIO = 'https://hello-corrector.hello-ingles-2026.workers.dev';

// Huella de la palabra del profesor (la palabra no está escrita aquí).
export const HUELLA = '9c2e97d6ed4fdf0051b97c76804aec5ae8f6b1d62320589ea4bd560c3fb547d6';
export const LARGO = 6;
