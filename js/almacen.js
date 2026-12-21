// Guardado en el propio teléfono (IndexedDB). Nada sale del teléfono.
// "estado": los datos de la app. "respaldos": una copia antes de cada cambio.
const DB = 'control', VER = 1, MAX_RESPALDOS = 80;

let dbP = null;
function abrir() {
  if (!dbP) {
    dbP = new Promise((res, rej) => {
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('estado')) db.createObjectStore('estado');
        if (!db.objectStoreNames.contains('respaldos')) db.createObjectStore('respaldos', { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbP;
}

function tx(store, modo, fn) {
  return abrir().then((db) => new Promise((res, rej) => {
    const t = db.transaction(store, modo), st = t.objectStore(store);
    let out;
    Promise.resolve(fn(st)).then((v) => { out = v; });
    t.oncomplete = () => res(out);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
}
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const cargarEstado = () => tx('estado', 'readonly', (st) => req(st.get('datos')));
export const guardarEstado = (datos) => tx('estado', 'readwrite', (st) => { st.put(datos, 'datos'); });

export async function agregarRespaldo(msg, datos) {
  const id = Date.now();
  await tx('respaldos', 'readwrite', (st) => { st.put({ id, t: new Date().toISOString(), msg, datos }); });
  const ids = await tx('respaldos', 'readonly', (st) => req(st.getAllKeys()));
  if (ids.length > MAX_RESPALDOS) {
    const sobran = ids.slice(0, ids.length - MAX_RESPALDOS);
    await tx('respaldos', 'readwrite', (st) => { sobran.forEach((k) => st.delete(k)); });
  }
  return id;
}
export const listarRespaldos = () => tx('respaldos', 'readonly', (st) => req(st.getAll())).then((l) => l.map((x) => ({ id: x.id, t: x.t, msg: x.msg })).reverse());
export const leerRespaldo = (id) => tx('respaldos', 'readonly', (st) => req(st.get(id)));

export function pedirQueNoSeBorre() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* sin soporte */ }
}
