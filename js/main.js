import { render } from '../vendor/preact.mjs';
import { crearPlantilla } from './plantilla.js';
import { Component, GUARDAR, ESTADO_VACIO, CFG0, migrar, aplicarPaquete } from './logica.js';
import { cargarEstado, guardarEstado, agregarRespaldo, listarRespaldos, leerRespaldo, pedirQueNoSeBorre } from './almacen.js';

export const VERSION = '1.11.2 · paquetes con pendientes y notas';
const raiz = document.getElementById('app');
const pintarPlantilla = crearPlantilla(document.getElementById('tpl'));

const copia = (o) => JSON.parse(JSON.stringify(o));
const datosDe = (st) => { const d = {}; GUARDAR.forEach((k) => { if (st[k] !== undefined) d[k] = st[k]; }); return copia(d); };
const hoyArchivo = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

function aviso(app, msg, prev) { app.setState({ toast: { id: Date.now(), msg, prev: prev || {} } }); setTimeout(() => { if (app.state.toast && app.state.toast.msg === msg) app.setState({ toast: null }); }, 9000); }

function validar(json) {
  if (!json || typeof json !== 'object') return null;
  const d = json.app === 'control' && json.datos ? json.datos : null;
  if (!d || !Array.isArray(d.items) || typeof d.cuentas !== 'object') return null;
  return d;
}

async function iniciar() {
  let guardados = null;
  try { guardados = await cargarEstado(); } catch (e) { console.error(e); }
  let app;
  const respaldar = (msg) => { agregarRespaldo(msg, datosDe(app.state)).catch((e) => console.error('respaldo', e)); };
  const ponerDatos = (d, msg) => {
    const prev = datosDe(app.state);
    d = migrar(d);
    app.setState({ ...ESTADO_VACIO(), ...d, cfg: { ...CFG0(), ...(d.cfg || {}) }, bienvenida: false, sheet: null, tab: 'inicio', sub: null, det: null, rep: null });
    aviso(app, msg, prev);
  };
  app = new Component({
    datos: guardados, primeraVez: !guardados, version: VERSION, tema: 'Claro', acento: 'Índigo',
    respaldar,
    cargarRespaldos: () => listarRespaldos().then((resp) => app.setState({ resp })).catch(() => app.setState({ resp: [] })),
    restaurar: async (id, msg) => {
      const r = await leerRespaldo(id);
      if (!r) { aviso(app, 'Ese respaldo ya no existe.'); return; }
      respaldar('Antes de regresar a: ' + msg);
      ponerDatos(r.datos, 'Regresaste a como estaba antes de: ' + msg);
    },
    exportar: async () => {
      const texto = JSON.stringify({ app: 'control', tipo: 'respaldo', version: 1, fecha: new Date().toISOString(), datos: datosDe(app.state) }, null, 1);
      const nombre = 'control-respaldo-' + hoyArchivo() + '.json';
      const archivo = new File([texto], nombre, { type: 'application/json' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [archivo] })) { await navigator.share({ files: [archivo], title: 'Respaldo de Control' }); aviso(app, 'Respaldo listo: guárdalo donde quieras.'); return; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      const url = URL.createObjectURL(archivo), a = document.createElement('a');
      a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      aviso(app, 'Respaldo descargado: ' + nombre);
    },
    importar: () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.json,application/json,text/plain';
      inp.onchange = async () => {
        const f = inp.files && inp.files[0]; if (!f) return;
        let d = null, json = null;
        try { json = JSON.parse(await f.text()); } catch (e) { json = null; }
        if (json && json.app === 'control' && json.tipo === 'agregar') {
          try {
            const prev = datosDe(app.state), r = aplicarPaquete(prev, json);
            respaldar('Antes de agregar ' + f.name);
            app.setState({ items: r.datos.items, pend: r.datos.pend, done: r.datos.done, nextEv: r.datos.nextEv, bienvenida: false, sheet: null, tab: 'inicio', sub: null, det: null, rep: null });
            aviso(app, 'Agregado: ' + r.nuevos + ' nuevos y ' + r.cambiados + ' completados. Lo demás quedó igual.', prev);
          } catch (e) { console.error(e); aviso(app, 'No se pudo agregar ese archivo. No se cambió nada.'); }
          return;
        }
        d = validar(json);
        if (!d) { aviso(app, 'Ese archivo no es un respaldo de Control.'); return; }
        respaldar('Antes de cargar el archivo ' + f.name);
        ponerDatos(d, 'Datos cargados de ' + f.name + '. Revisa que los saldos estén al día.');
      };
      inp.click();
    }
  });

  let ultimoGuardado = guardados ? JSON.stringify(datosDe(app.state)) : '', espera = null, tabAntes = null, pendiente = false;
  const guardar = () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      if (app.state.bienvenida) return;
      const txt = JSON.stringify(datosDe(app.state));
      if (txt === ultimoGuardado) return;
      guardarEstado(JSON.parse(txt)).then(() => { ultimoGuardado = txt; }).catch((e) => { console.error(e); aviso(app, 'No se pudo guardar en el teléfono. Revisa el espacio libre.'); });
    }, 250);
  };
  const pintar = () => {
    pendiente = false;
    try { render(pintarPlantilla(app.renderVals()), raiz); } catch (e) {
      console.error(e);
      if (app.state.sheet || app.state.tab !== 'inicio') { app.setState({ sheet: null, tab: 'inicio', toast: { id: Date.now(), msg: 'Algo falló en esa pantalla. Tus datos están a salvo.', prev: {} } }); }
      return;
    }
    const t = app.state.tab + '|' + (app.state.sub ? app.state.sub.name : '') + '|' + (app.state.cuentaSel || '');
    if (t !== tabAntes) { const sc = raiz.querySelector('.scroll'); if (sc && tabAntes !== null) sc.scrollTop = 0; tabAntes = t; }
    guardar();
  };
  // Se pinta después de que termina el toque (no a la mitad), para que un botón nuevo no reciba el mismo toque.
  app._alCambiar = () => { if (!pendiente) { pendiente = true; setTimeout(pintar, 0); } };
  // Si llega un toque o una tecla y hay algo por pintar, se pinta antes, para que el botón use los datos al día.
  ['pointerdown', 'click', 'keydown', 'focusin'].forEach((t) => document.addEventListener(t, () => { if (pendiente) pintar(); }, true));
  raiz.textContent = '';
  pintar();
  pedirQueNoSeBorre();
  const diaAbierto = new Date().toDateString();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && new Date().toDateString() !== diaAbierto) location.reload(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(espera); const txt = JSON.stringify(datosDe(app.state)); if (txt !== ultimoGuardado && !app.state.bienvenida) guardarEstado(JSON.parse(txt)).then(() => { ultimoGuardado = txt; }); } });
  window.__control = app;
}

iniciar();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
