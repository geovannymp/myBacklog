// Capa de datos. La app solo conoce estas funciones, no Firebase:
//   observarSesion, entrar, salir, observarDatos, guardar, borrar, guardarVarios, guardarAjustes
import { firebaseConfig } from './config.js';

export const modoPrueba = !firebaseConfig.apiKey;
export const nuevoId = () => crypto.randomUUID();

const api = modoPrueba ? crearLocal() : await crearFirebase();
export const { observarSesion, entrar, salir, observarDatos, guardar, borrar, guardarVarios, guardarAjustes } = api;

async function crearFirebase() {
  const fb = await import('../vendor/firebase.js');
  const app = fb.initializeApp(firebaseConfig);
  const auth = fb.getAuth(app);
  // Caché local: abre rápido y permite usarla sin conexión.
  const db = fb.initializeFirestore(app, {
    localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }),
  });
  const items = () => fb.collection(db, 'usuarios', auth.currentUser.uid, 'items');
  const ajustes = () => fb.doc(db, 'usuarios', auth.currentUser.uid, 'ajustes', 'app');

  return {
    observarSesion: (cb) => fb.onAuthStateChanged(auth, (u) => cb(u && { nombre: u.displayName, correo: u.email })),
    // Popup y no redirect: Safari bloquea el redirect fuera de Firebase Hosting.
    entrar: () => fb.signInWithPopup(auth, new fb.GoogleAuthProvider()),
    async salir() {
      await fb.signOut(auth);
      // Borra la copia local para no dejar tus datos en el dispositivo.
      await fb.terminate(db);
      await fb.clearIndexedDbPersistence(db).catch(() => {});
      location.reload();
    },
    observarDatos({ alCambiar, alAjustes, alError }) {
      const a = fb.onSnapshot(items(), { includeMetadataChanges: true }, (s) => alCambiar(
        s.docs.map((d) => ({ ...d.data(), id: d.id })),
        { pendientes: s.metadata.hasPendingWrites, sinConexion: s.metadata.fromCache },
      ), alError);
      const b = fb.onSnapshot(ajustes(), (d) => alAjustes(d.data() || {}), () => {});
      return () => { a(); b(); };
    },
    guardar: ({ id, ...datos }) => fb.setDoc(fb.doc(items(), id), datos),
    borrar: (id) => fb.deleteDoc(fb.doc(items(), id)),
    async guardarVarios(lista) {
      for (let i = 0; i < lista.length; i += 400) {
        const lote = fb.writeBatch(db);
        lista.slice(i, i + 400).forEach(({ id, ...d }) => lote.set(fb.doc(items(), id), d));
        await lote.commit();
      }
    },
    guardarAjustes: (d) => fb.setDoc(ajustes(), d, { merge: true }),
  };
}

function crearLocal() {
  const CLAVE = 'mi-estante-prueba';
  let estado = { items: [], ajustes: {} };
  try { estado = JSON.parse(localStorage.getItem(CLAVE)) || estado; } catch { /* sin almacenamiento */ }
  let avisar = () => {};
  const persistir = () => {
    try { localStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* sin almacenamiento */ }
    avisar();
  };
  const poner = (it) => { estado.items = [...estado.items.filter((x) => x.id !== it.id), { ...it }]; };
  return {
    observarSesion: (cb) => cb({ nombre: 'Test mode', correo: '' }),
    entrar: async () => {},
    salir: async () => {},
    observarDatos({ alCambiar, alAjustes }) {
      avisar = () => { alCambiar([...estado.items], {}); alAjustes({ ...estado.ajustes }); };
      avisar();
      return () => { avisar = () => {}; };
    },
    guardar: async (it) => { poner(it); persistir(); },
    borrar: async (id) => { estado.items = estado.items.filter((x) => x.id !== id); persistir(); },
    guardarVarios: async (l) => { l.forEach(poner); persistir(); },
    guardarAjustes: async (d) => { Object.assign(estado.ajustes, d); persistir(); },
  };
}
