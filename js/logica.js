import { DCLogic } from './dclogic.js';
const _now = new Date();
const TODAY = new Date(_now.getFullYear(), _now.getMonth(), _now.getDate());
const ISO = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const P0 = (iso) => { const p = String(iso || '').split('-').map(Number); return p.length === 3 && p[0] ? new Date(p[0], p[1] - 1, p[2]) : new Date(TODAY); };
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const TISO = ISO(TODAY);
const FRENTES = ['María', 'Dinero', 'Paty', 'Moto', 'Ingresos', 'Casa', 'EXACER', 'Personal'];
const COLORS = { 'María': '#C11574', 'Dinero': '#1570EF', 'Paty': '#6938EF', 'Moto': '#0E9384', 'Ingresos': '#079455', 'Casa': '#B54708', 'EXACER': '#4E5BA6', 'Personal': '#667085' };
const PF0 = () => ({ id: null, title: '', frente: 'María', kind: 'uno', startMode: 'hoy', start: TISO, cada: 'semana', dias: [TODAY.getDay()], diasMes: String(TODAY.getDate()), durMode: 'tiempo', durN: '4', durU: 'meses', end: '', hora: '', horas: '', cuenta: false, dinero: 'ninguno', monto: '', paga: '', medio: '', a: 'Débito' });


// ---- ambulancia: fecha para pedirla y estados ----
// Si el día para pedirla cae en sábado o domingo, se recorre al viernes anterior.
const habil = (d) => (d.getDay() === 6 ? addD(d, -1) : d.getDay() === 0 ? addD(d, -2) : d);
const fechaAmbu = (fecha, dias) => habil(addD(P0(fecha), -dias));
const AMB_EST = {
  'por pedir': { corto: 'Por pedir', t: 'Ambulancia por pedir', c: 'var(--warn)', titulo: 'Pedir ambulancia para: ' },
  proceso: { corto: 'En proceso', t: 'Ambulancia en proceso', c: '#1570EF', titulo: 'Confirmar ambulancia para: ' },
  lista: { corto: 'Confirmada', t: 'Ambulancia confirmada', c: 'var(--ok)', titulo: 'Ambulancia confirmada para: ' },
  fallo: { corto: 'No se pudo', t: 'Sin ambulancia: no se pudo', c: 'var(--red)', titulo: 'Conseguir otra ambulancia para: ' }
};
const ambClave = (c) => (c.ambEstado === 'pedida' ? 'proceso' : AMB_EST[c.ambEstado] ? c.ambEstado : 'por pedir');
const claveHecho = (it) => it.id + '|' + ISO(P0(it.start));

// Cambia el estado de la ambulancia de una cita y deja su recordatorio al día.
export const ponerAmbulancia = (items, done, citaId, estado) => {
  const cita = items.find((x) => x.id === citaId), amb = cita && items.find((x) => x.id === cita.cita.ambId);
  const d = { ...done };
  const nuevos = items.map((x) => {
    if (x.id === citaId) return { ...x, cita: { ...x.cita, ambEstado: estado } };
    if (amb && x.id === amb.id) {
      delete d[claveHecho(x)];
      const start = cita.sinFecha ? TISO : estado === 'fallo' ? TISO : ISO(fechaAmbu(cita.start, cita.cita.ambDias || 7));
      const y = { ...x, start, title: AMB_EST[estado].titulo + cita.title };
      if (estado === 'lista') d[claveHecho(y)] = true;
      return y;
    }
    return x;
  });
  return { items: nuevos, done: d };
};

// ---- paquete de pendientes: AGREGA a lo que ya hay, no reemplaza nada ----
export const aplicarPaquete = (datos, paq) => {
  let items = [...(datos.items || [])], done = { ...(datos.done || {}) }, nid = datos.nextEv || 1, nuevos = 0, cambiados = 0;
  nid = Math.max(nid, 1 + items.reduce((m, x) => (typeof x.id === 'number' && x.id > m ? x.id : m), 0));
  (paq.citas || []).forEach((p) => {
    const sinFecha = !p.fecha;
    const iguales = items.filter((x) => x.cita && x.activo !== false && x.cita.tipo === p.tipo && (sinFecha ? x.sinFecha && x.title === p.titulo : !x.sinFecha && x.start === p.fecha && (!p.titulo || p.tipo === 'Cita' || x.title === p.titulo)));
    let it = iguales.length === 1 ? iguales[0] : iguales.find((x) => x.title === p.titulo);
    const papeles = (p.papeles || []).map((t) => ({ t, ok: false }));
    if (!it) {
      const c = { tipo: p.tipo, turno: '', ref: '', unidad: p.unidad || '', depto: p.depto || '', consultorio: '', medico: p.medico || '', folio: '', motivo: p.motivo || '', nota: p.nota || '', ambNota: p.ambNota || '', resultado: p.resultado || '', papeles, antes: [], pide: p.pide || '', pideQue: p.pideQue || '', vaMaria: !!p.vaMaria, traslado: p.amb ? 'Ambulancia' : '', ambDias: 7 };
      it = { id: nid++, title: p.titulo, frente: 'María', kind: 'uno', start: p.fecha || TISO, sinFecha, hora: p.hora || '', cuenta: true, imp: !!p.importante, cita: c, fotos: [], nota: [c.unidad, c.depto].filter(Boolean).join(' · ') };
      items.push(it); nuevos++;
      if (p.hecha) done[claveHecho(it)] = true;
    } else {
      const c = { ...it.cita };
      ['motivo', 'unidad', 'depto', 'medico', 'nota', 'ambNota'].forEach((k) => { if (!c[k] && p[k]) c[k] = p[k]; });
      c.papeles = [...(c.papeles || []), ...papeles.filter((x) => !(c.papeles || []).some((y) => y.t === x.t))];
      if (p.vaMaria) c.vaMaria = true;
      const i = items.indexOf(it); it = { ...it, cita: c }; items[i] = it; cambiados++;
    }
    if (!p.amb || sinFecha) return;
    const amb = items.find((x) => x.id === it.cita.ambId && x.activo !== false);
    if (!amb) {
      const a = { id: nid++, title: '', frente: 'María', kind: 'uno', start: ISO(fechaAmbu(it.start, it.cita.ambDias || 7)), sinFecha: false, imp: true, cuenta: true, ambDe: it.id, activo: true, nota: 'Cita del ' + P0(it.start).getDate() + ' de ' + ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][P0(it.start).getMonth()] };
      items.push(a);
      items = items.map((x) => (x.id === it.id ? { ...x, cita: { ...x.cita, ambId: a.id, vaMaria: true, traslado: 'Ambulancia' } } : x));
    }
    if (!amb || ambClave(it.cita) === 'por pedir') ({ items, done } = ponerAmbulancia(items, done, it.id, p.amb));
  });
  (paq.items || []).forEach((p) => {
    if (items.some((x) => x.title === p.titulo && x.start === p.fecha)) return;
    items.push({ id: nid++, title: p.titulo, frente: p.frente || 'María', kind: 'uno', start: p.fecha, hora: '', cuenta: true, imp: true, nota: p.nota || '' }); nuevos++;
  });
  const pend = [...(datos.pend || [])];
  (paq.pend || []).forEach((p, i) => {
    if (pend.some((x) => x.frente === p.frente && x.t === p.t)) return;
    pend.push({ id: Date.now() + i, frente: p.frente, tipo: p.tipo || 'Hacer', t: p.t, para: p.para || '', hecho: false, f: ISO(TODAY) }); nuevos++;
  });
  return { datos: { ...datos, items, done, pend, nextEv: nid }, nuevos, cambiados };
};

// Lo que la app guarda en el teléfono (lo demás es de la pantalla y no se guarda).
export const GUARDAR = ['incap', 'items', 'nextEv', 'cuentas', 'tdc', 'tdcMsi', 'moto', 'recibo', 'recibos', 'reciboMonto', 'inicial', 'guardado', 'gastos', 'inv', 'nextId', 'estrategias', 'estrActiva', 'bandeja', 'done', 'filt', 'cards', 'temaLocal', 'acentoLocal', 'grande', 'log', 'cfg', 'tramEst', 'migr', 'tdcFechas', 'edoCta', 'an', 'notaBorr', 'pend'];
// Configuración: textos y números de cada persona. Vienen en el archivo de datos, no en el código.
export const CFG0 = () => ({
  limite: 0, corteTxt: 'por anotar', pagoTxt: 'por anotar', anualidad: 'por anotar', anualidadSub: '', tardio: 'por anotar', tardioSub: '',
  motoTotal: 0, motoPrevios: 0, motoFin: 'por anotar', motoTasa: 'por anotar', motoDias: '', motoPendiente: '', motoNota: '', seguroTxt: '', cancelarTxt: '',
  ids: {}, paty: { q: 'Lo que viene para tu hija', bigSub: '', manut: 'por anotar', dias: 'por anotar' },
  casa: { bigSub: '', rows: [] }, personal: { big: 'Lo tuyo', status: 'por armar' },
  maria: { status: 'sin datos', titulo: 'Sin datos todavía', detalle: 'Carga tus datos para ver cómo va' }, reunidoSub: 'lo que juntas aparte',
  masAdelante: [], tramites: [], info: {}
});
export const ESTADO_VACIO = () => ({
  items: [], nextEv: 1, cuentas: { 'Débito': 0, 'Efectivo': 0, 'Dinero reunido': 0, 'Dinero de María': 0, 'Dinero guardado': 0 }, tdc: 0, tdcMsi: 0, moto: 0, recibo: 0, reciboMonto: 0, recibos: [],
  inicial: { fecha: TISO, cuentas: { 'Débito': 0, 'Efectivo': 0, 'Dinero reunido': 0, 'Dinero de María': 0, 'Dinero guardado': 0 } }, guardado: { donde: '', origen: '' },
  incap: [], pend: [], tramEst: {}, migr: 0, tdcFechas: null, gastos: [], inv: [], nextId: 1, estrategias: [], estrActiva: null, bandeja: [], done: {}, notaBorr: {},
  filt: {}, cards: { urgente: true, semana: true, cuenta: true, maria: true, dinero: true }, temaLocal: null, acentoLocal: null, grande: false, log: []
});
const UI0 = () => ({
  tab: 'inicio', sheet: null, showLater: false, showExport: false, copied: false,
  view: 'Mes', calY: TODAY.getFullYear(), calM: TODAY.getMonth(), sel: TISO, wkSel: null, tlRange: '4 meses',
  files: [], det: null, res: null, resDate: '', noMot: '', sub: null, info: null, q: '', toast: null,
  pf: PF0(), mf: null, rep: null, borrador: null, cdTab: 'Esta semana', ex: { fecha: '', nota: '' },
  sm: { steps: [], nombre: '', editId: null }, movFilt: 'Todo', invTipo: 'Todos', invEst: null,
  an: { text: '', tipo: 'Salida o cita', frente: null, traslado: null },
  pn: { t: '', tipo: 'Hacer', para: '' },
  cf: null, citaFilt: 'Todo', citaLugar: null, inc: null, ni: { name: '', tipo: 'Higiene', qty: '', uso: '', unidad: 'piezas' }, pedSel: {}, pedQty: {}, pc: { monto: '', de: 'Débito' }, resp: [], cuentaSel: null
});

// Ajustes de una sola vez a datos guardados con versiones anteriores
export const migrar = (d0) => {
  let d = d0;
  if ((d.migr || 0) < 14) d = { ...d, items: (d.items || []).map((x) => (x.ejemplo && x.activo !== false ? { ...x, activo: false } : x)), migr: 14 };
  // v1.5: el anaquel empieza a descontar solo desde hoy (no hacia atrás)
  if ((d.migr || 0) < 15) d = { ...d, inv: (d.inv || []).map((a) => ({ cuenta: 'pz', gasto: 'uso', ...a, qtyF: a.qtyF || TISO, usos: a.usos || { [TISO]: 0 } })), migr: 15 };
  // v1.10: si el día para pedir la ambulancia caía en fin de semana, pasa al viernes
  if ((d.migr || 0) < 16) d = { ...d, items: (d.items || []).map((x) => (x.ambDe != null && !x.sinFecha && !(d.done || {})[claveHecho(x)] ? { ...x, start: ISO(habil(P0(x.start))) } : x)), migr: 16 };
  return d;
};

export class Component extends DCLogic {
  constructor(p) {
    super(p);
    this.state = { ...ESTADO_VACIO(), ...UI0(), ...(p.datos || {}) };
    this.state.cfg = { ...CFG0(), ...((p.datos && p.datos.cfg) || {}) };
    this.state.bienvenida = !!p.primeraVez;
    // v1.4: los ejemplos de la maqueta se pausan una sola vez (se pueden volver a poner desde Pausados)
    Object.assign(this.state, migrar(this.state));
  }
  renderVals() {
    const s = this.state, set = (o) => this.setState(o);
    const num = (v) => { const n = parseFloat(String(v).replace(/[$,\s]/g, '')); return isFinite(n) ? n : 0; };
    const fmt = (n) => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fmt0 = (n) => (n < 0 ? '-$' : '$') + Math.round(Math.abs(n)).toLocaleString('es-MX');
    const tema = s.temaLocal || this.props.tema || 'Claro', acento = s.acentoLocal || this.props.acento || 'Índigo', dark = tema === 'Oscuro';
    const acMap = { 'Índigo': 'ac-indigo', 'Verde': 'ac-verde', 'Coral': 'ac-coral', 'Grafito': 'ac-grafito' };
    const t = s.tab, nav = (k) => ({ tab: k, sheet: null });
    const hay = ['Débito', 'Efectivo', 'Dinero reunido', 'Dinero de María'].reduce((a, k) => a + (s.cuentas[k] || 0), 0);
    const ACT = s.items.filter((it) => it.activo !== false && !it.sinFecha);
    const C = { ...CFG0(), ...(s.cfg || {}) }, IDS = C.ids || {};
    const RED = 'var(--red)', WARN = 'var(--warn)', OK = 'var(--ok)';
    const hhmm = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

    // ---- deshacer ----
    const FLK = { cuentas: ['hay'], tdc: ['tdc', 'deuda'], moto: ['moto', 'deuda'], recibo: ['moto'], gastos: ['mov'], inv: ['inv'], items: ['cal'], estrategia: ['estr'], estrategias: ['estr'], recibos: ['moto'], tdcMsi: ['tdc'], reciboMonto: ['moto'], guardado: ['hay'], bandeja: ['band'], done: ['done', 'cal'] };
    const act = (patch, msg, cele, itemId) => {
      if (this.props.respaldar) this.props.respaldar(msg);
      const prev = {}; Object.keys(patch).forEach((k) => { if (k !== 'sheet' && k !== 'tab') prev[k] = s[k]; });
      const id = Date.now(), keys = [];
      Object.keys(patch).forEach((k) => (FLK[k] || []).forEach((x) => keys.push(x)));
      const o = { ...patch, toast: { id, msg, prev }, log: [{ msg, t: hhmm(), f: TISO }, ...s.log].slice(0, 40), fl: { id, keys, itemId: itemId ?? null } };
      if (cele) { o.cele = { id, ...cele }; try { navigator.vibrate && navigator.vibrate([25, 40, 70]); } catch (e) { } setTimeout(() => { if (this.state.cele && this.state.cele.id === id) this.setState({ cele: null }); }, 3200); }
      set(o);
      setTimeout(() => { if (this.state.fl && this.state.fl.id === id) this.setState({ fl: null }); }, cele ? 4200 : 2200);
      setTimeout(() => { if (this.state.toast && this.state.toast.id === id) this.setState({ toast: null }); }, 8000);
    };
    const gl = {}; ['hay', 'tdc', 'moto', 'deuda', 'mov', 'inv', 'cal', 'estr', 'band', 'done'].forEach((k) => { gl[k] = s.fl && s.fl.keys.includes(k) && !s.cele ? 'glow' : ''; });
    const undo = () => { const tt = s.toast; if (!tt) return; if (this.props.respaldar) this.props.respaldar('Antes de deshacer: ' + tt.msg); set({ ...tt.prev, toast: null, cele: null, fl: null, log: [{ msg: 'Deshecho: ' + tt.msg, t: hhmm(), f: TISO }, ...s.log].slice(0, 40) }); };

    // ---- fechas ----
    const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const DN = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'], DNS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const dd = (a, b) => Math.round((b - a) / 86400000);
    const fD = (d) => d.getDate() + ' ' + MES[d.getMonth()] + (d.getFullYear() !== TODAY.getFullYear() ? ' ' + d.getFullYear() : '');
    const whenTxt = (d) => { const n = dd(TODAY, d); return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : DNS[d.getDay()] + ' ' + fD(d); };
    const addU = (d, n, u) => u === 'días' ? addD(d, n) : u === 'semanas' ? addD(d, 7 * n) : u === 'meses' ? new Date(d.getFullYear(), d.getMonth() + n, d.getDate()) : new Date(d.getFullYear() + n, d.getMonth(), d.getDate());
    const diasDe = (v) => String(v || '').split(/[^0-9]+/).map(Number).filter((x) => x >= 1 && x <= 31);
    const endOf = (it) => { const st = P0(it.start); if (it.kind === 'uno') return st; if (it.durMode === 'sinfin') return null; if (it.durMode === 'hasta') return it.end ? P0(it.end) : st; return addD(addU(st, Math.max(1, num(it.durN)), it.durU || 'días'), -1); };
    const matches = (it, d, st) => {
      if (it.cada === 'dia') return true;
      if (it.cada === 'semana') return (it.dias || []).includes(d.getDay());
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      if (it.cada === 'quincena') return d.getDate() === 15 || d.getDate() === last;
      if (it.cada === 'mes') return diasDe(it.diasMes).some((x) => x === d.getDate() || (x > last && d.getDate() === last));
      if (it.cada === 'anio') return d.getMonth() === st.getMonth() && d.getDate() === st.getDate();
      return false;
    };
    const occ = (it, from, to) => {
      if (it.kind === 'periodo') return [];
      const st = P0(it.start);
      if (it.kind === 'uno') return st >= from && st <= to ? [st] : [];
      const en = endOf(it), a = st > from ? st : from, b = en && en < to ? en : to, out = [];
      for (let d = a; d <= b; d = addD(d, 1)) if (matches(it, d, st)) out.push(d);
      return out;
    };
    const covers = (it, d) => { if (it.kind !== 'periodo') return false; const st = P0(it.start), en = endOf(it); return d >= st && d <= en; };
    const nextOcc = (it) => occ(it, TODAY, addD(TODAY, 400))[0] || null;
    const cdOf = (it) => {
      if (it.kind === 'periodo') { const st = P0(it.start), en = endOf(it); if (TODAY < st) { const n = dd(TODAY, st); return n === 1 ? 'empieza mañana' : 'empieza en ' + n + ' días'; } if (TODAY <= en) { const n = dd(TODAY, en); return n === 0 ? 'último día' : 'quedan ' + n + (n === 1 ? ' día' : ' días'); } return 'ya terminó'; }
      const d = nextOcc(it); if (!d) return 'sin fechas próximas'; const n = dd(TODAY, d); return n === 0 ? 'es hoy' : n === 1 ? 'mañana' : 'faltan ' + n + ' días';
    };
    const ruleTxt = (it) => {
      const st = P0(it.start), en = endOf(it);
      const hora = it.hora ? ' · ' + it.hora + (num(it.horas) ? ' (' + num(it.horas) + ' h)' : '') : (num(it.horas) ? ' · ' + num(it.horas) + ' h' : '');
      if (it.kind === 'uno') return DN[st.getDay()] + ' ' + fD(st) + hora;
      if (it.kind === 'periodo') return 'Del ' + fD(st) + ' al ' + fD(en) + ' · ' + (dd(st, en) + 1) + ' días';
      let r = '';
      if (it.cada === 'dia') r = 'Cada día';
      else if (it.cada === 'semana') { const ds = (it.dias || []).slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((x) => DN[x]); r = ds.length ? 'Cada ' + (ds.length > 1 ? ds.slice(0, -1).join(', ') + ' y ' + ds[ds.length - 1] : ds[0]) : 'Elige los días de la semana'; }
      else if (it.cada === 'quincena') r = 'Cada quincena (días 15 y último)';
      else if (it.cada === 'mes') { const ds = diasDe(it.diasMes).map((x) => x >= 28 ? (x === 31 ? 'último' : String(x)) : String(x)); r = 'Cada mes, día' + (ds.length > 1 ? 's ' + ds.join(' y ') : ' ' + (ds[0] || '?')); }
      else if (it.cada === 'anio') r = 'Cada año, ' + fD(st).replace(/ \d{4}$/, '');
      if (!en) return r + hora + ' · desde ' + fD(st) + ', sin fin';
      const c = occ(it, st, en).length;
      return r + hora + ' · del ' + fD(st) + ' al ' + fD(en) + ' · ' + c + (c === 1 ? ' vez' : ' veces');
    };
    const moneyTxt = (it) => {
      const m = num(it.monto); if (!it.dinero || it.dinero === 'ninguno' || m <= 0) return '';
      const st = P0(it.start), en = endOf(it), pre = it.dinero === 'ingreso' ? 'Te pagan ' : 'Pagas ';
      if (it.kind === 'uno') return pre + fmt0(m);
      if (!en) { const c = occ(it, TODAY, addD(TODAY, 364)).length; return pre + fmt(m) + ' cada vez · ' + fmt0(c * m) + ' al año · ' + fmt0(c * m / 12) + ' al mes'; }
      const c = occ(it, st, en).length, meses = Math.max(1, dd(st, en) / 30.4), h = num(it.horas);
      return pre + fmt(m) + ' cada vez · ' + fmt0(c * m) + ' en total · ' + fmt0(c * m / meses) + ' al mes aprox.' + (h ? ' · ' + (c * h) + ' h en total' : '');
    };
    const colorOf = (it) => it.bor ? '#F63D68' : (COLORS[it.frente] || '#667085');
    const vis = (it) => it.bor || s.filt[it.frente] !== false;
    const doneKey = (it, d) => it.id + '|' + ISO(d);

    // ---- abrir fichas ----
    const openDet = (it, d) => () => set({ sheet: 'det', det: { id: it.id, iso: ISO(d || nextOcc(it) || P0(it.start)) }, res: null, resDate: '', noMot: '', files: [], resTxt: null, pasoTxt: '', detTog: {} });
    const openTram = (i) => () => set({ sheet: 'det', det: { tram: i }, res: null, resDate: '', noMot: '', files: [] });
    const openProg = (preset) => set({ sheet: 'prog', pf: { ...PF0(), ...(preset || {}) } });

    // datos de la cita detrás de un renglón (la cita misma, o la cita de un aviso de ambulancia)
    const citaDe = (it) => (it.cita ? it : it.ambDe != null ? s.items.find((x) => x.id === it.ambDe && x.cita) : null);
    const extraCita = (it) => {
      const p = citaDe(it), c = p && p.cita;
      const amb = c && c.ambId && s.items.some((x) => x.id === c.ambId && x.activo !== false) ? AMB_EST[ambClave(c)] : null;
      return { hasMot: !!(c && c.motivo), mot: c && c.motivo ? 'A qué vas: ' + c.motivo : '', hasAmb: !!amb, ambT: amb ? '● ' + amb.t : '', ambC: amb ? amb.c : 'var(--mut)' };
    };
    const rowOf = (it, d, extra) => {
      const k = doneKey(it, d), isDone = !!s.done[k], hasM = it.dinero && it.dinero !== 'ninguno' && num(it.monto) > 0;
      let sub = (it.ap || it.frente) + (it.hora ? ' · ' + it.hora : '') + (hasM ? ' · ' + (it.dinero === 'ingreso' ? '+' : '') + fmt0(num(it.monto)) : (it.nota ? ' · ' + it.nota : ''));
      if (it.kind === 'periodo') { const st = P0(it.start), en = endOf(it); sub = it.frente + ' · día ' + (dd(st, d) + 1) + ' de ' + (dd(st, en) + 1); }
      return { ...extraCita(it), color: colorOf(it), title: it.title, sub, right: extra || whenTxt(d), tag: isDone ? 'hecho' : (it.imp ? 'importante' : (it.cuenta ? cdOf(it) : '')), tagColor: isDone ? OK : (it.imp ? WARN : 'var(--mut)'), op: isDone ? 0.55 : 1, deco: isDone ? 'line-through' : 'none', open: openDet(it, d), d, gl: s.fl && s.fl.itemId === it.id && !s.cele ? 'glow' : '' };
    };

    // lo de incapacidad vive en su propia tarjeta de Inicio
    const esSolInc = (it) => !!(it.cita && it.cita.tipo === 'Solicitud' && it.cita.pide === 'Incapacidad');
    const deIncap = (it) => it.incapId != null || esSolInc(it) || (it.urg && /incapacidad/i.test(it.title));

    // ---- próximos 7 días ----
    const wkEnd = addD(TODAY, 6);
    const wkAll = [];
    ACT.forEach((it) => {
      if (it.urg || deIncap(it)) return;
      occ(it, TODAY, wkEnd).forEach((d) => wkAll.push(rowOf(it, d)));
      if (it.kind === 'periodo' && it.incapId == null) { const st = P0(it.start), en = endOf(it); if (st <= wkEnd && en >= TODAY && dd(st, en) <= 31) { const d = st > TODAY ? st : TODAY; wkAll.push({ ...rowOf(it, d), right: whenTxt(d), tag: cdOf(it), tagColor: 'var(--mut)' }); } }
    });
    // lo atrasado no se pierde: ambulancias sin confirmar y vueltas sin hacer se quedan en hoy
    ACT.forEach((it) => {
      if (it.urg || deIncap(it) || it.sinFecha || it.kind !== 'uno' || P0(it.start) >= TODAY || s.done[doneKey(it, P0(it.start))]) return;
      const p = it.ambDe != null ? citaDe(it) : null;
      const amb = p && p.activo !== false && !p.sinFecha && P0(p.start) >= TODAY && ambClave(p.cita) !== 'lista';
      const vuelta = it.cita && (it.cita.tipo === 'Solicitud' || it.cita.tipo === 'Trámite');
      if (amb || vuelta) wkAll.push({ ...rowOf(it, TODAY, 'atrasado'), d: TODAY, open: openDet(it, P0(it.start)), tag: 'desde ' + fD(P0(it.start)), tagColor: RED });
    });
    wkAll.sort((a, b) => a.d - b.d);
    const wk = [];
    for (let i = 0; i < 7; i++) {
      const d = addD(TODAY, i), iso = ISO(d), on = s.wkSel === iso;
      const dots = wkAll.filter((r) => ISO(r.d) === iso).map((r) => r.color).slice(0, 3);
      wk.push({ dn: i === 0 ? 'hoy' : DNS[d.getDay()], n: d.getDate(), dots, bg: on ? 'var(--ac)' : (i === 0 ? 'var(--acs)' : 'var(--sf)'), fg: on ? '#fff' : 'inherit', bd: on ? 'var(--ac)' : 'var(--line)', aria: DN[d.getDay()] + ' ' + d.getDate() + ', ' + dots.length + ' cosas', pick: () => set({ wkSel: on ? null : iso }) });
    }
    const wkList = s.wkSel ? wkAll.filter((r) => ISO(r.d) === s.wkSel) : wkAll;
    const wkHint = s.wkSel ? (wkList.length ? 'Solo el ' + whenTxt(P0(s.wkSel)) + '. Toca otra vez el día para ver toda la semana.' : 'Nada el ' + whenTxt(P0(s.wkSel)) + '. Toca otra vez el día para ver toda la semana.') : 'Toca un día para ver solo ese día. Toca un renglón para abrir su ficha.';

    const cuentaReg = ACT.filter((it) => !deIncap(it) && it.cuenta && cdOf(it) !== 'ya terminó' && cdOf(it) !== 'sin fechas próximas').map((it) => { const n = it.kind === 'periodo' ? dd(TODAY, P0(it.start)) : dd(TODAY, nextOcc(it)); return { title: it.title.replace(/ \(ejemplo\)/, ''), cd: cdOf(it), color: colorOf(it), n, open: openDet(it, null) }; }).sort((a, b) => a.n - b.n).slice(0, 5);

    const urg = ACT.find((it) => it.urg);
    const urgDone = urg && s.done[doneKey(urg, P0(urg.start))];

    // ---- borrador (simular fechas en el calendario) ----
    const BOR = s.borrador ? { ...s.borrador, id: 'bor', bor: true, monto: num(s.borrador.monto), activo: true } : null;
    const borSt = BOR ? P0(BOR.start) : null, borEn = BOR ? (endOf(BOR) || addD(borSt, 365)) : null;
    const inBor = (d) => !!BOR && d >= borSt && d <= borEn;
    const semTxt = (n) => n < 7 ? n + (n === 1 ? ' día' : ' días') : (n % 7 === 0 ? (n / 7) + (n === 7 ? ' semana' : ' semanas') : Math.floor(n / 7) + (Math.floor(n / 7) === 1 ? ' semana' : ' semanas') + ' y ' + (n % 7) + (n % 7 === 1 ? ' día' : ' días'));
    const borAjustar = () => set({ sheet: 'prog', pf: { ...PF0(), ...s.borrador, monto: s.borrador && s.borrador.monto ? String(s.borrador.monto) : '' } });
    const CALI = ACT.filter(vis).concat(BOR ? [BOR] : []);
    const openCal = (it, d) => it.bor ? borAjustar : openDet(it, d);
    const isoWeek = (d) => { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7)); const w1 = new Date(t.getFullYear(), 0, 4); return 1 + Math.round((dd(w1, t) - 3 + ((w1.getDay() + 6) % 7)) / 7); };
    const extrasIn = (it, a, b) => (it.extras || []).map((x) => ({ d: P0(x.fecha), nota: x.nota || 'Fecha especial' })).filter((x) => x.d >= a && x.d <= b);

    // ---- calendario mes ----
    const first = new Date(s.calY, s.calM, 1), lastDay = new Date(s.calY, s.calM + 1, 0);
    const lead = (first.getDay() + 6) % 7, gStart = addD(first, -lead);
    const cells = Math.ceil((lead + lastDay.getDate()) / 7) * 7, gEnd = addD(gStart, cells - 1);
    const dotMap = {}, pushDot = (k, o) => { (dotMap[k] = dotMap[k] || []).push(o); };
    CALI.forEach((it) => {
      occ(it, gStart, gEnd).forEach((d) => pushDot(ISO(d), { bg: colorOf(it), bd: 'none' }));
      extrasIn(it, gStart, gEnd).forEach((x) => pushDot(ISO(x.d), { bg: 'transparent', bd: '2px solid ' + colorOf(it) }));
    });
    const borMon = BOR ? addD(borSt, -((borSt.getDay() + 6) % 7)) : null;
    const weeks = [];
    for (let w = 0; w < cells / 7; w++) {
      const ws = addD(gStart, w * 7), we = addD(ws, 6), dys = [];
      const enBor = BOR && we >= borSt && ws <= borEn;
      for (let i = 0; i < 7; i++) {
        const d = addD(ws, i), iso = ISO(d), inM = d.getMonth() === s.calM, sel = s.sel === iso, today = iso === TISO, b = inBor(d), dots = dotMap[iso] || [];
        dys.push({ n: d.getDate(), dots: dots.slice(0, 4), bg: sel ? 'var(--ac)' : (b ? 'rgba(246,61,104,.13)' : (today ? 'var(--acs)' : 'transparent')), fg: sel ? '#fff' : 'inherit', op: inM ? 1 : 0.4, weight: today || sel ? 700 : 500, ring: today && !sel ? 'inset 0 0 0 2px var(--ac)' : 'none',
          aria: DN[d.getDay()] + ' ' + d.getDate() + ' de ' + MESL[d.getMonth()] + (dots.length ? ', ' + dots.length + ' cosas' : '') + (b ? ', dentro de lo que simulas' : ''), pick: () => set({ sel: iso, calY: d.getFullYear(), calM: d.getMonth() }) });
      }
      weeks.push({ lbl: enBor ? 'S' + (Math.floor(dd(borMon, ws) / 7) + 1) : String(isoWeek(ws)), wc: enBor ? '#F63D68' : 'var(--mut)', days: dys });
    }
    const mSpan = lastDay.getDate();
    const periodos = CALI.filter((it) => it.kind === 'periodo' && it.incapId == null).map((it) => {
      const st = P0(it.start), en = endOf(it); if (en < first || st > lastDay) return null;
      const a = st > first ? st : first, b = en < lastDay ? en : lastDay;
      return { title: it.title + (it.bor ? ' (simulando)' : ''), sub: (st < first ? 'viene de antes' : 'desde el ' + fD(st)) + ' · ' + (en > lastDay ? 'sigue después' : 'hasta el ' + fD(en)), color: colorOf(it), l: ((a.getDate() - 1) / mSpan * 100) + '%', w: ((dd(a, b) + 1) / mSpan * 100) + '%', open: openCal(it, a) };
    }).filter(Boolean);
    const selD = P0(s.sel);
    const dayItems = [];
    CALI.forEach((it) => {
      const lbl = it.hora || (it.dinero && it.dinero !== 'ninguno' && num(it.monto) ? (it.dinero === 'ingreso' ? '+' : '') + fmt0(num(it.monto)) : '');
      if (occ(it, selD, selD).length) dayItems.push({ ...rowOf(it, selD, lbl), open: openCal(it, selD), title: it.title + (it.bor ? ' (simulando)' : '') });
      else if (covers(it, selD) && it.incapId == null) dayItems.push({ ...rowOf(it, selD, ''), open: openCal(it, selD), title: it.title + (it.bor ? ' (simulando)' : '') });
      extrasIn(it, selD, selD).forEach((x) => dayItems.push({ ...rowOf(it, selD, ''), title: x.nota, sub: 'Fecha especial · ' + it.title, tag: 'especial', tagColor: colorOf(it) }));
    });
    const dayTitle = (s.sel === TISO ? 'Hoy, ' : '') + DN[selD.getDay()] + ' ' + selD.getDate() + ' de ' + MESL[selD.getMonth()];

    // ---- vista año ----
    const yA = new Date(s.calY, 0, 1), yB = new Date(s.calY, 11, 31), yMap = {}, yCount = {};
    CALI.forEach((it) => {
      occ(it, yA, yB).forEach((d) => { const k = ISO(d); if (!yMap[k] || it.bor) yMap[k] = colorOf(it); yCount[d.getMonth()] = (yCount[d.getMonth()] || 0) + 1; });
      if (it.kind === 'periodo' && it.incapId == null) { const st = P0(it.start), en = endOf(it); if (dd(st, en) <= 31 || it.bor) for (let d = st > yA ? st : yA; d <= (en < yB ? en : yB); d = addD(d, 1)) { const k = ISO(d); if (!yMap[k] || it.bor) yMap[k] = colorOf(it); } }
      extrasIn(it, yA, yB).forEach((x) => { yCount[x.d.getMonth()] = (yCount[x.d.getMonth()] || 0) + 1; });
    });
    const anio = [];
    for (let m = 0; m < 12; m++) {
      const f1 = new Date(s.calY, m, 1), nD = new Date(s.calY, m + 1, 0).getDate(), ld = (f1.getDay() + 6) % 7, cs = [];
      for (let i = 0; i < ld; i++) cs.push({ n: '', bg: 'transparent', fg: 'inherit', ring: 'none' });
      for (let i = 1; i <= nD; i++) { const d = new Date(s.calY, m, i), k = ISO(d), c = yMap[k]; cs.push({ n: i, bg: c || 'var(--sf2)', fg: c ? '#fff' : 'var(--mut)', ring: k === TISO ? '0 0 0 1.5px var(--ink)' : 'none' }); }
      const isCur = s.calY === TODAY.getFullYear() && m === TODAY.getMonth();
      anio.push({ name: MESL[m].replace(/^./, (x) => x.toUpperCase()), bd: isCur ? 'var(--ac)' : 'var(--line)', cells: cs, count: yCount[m] ? yCount[m] + (yCount[m] === 1 ? ' cosa' : ' cosas') : 'libre', open: () => set({ view: 'Mes', calM: m, sel: ISO(isCur ? TODAY : f1) }) });
    }

    // ---- línea de tiempo ----
    const RANGES = { '1 mes': 1, '2 meses': 2, '4 meses': 4, '6 meses': 6, '1 año': 12 };
    const nM = RANGES[s.tlRange] || 4, tFrom = first, tTo = addD(new Date(s.calY, s.calM + nM, 1), -1), span = dd(tFrom, tTo) + 1;
    const pct = (d) => (dd(tFrom, d) / span * 100);
    const hoyL = (TODAY >= tFrom && TODAY <= tTo ? pct(TODAY) : -10) + '%';
    const tlMonths = []; for (let i = 0; i < nM; i++) { const d = new Date(s.calY, s.calM + i, 1); tlMonths.push({ name: nM > 6 ? MES[d.getMonth()] : MESL[d.getMonth()] + (d.getMonth() === 0 || i === 0 ? ' ' + String(d.getFullYear()).slice(2) : ''), l: pct(d) + '%' }); }
    const tlRows = CALI.map((it) => {
      const st = P0(it.start), en = endOf(it), c = colorOf(it), marks = [];
      if (it.kind !== 'uno') { const a = st > tFrom ? st : tFrom, b = en && en < tTo ? en : tTo; if (a > b) return null; marks.push({ l: pct(a) + '%', w: ((dd(a, b) + 1) / span * 100) + '%', t: it.kind === 'periodo' ? '4px' : '9px', h: it.kind === 'periodo' ? '16px' : '6px', c, o: it.kind === 'periodo' ? 0.85 : 0.25, bd: 'none' }); }
      const os = occ(it, tFrom, tTo), ex = extrasIn(it, tFrom, tTo);
      if (it.kind === 'uno' && !os.length) return null;
      os.forEach((d) => marks.push({ l: pct(d) + '%', w: Math.max(0.9, 100 / span) + '%', t: '3px', h: '18px', c, o: 1, bd: 'none' }));
      ex.forEach((x) => marks.push({ l: 'calc(' + pct(x.d) + '% - 3px)', w: '9px', t: '0px', h: '24px', c: 'transparent', o: 1, bd: '2px solid var(--ink)' }));
      const h = num(it.horas), dias = en ? dd(st, en) + 1 : 0;
      const sub = it.kind === 'periodo' ? cdOf(it) + ' · ' + semTxt(dias) : it.kind === 'uno' ? fD(st) : os.length + (os.length === 1 ? ' vez' : ' veces') + (dias >= 7 ? ' · ' + semTxt(dias) : '') + (h ? ' · ' + os.length * h + ' h' : '') + (it.dinero === 'ingreso' && num(it.monto) ? ' · +' + fmt0(os.length * num(it.monto)) : it.dinero === 'gasto' && num(it.monto) ? ' · ' + fmt0(os.length * num(it.monto)) : '') + (ex.length ? ' · ' + ex.length + (ex.length === 1 ? ' fecha especial' : ' fechas especiales') : '');
      return { title: it.title + (it.bor ? ' (simulando)' : ''), tc: it.bor ? '#F63D68' : 'inherit', ol: it.bor ? '2px dashed #F63D68' : 'none', sub, marks, hoy: hoyL, open: openCal(it, os[0] || (st > tFrom ? st : tFrom)), first: it.bor ? new Date(0) : (os[0] || st) };
    }).filter(Boolean).sort((a, b) => a.first - b.first);
    const tlRanges = Object.keys(RANGES).map((name) => ({ name: name === '2 meses' ? 'Bimestre' : name === '4 meses' ? 'Cuatrimestre' : name, on: s.tlRange === name ? 'on' : '', pick: () => set({ tlRange: name }) }));
    const VSTEP = { 'Mes': 1, 'Año': 12, 'Línea': nM, 'Dinero': 1 };
    const step = VSTEP[s.view] || 1;
    const calTitle = s.view === 'Año' ? String(s.calY) : s.view === 'Línea' && nM > 1 ? MES[s.calM] + ' – ' + MES[tTo.getMonth()] + ' ' + tTo.getFullYear() : s.view === 'Dinero' ? 'Dinero en el tiempo' : MESL[s.calM].replace(/^./, (x) => x.toUpperCase()) + ' ' + s.calY;
    const nFilt = FRENTES.filter((f) => s.filt[f] === false).length, nPaus = s.items.filter((it) => it.activo === false).length;
    const calViews = ['Mes', 'Año', 'Línea', 'Dinero'].map((name) => ({ name, on: s.view === name ? 'on' : '', pick: () => set({ view: name }) }));

    // ---- dinero desde el calendario ----
    const moneyItems = ACT.filter((it) => it.dinero && it.dinero !== 'ninguno' && num(it.monto) > 0);
    const esCargoTdc = (it) => it.dinero === 'gasto' && it.paga === 'Tarjeta';
    const esPagoSale = (it) => it.dinero === 'gasto' && it.paga !== 'Tarjeta';
    const sumW = (from, to, pred) => moneyItems.filter(pred).reduce((acc, it) => acc + occ(it, from, to).length * num(it.monto), 0);
    const T30 = addD(TODAY, 30);
    const sale30 = sumW(TODAY, T30, esPagoSale), entra30 = sumW(TODAY, T30, (it) => it.dinero === 'ingreso'), tdc30 = sumW(TODAY, T30, esCargoTdc);
    const occList = (from, to, pred) => { const out = []; moneyItems.filter(pred).forEach((it) => occ(it, from, to).forEach((d) => out.push({ it, d }))); return out.sort((a, b) => a.d - b.d); };
    const prox30 = occList(TODAY, T30, () => true)[0];
    const prox30Txt = prox30 ? 'lo siguiente: ' + prox30.it.title + ', ' + whenTxt(prox30.d) : 'nada programado';

    // ---- inventario (anaquel) ----
    // Cada insumo: qty = cuántas piezas (o paquetes, si se cuenta solo por paquete) había al contar (qtyF) más lo comprado.
    // Si se gasta "por uso al día", la app descuenta sola cada día: lo anotado o el promedio, lo que sea mayor.
    // Si se gasta "por horario" (pastillas), solo descuenta lo que marcas como dado.
    const UNO = (n) => { const r = Math.round(n * 2) / 2, e = Math.floor(r); return r - e === 0.5 ? (e ? e + '½' : '½') : String(Math.round(n * 100) / 100); };
    const plural = (w, n) => (n === 1 ? w : /[aeiouáéó]$/.test(w) ? w + 's' : w + 'es');
    const ENV = ['caja', 'paquete', 'frasco', 'bolsa'];
    const un1 = (u, n) => (n > 0 && n <= 1 && u !== 'ml' ? String(u).replace(/s$/, '') : u);
    const NIVELES = [['Lleno', 30], ['A la mitad', 15], ['Queda poco', 3], ['Se acabó', 0]];
    const AHORA = new Date();
    const tomasNDe = (a) => (a.tomasN || []).slice().sort((p, q) => (p.t < q.t ? 1 : -1));
    const usoNec = (a) => { const ts = tomasNDe(a); if (!ts.length) return 0; const f0 = new Date(ts[ts.length - 1].t), dias = Math.max(1, Math.min(14, (AHORA - f0) / 86400000)), desde = AHORA - dias * 86400000; return ts.filter((x) => new Date(x.t) >= desde).reduce((t, x) => t + num(x.c), 0) / dias; };
    const usoDe = (a) => (a.gasto === 'horario' ? (a.dosis || []).reduce((t, x) => t + num(x.c), 0) : a.gasto === 'necesita' ? usoNec(a) : a.gasto === 'ojo' ? 0 : num(a.uso));
    const consumoDe = (a) => {
      if ((a.gasto && a.gasto !== 'uso') || !a.qtyF) return 0;
      const f0 = P0(a.qtyF), n = dd(f0, TODAY), us = a.usos || {}, u = num(a.uso); let t = 0;
      for (let i = 0; i <= n; i++) { const k = ISO(addD(f0, i)), an = num(us[k]); t += i === 0 || i === n ? an : Math.max(u, an); }
      return t;
    };
    const qtyTxtDe = (a, n) => {
      const un = a.unidad || 'piezas';
      if (a.cuenta === 'paq' && num(a.paq) > 0) { const p = num(a.paq), full = Math.floor((n + 1e-9) / p), su = n - full * p, env = a.envase || 'caja'; return (full ? full + ' ' + plural(env, full) : '') + (full && su > 0 ? ' + ' : '') + (su > 0 || !full ? UNO(su) + ' ' + un : '') + (full ? ' (' + UNO(n) + ')' : ''); }
      return UNO(n) + ' ' + (a.cuenta === 'solopaq' ? plural('paquete', n) : un1(un, n));
    };
    const updInv = (id, f) => s.inv.map((x) => (x.id === id ? { ...x, ...f(x) } : x));
    const invC = s.inv.filter((a) => a.activo !== false && !a.porComprar).map((a) => {
      const uso = usoDe(a), est = Math.max(0, num(a.qty) - consumoDe(a)), esOjo = a.gasto === 'ojo', esNec = a.gasto === 'necesita', esConteo = a.gasto === 'conteo';
      const nivel = a.nivel || 'Lleno', bajoMin = esConteo && num(a.min) > 0 && est <= num(a.min);
      const d = esOjo ? (NIVELES.find((x) => x[0] === nivel) || NIVELES[0])[1] : bajoMin ? Math.min(2, uso > 0 ? est / uso : 2) : uso > 0 ? est / uso : 999, color = d <= 3 ? RED : (d <= 10 ? WARN : OK);
      // cuando lo necesita: última toma, lo de 24 h y límites opcionales
      const ts = esNec ? tomasNDe(a) : [], ult = ts[0] || null, en24 = ts.filter((x) => AHORA - new Date(x.t) <= 86400000).reduce((t, x) => t + num(x.c), 0);
      const hDesde = ult ? (AHORA - new Date(ult.t)) / 3600000 : null;
      const fTxt = (t) => { const f = new Date(t), d0 = new Date(f.getFullYear(), f.getMonth(), f.getDate()); return whenTxt(d0) + ' ' + String(f.getHours()).padStart(2, '0') + ':' + String(f.getMinutes()).padStart(2, '0'); };
      const avisoDe = (c) => { const now = new Date(), hDesde = ult ? (now - new Date(ult.t)) / 3600000 : null, en24 = ts.filter((x) => now - new Date(x.t) <= 86400000).reduce((t, x) => t + num(x.c), 0); const m = []; if (num(a.minH) > 0 && hDesde != null && hDesde < num(a.minH)) m.push('Apenas van ' + (hDesde < 1 ? Math.round(hDesde * 60) + ' min' : UNO(Math.floor(hDesde * 2) / 2) + ' h') + ' desde la última (pusiste mínimo ' + UNO(num(a.minH)) + ' h)'); if (num(a.max24) > 0 && en24 + c > num(a.max24)) m.push('Con esta serían ' + UNO(en24 + c) + ' en 24 h (pusiste máximo ' + UNO(num(a.max24)) + ')'); return m.join('. '); };
      const registrarNec = (c) => {
        const t = ISO(new Date()) + 'T' + hhmm(), junto = (a.junto || []).filter((j) => j && j.id != null && num(j.c) > 0);
        let inv = s.inv.map((x) => (x.id === a.id ? { ...x, qty: Math.max(0, num(x.qty) - c), tomasN: [...(x.tomasN || []), { id: Date.now(), t, c }].slice(-80) } : x));
        junto.forEach((j) => { inv = inv.map((x) => (x.id === j.id ? { ...x, qty: Math.max(0, num(x.qty) - num(j.c)) } : x)); });
        const jTxt = junto.map((j) => { const y = s.inv.find((x) => x.id === j.id); return y ? UNO(num(j.c)) + ' ' + un1(y.unidad || 'piezas', num(j.c)) + ' de ' + y.name : ''; }).filter(Boolean).join(' y ');
        act({ inv, necAviso: null }, (a.btnTxt || 'Le di') + ': ' + a.name + ' ' + UNO(c) + ' a las ' + hhmm() + (jTxt ? ', también ' + jTxt : '') + '. Quedan ' + qtyTxtDe(a, Math.max(0, est - c)) + '.');
      };
      const opc = (a.opc && a.opc.length ? a.opc : [1]).map(num).filter((x) => x > 0);
      const necAv = s.necAviso && s.necAviso.id === a.id ? s.necAviso : null;
      const upd = (patch) => set({ inv: s.inv.map((x) => x.id === a.id ? { ...x, ...patch } : x) });
      const stp = a.unidad === 'ml' ? 50 : 1;
      const hoyUsos = num((a.usos || {})[TISO]), btnTxt = a.btnTxt || (/pa[ñn]al/i.test(a.name) ? 'Cambié pañal' : 'Usé 1');
      const diasSinContar = a.qtyF ? dd(P0(a.qtyF), TODAY) : 0;
      return { ...a, gl: gl.inv, uso, est, dias: esOjo ? '' : d >= 999 ? '—' : Math.floor(d), diasLbl: esOjo ? '' : d >= 999 ? (esConteo || esNec ? 'sin datos' : 'sin uso') : (Math.floor(d) === 1 ? 'día' : 'días'), hasObs: !!a.obs,
        editar: () => set({ sheet: 'insumo', ni: niDe(a) }), d, color, left: d >= 999 ? 'sin consumo' : (d < 1 ? 'se acaba hoy' : 'para ' + Math.floor(d) + ' días'), pct: Math.max(4, Math.min(100, d / 30 * 100)) + '%',
        qtyTxt: esOjo ? nivel : qtyTxtDe(a, est), usoTxt: esOjo ? 'a ojo, sin contar' : esNec ? 'cuando lo necesita' + (num(a.minH) > 0 ? ' · mínimo ' + UNO(num(a.minH)) + ' h entre tomas' : '') + (num(a.max24) > 0 ? ' · máximo ' + UNO(num(a.max24)) + ' en 24 h' : '') : esConteo ? 'por conteo' : a.gasto === 'horario' ? (a.dosis || []).map((x) => UNO(num(x.c)) + ' a las ' + x.h).join(', ') || 'sin horarios' : UNO(uso) + ' ' + (a.cuenta === 'solopaq' ? plural('paquete', uso) : un1(a.unidad, uso)) + ' al día, aprox.',
        ariaMenos: 'Quitar ' + stp + ' de ' + a.name, ariaMas: 'Agregar ' + stp + ' a ' + a.name,
        menos: () => upd({ qty: Math.max(0, num(a.qty) - stp) }), mas: () => upd({ qty: num(a.qty) + stp }),
        togglePedido: () => upd({ ped: !a.ped }), pedOn: a.ped ? 'on' : '', pedLabel: a.ped ? 'En pedido ✓' : (d <= 5 ? '¿Al pedido?' : 'Al pedido'),
        hasBtnUso: a.gasto !== 'horario' && !!a.btnUso, btnTxt, hoyTxt: 'Hoy: ' + UNO(hoyUsos) + ' · promedio ' + UNO(num(a.uso)),
        usar: () => act({ inv: updInv(a.id, (x) => ({ usos: { ...(x.usos || {}), [TISO]: num((x.usos || {})[TISO]) + 1 } })) }, btnTxt + ' · hoy van ' + UNO(hoyUsos + 1) + '. Quedan ' + qtyTxtDe(a, Math.max(0, est - 1)) + '.'),
        sinContar: !esOjo && diasSinContar >= 7 && !(a.pregF && a.pregF > TISO), diasSinContar,
        esOjo, noOjo: !esOjo, esNec, esConteo, bajoMin,
        niveles: NIVELES.map(([name]) => ({ name, on: nivel === name ? 'on' : '', pick: () => act({ inv: updInv(a.id, () => ({ nivel: name, ...(name === 'Queda poco' || name === 'Se acabó' ? { ped: true } : {}) })) }, a.name + ': ' + name.toLowerCase() + (name === 'Queda poco' || name === 'Se acabó' ? '. Lo puse en el pedido.' : '.')) })),
        necBtns: opc.map((c) => ({ name: (a.btnTxt || 'Le di') + (opc.length > 1 || c !== 1 ? ' ' + UNO(c) : ''), dar: () => { const m = avisoDe(c); if (m) set({ necAviso: { id: a.id, c, msg: m } }); else registrarNec(c); } })),
        necInfo: ult ? 'Última: ' + fTxt(ult.t) + ' (' + UNO(num(ult.c)) + ') · en 24 h: ' + UNO(en24) : 'Todavía no anotas ninguna',
        hasNecAviso: !!necAv, necAvisoTxt: necAv ? necAv.msg + '. ¿Sí se la diste?' : '', necSi: () => necAv && registrarNec(necAv.c), necNo: () => set({ necAviso: null }),
        necHist: ts.slice(0, 4).map((x) => ({ t: UNO(num(x.c)) + ' · ' + fTxt(x.t), hora: x.t.slice(11, 16), setHora: (e) => { const v = e.target.value; if (!v) return; act({ inv: updInv(a.id, (y) => ({ tomasN: (y.tomasN || []).map((z) => (z.id === x.id ? { ...z, t: z.t.slice(0, 11) + v } : z)) })) }, 'Hora corregida: ' + a.name + ' a las ' + v); },
          quitar: () => { let inv = s.inv.map((y) => (y.id === a.id ? { ...y, qty: num(y.qty) + num(x.c), tomasN: (y.tomasN || []).filter((z) => z.id !== x.id) } : y)); (a.junto || []).forEach((j) => { inv = inv.map((y) => (y.id === j.id ? { ...y, qty: num(y.qty) + num(j.c) } : y)); }); act({ inv }, 'Quitada: ' + a.name + ' de ' + fTxt(x.t) + '. Se regresó al anaquel.'); } })),
        hasNecHist: ts.length > 0,
        minTxt: esConteo ? (num(a.min) > 0 ? (bajoMin ? 'Ya llegó al mínimo (' + UNO(num(a.min)) + '): toca comprar' : 'Mínimo: ' + UNO(num(a.min))) : 'Sin mínimo') + (uso > 0 ? ' · gastas ' + UNO(Math.round(uso * 10) / 10) + ' al día según tus conteos' : ' · con tus conteos calcula cuánto gastas') : '' };
    });
    const invSorted = invC.slice().sort((x, y) => x.d - y.d);
    const bajos = invC.filter((a) => a.d <= 5).length;
    const bajosTxt = bajos + (bajos === 1 ? ' insumo por acabarse' : ' insumos por acabarse');

    // ---- "¿Cuántos quedan?" de vez en cuando ----
    const contar = invSorted.find((a) => a.sinContar) || null;
    const cq = { id: null, n: '', p: '', ...(s.cq || {}) };
    const guardarConteo = (a) => () => {
      const nPaq = a.cuenta === 'paq' && num(a.paq) > 0 ? num(cq.p) * num(a.paq) : 0, ans = nPaq + num(cq.n);
      if (String(cq.n).trim() === '' && String(cq.p).trim() === '') { toastErr('Escribe cuántos quedan.'); return; }
      const dias = a.qtyF ? dd(P0(a.qtyF), TODAY) : 0;
      let uso = num(a.uso), nota = '';
      if ((!a.gasto || a.gasto === 'uso' || a.gasto === 'conteo') && dias >= 3) { const rate = (num(a.qty) - ans) / dias; if (rate > 0) { uso = Math.round((uso > 0 ? (uso + rate) / 2 : rate) * 10) / 10; nota = a.gasto === 'conteo' ? ' Según tus conteos gastas ' + UNO(uso) + ' al día.' : ' Tu promedio quedó en ' + UNO(uso) + ' al día.'; } }
      const dif = ans - a.est;
      const real = num(a.qty) - ans, tramo = (!a.gasto || a.gasto === 'uso' || a.gasto === 'conteo') && a.qtyF && dias >= 1 && real >= 0 ? [{ d: a.qtyF, h: TISO, t: real }] : [];
      act({ inv: updInv(a.id, (x) => ({ qty: ans, qtyF: TISO, usos: { [TISO]: 0 }, uso, pregF: null, tramos: [...(x.tramos || []), ...tramo].slice(-40) })), cq: null, sheet: s.sheet === 'contar' ? null : s.sheet }, a.name + ': quedan ' + qtyTxtDe(a, ans) + (Math.abs(dif) >= 0.5 ? ' (la cuenta decía ' + qtyTxtDe(a, a.est) + ')' : ', la cuenta estaba bien') + '.' + nota);
    };
    const luegoConteo = (a) => () => set({ inv: updInv(a.id, () => ({ pregF: ISO(addD(TODAY, 2)) })) });
    const contarVals = (a) => (a ? { name: a.name, txt: 'Hace ' + a.diasSinContar + ' días que no lo cuentas. La app calcula ' + a.qtyTxt + '.', conPaq: a.cuenta === 'paq' && num(a.paq) > 0, envs: plural(a.envase || 'caja', 2).replace(/^./, (x) => x.toUpperCase()), un: a.cuenta === 'solopaq' ? 'paquetes' : a.unidad || 'piezas', guardar: guardarConteo(a), luego: luegoConteo(a) } : { name: '', txt: '', conPaq: false, envs: '', un: '', guardar: () => {}, luego: () => {} });
    const cqSet = { n: (e) => set({ cq: { ...cq, n: e.target.value } }), p: (e) => set({ cq: { ...cq, p: e.target.value } }) };

    // ---- pastillas de hoy: qué toca y a qué hora ----
    const hm = (h) => { const p = String(h || '0:0').split(':').map(Number); return (p[0] || 0) * 60 + (p[1] || 0); };
    const mh = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const ahora = hm(hhmm());
    const tomasHoy = [];
    invC.filter((a) => a.gasto === 'horario').forEach((a) => (a.dosis || []).forEach((x) => {
      const key = TISO + '|' + x.h, st = (a.tomas || {})[key] || null, h = st && st.st === 'tarde' ? st.h : x.h, c = num(x.c) || 1;
      const dada = !!st && st.st === 'dada', tarde = !dada && hm(h) < ahora - 15;
      tomasHoy.push({ m: hm(h), hora: h, name: a.name, cant: UNO(c) + ' ' + un1(a.unidad || 'pastillas', c), dada, estado: dada ? 'dada a las ' + st.a : st && st.st === 'tarde' ? 'la moviste a las ' + h : tarde ? 'ya pasó la hora' : hm(h) - ahora <= 60 ? 'toca pronto' : 'más tarde', color: dada ? OK : tarde ? RED : hm(h) - ahora <= 60 ? WARN : 'var(--mut)', noDada: !dada, mark: dada ? '✓' : '',
        dar: () => act({ inv: updInv(a.id, (y) => ({ qty: Math.max(0, num(y.qty) - c), tomas: { ...(y.tomas || {}), [key]: { st: 'dada', a: hhmm(), c } } })) }, 'Se la diste: ' + a.name + ' (' + UNO(c) + '). Quedan ' + qtyTxtDe(a, Math.max(0, a.est - c)) + '.'),
        masTarde: () => act({ inv: updInv(a.id, (y) => ({ tomas: { ...(y.tomas || {}), [key]: { st: 'tarde', h: mh(Math.max(hm(h), ahora) + 60) } } })) }, a.name + ': la toma de las ' + x.h + ' se movió a las ' + mh(Math.max(hm(h), ahora) + 60) + ' (solo hoy).'),
        quitar: () => act({ inv: updInv(a.id, (y) => { const t = { ...(y.tomas || {}) }; delete t[key]; return { qty: num(y.qty) + c, tomas: t }; }) }, 'Quitada la palomita: ' + a.name + ' de las ' + x.h) });
    }));
    tomasHoy.sort((p, q) => p.m - q.m);
    const tomasPend = tomasHoy.filter((x) => !x.dada);
    const todoDado = () => {
      const pend = tomasPend.filter((x) => x.m <= ahora + 30); if (!pend.length) { toastErr('No hay tomas pendientes hasta ahora.'); return; }
      let inv = s.inv;
      invC.filter((a) => a.gasto === 'horario').forEach((a) => (a.dosis || []).forEach((x) => {
        const key = TISO + '|' + x.h, st = (a.tomas || {})[key], h = st && st.st === 'tarde' ? st.h : x.h;
        if ((st && st.st === 'dada') || hm(h) > ahora + 30) return;
        inv = inv.map((y) => (y.id === a.id ? { ...y, qty: Math.max(0, num(y.qty) - (num(x.c) || 1)), tomas: { ...(y.tomas || {}), [key]: { st: 'dada', a: hhmm(), c: num(x.c) || 1 } } } : y));
      }));
      act({ inv }, 'Marcadas como dadas: ' + pend.length + (pend.length === 1 ? ' toma' : ' tomas') + ' hasta ahora.');
    };
    const tomasResumen = tomasHoy.length ? (tomasPend.length ? 'Faltan ' + tomasPend.length + ' de ' + tomasHoy.length + ' · la siguiente: ' + tomasPend[0].name + ' a las ' + tomasPend[0].hora : 'Todas dadas hoy (' + tomasHoy.length + ')') : '';

    // ---- cuentas, reglas y motor de movimientos ----
    const CK = ['Débito', 'Efectivo', 'Dinero reunido', 'Dinero de María', 'Dinero guardado'];
    const HAYK = CK.slice(0, 4), LIMITE = num(C.limite);
    const ctaName = (k) => k === 'Tarjeta' ? 'Tarjeta de crédito' : k;
    const debeTxt = (v) => v > 0.005 ? 'debes ' + fmt(v) : v < -0.005 ? 'saldo a favor ' + fmt(-v) : 'no debes nada';
    const efLbl = (k) => ({ 'Tarjeta': 'Tarjeta de crédito · debes', 'TdcMes': 'Tarjeta · saldo que debes', 'TdcMsi': 'Tarjeta · compras a meses nuevas', 'Moto': 'Moto · debes' })[k] || k;
    const efRow = (e) => { const debt = ['Tarjeta', 'TdcMes', 'TdcMsi', 'Moto'].includes(e.k), d = e.b - e.a, good = debt ? d < 0 : d > 0; return { k: efLbl(e.k), a: fmt0(e.a), b: fmt0(e.b), c: Math.abs(d) < 0.5 ? 'var(--mut)' : (good ? OK : RED) }; };
    const PF_OF = (st) => num(st.precio) * (1 - Math.min((st.asoc ? 10 : 0) + num(st.extra), 90) / 100);
    const mensOf = (PF, n, tasa, ci) => { const r = num(tasa) / 100 / 12; return ci && r > 0 ? PF * r / (1 - Math.pow(1 + r, -n)) : PF / n; };
    const APP_URL = (typeof location !== 'undefined' ? location.origin + location.pathname.replace(/index\.html$/, '') : '');
    const toastErr = (msg) => set({ toast: { id: Date.now(), msg, prev: {} } });
    const hayOf = (cu) => HAYK.reduce((a, k) => a + (cu[k] || 0), 0);
    const MSI0 = s.tdcMsi ?? 0, pagoMes = Math.max(0, s.tdc - MSI0);
    const BASE = { cuentas: s.cuentas, tdc: s.tdc, moto: s.moto, msi: MSI0 };
    const diffSt = (A, Bq) => { const out = []; CK.forEach((k) => { if (Math.abs((Bq.cu[k] || 0) - (A.cu[k] || 0)) > 0.004) out.push({ k, a: A.cu[k] || 0, b: Bq.cu[k] || 0 }); }); const am = A.tdc - A.msi, bm = Bq.tdc - Bq.msi; if (Math.abs(am - bm) > 0.004) out.push({ k: 'TdcMes', a: am, b: bm }); if (Math.abs(A.msi - Bq.msi) > 0.004) out.push({ k: 'TdcMsi', a: A.msi, b: Bq.msi }); if (Math.abs(A.moto - Bq.moto) > 0.004) out.push({ k: 'Moto', a: A.moto, b: Bq.moto }); return out; };
    const runOps = (ops, base) => {
      const w = { cu: { ...base.cuentas }, tdc: base.tdc, moto: base.moto, msi: base.msi || 0 }, res = [];
      ops.forEach((op) => {
        const m = num(op.monto), snap = { cu: { ...w.cu }, tdc: w.tdc, moto: w.moto, msi: w.msi };
        let err = '', nota = '', extra = {};
        const take = (k, amt) => {
          if (k === 'Tarjeta') { const libre = LIMITE - w.tdc; if (amt > libre + 0.005) return 'No te alcanza el crédito: te quedan ' + fmt(libre) + ' libres en la tarjeta.'; w.tdc += amt; return ''; }
          if (w.cu[k] === undefined) return 'Elige de dónde sale.';
          if (amt > w.cu[k] + 0.005) return 'No tienes suficiente en ' + k + ': tienes ' + fmt(w.cu[k]) + '.';
          w.cu[k] -= amt; return '';
        };
        if (op.tipo === 'ajuste') { if (op.de === 'Tarjeta') w.tdc = m; else if (m < 0) err = 'El saldo no puede ser negativo.'; else w.cu[op.de] = m; }
        else if (op.tipo === 'compra') {
          const PF = PF_OF(op);
          if (PF <= 0) err = 'Escribe el precio.';
          else {
            const aM = op.con === 'Tarjeta' && op.forma !== 'Contado';
            err = take(op.con, PF);
            if (!err && aM) w.msi += PF;
            if (!err && aM) { const n = parseInt(op.meses, 10) || 1, ci = op.forma === 'Meses con intereses', mens = mensOf(PF, n, op.tasa, ci); extra = { PF, n, mens, interes: mens * n - PF }; nota = 'Se aparta completa de tu crédito (' + fmt0(PF) + ') y se te cobran ' + fmt(mens) + ' al mes por ' + n + ' meses' + (ci ? ' · intereses ' + fmt0(mens * n - PF) : ', sin intereses') + '.'; }
            else if (!err) { extra = { PF }; nota = 'Pagas ' + fmt0(PF) + ' de una vez.'; }
          }
        }
        else if (m <= 0) err = 'Escribe el monto.';
        else if (op.tipo === 'gasto') { err = take(op.de, m); if (!err && op.de === 'Tarjeta' && (parseInt(op.meses, 10) || 0) > 1) w.msi += m; }
        else if (op.tipo === 'ingreso') {
          if (op.veces === 'Cada mes') { const n = Math.max(1, parseInt(op.meses, 10) || 1); extra = { n }; nota = 'Hoy no cambia nada: te entran ' + fmt0(m) + ' cada mes por ' + n + ' meses a ' + op.a + ' (' + fmt0(m * n) + ' en total).'; }
          else w.cu[op.a] += m;
        }
        else if (op.tipo === 'pago') {
          const debt = op.a === 'Moto' ? w.moto : w.tdc, nom = op.a === 'Moto' ? 'la moto' : 'la tarjeta';
          if (debt <= 0.005) err = 'No debes nada en ' + nom + '.';
          else if (w.cu[op.de] !== undefined && m > w.cu[op.de] + 0.005) err = 'No tienes suficiente en ' + op.de + ': tienes ' + fmt(w.cu[op.de]) + '.';
          else if (m > debt + 0.005) err = 'Solo debes ' + fmt(debt) + ' en ' + nom + '. No puedes pagar más que eso.';
          else { err = take(op.de, m); if (!err) { if (op.a === 'Moto') w.moto -= m; else { const mes = snap.tdc - snap.msi; w.tdc -= m; if (w.msi > w.tdc) w.msi = Math.max(0, w.tdc); nota = w.tdc < 0.005 ? 'La tarjeta queda en ceros: lo que compres después empieza limpio.' : m > mes + 0.005 ? 'El saldo queda en ceros y adelantas ' + fmt(m - mes) + ' de tus compras a meses.' : 'Todavía debes ' + fmt(w.tdc) + ' en la tarjeta.'; } } }
        }
        else if (op.tipo === 'mover') {
          if (op.de === op.a) err = 'Elige dos cuentas distintas.';
          else {
            const pedir = op.de === 'Tarjeta', com = pedir ? num(op.comision) : 0, t = num(op.tasa);
            err = take(op.de, m + com);
            if (!err) { w.cu[op.a] += m; if (pedir) { extra = { com, interes: t ? m * t / 100 / 12 : 0 }; nota = 'Deuda nueva en la tarjeta: ' + fmt(m + com) + (com ? ' (incluye ' + fmt(com) + ' de comisión)' : ' (no anotaste comisión)') + '. ' + (t ? 'Interés aprox.: ' + fmt(m * t / 100 / 12) + ' al mes mientras no lo pagues.' : 'Anota el interés para saber cuánto te cuesta.'); } }
          }
        }
        if (err) { w.cu = snap.cu; w.tdc = snap.tdc; w.moto = snap.moto; w.msi = snap.msi; }
        const ef = err ? [] : diffSt(snap, w);
        const after = { cu: { ...w.cu }, tdc: w.tdc, moto: w.moto, msi: w.msi };
        res.push({ op, ok: !err, err, ef, nota, extra, after });
      });
      return { st: { cuentas: w.cu, tdc: w.tdc, moto: w.moto, tdcMsi: w.msi }, res };
    };
    const mkMov = (o, r) => ({ id: Date.now() + Math.random(), fecha: TISO, hora: hhmm(), ...o, ef: r ? r.ef : [], nota: r ? r.nota : '' });
    const whenOf = (g) => { const d = P0(g.fecha || TISO); return whenTxt(d) + (g.hora && (g.fecha || TISO) === TISO ? ' ' + g.hora : ''); };
    const openRep = (kind, id) => () => set({ sheet: 'rep', rep: { kind, id: id ?? null } });
    const conMedio = (k) => k === 'Débito' || k === 'Tarjeta';
    const TIPON = { gasto: 'Gasto', ingreso: 'Ingreso', pago: 'Pago a deuda', mover: 'Entre cuentas', ajuste: 'Ajuste de saldo' };
    const ajFavor = (g) => g.efecto ? g.efecto === 'favor' : (g.de === 'Tarjeta' ? g.monto < 0 : g.monto >= 0);
    const movView = (g, i) => {
      const lado = (k, m) => ctaName(k) + (m ? ' ' + m.toLowerCase() : '');
      let ico = '−', color = RED, bg = 'rgba(217,45,32,.12)', fg = RED, meta = '', sign = '-';
      if (g.tipo === 'ingreso') { ico = '+'; color = OK; bg = 'rgba(6,118,71,.12)'; fg = OK; sign = '+'; meta = (g.origen || 'Ingreso') + ' → ' + lado(g.a); }
      else if (g.tipo === 'mover') { ico = '⇄'; color = g.de === 'Tarjeta' ? WARN : 'var(--mut)'; bg = 'var(--sf2)'; fg = 'var(--mut)'; sign = ''; meta = lado(g.de) + ' → ' + lado(g.a) + (g.de === 'Tarjeta' ? ' (deuda nueva)' : ''); }
      else if (g.tipo === 'ajuste') { const fav = ajFavor(g); ico = '='; color = fav ? OK : RED; bg = 'var(--sf2)'; fg = 'var(--mut)'; sign = fav ? '+' : '-'; meta = 'Ajuste ' + (fav ? 'a favor' : 'en contra') + ' · ' + ctaName(g.de) + (g.motivo ? ' · ' + g.motivo.toLowerCase() : ''); }
      else if (g.tipo === 'pago') { meta = lado(g.de) + ' → ' + (g.a === 'Moto' ? 'Moto' : 'Tarjeta de crédito') + ' (baja tu deuda)'; }
      else meta = lado(g.de, g.medio) + (g.frente ? ' · para ' + g.frente : '');
      return { concepto: g.concepto, meta: meta + ' · ' + whenOf(g), montoTxt: sign + fmt(Math.abs(g.monto)), ico, color, bg, fg, gl: i === 0 && gl.mov ? 'glow' : '', open: openRep('mov', g.id) };
    };

    // ---- pedido corto y "Llegó" (el anaquel no toca el dinero: el gasto se anota en Dinero) ----
    const esBajo = (a) => (a.gasto === 'ojo' ? a.nivel === 'Queda poco' || a.nivel === 'Se acabó' : a.d <= 5 || a.bajoMin);
    const pedidoItems = s.inv.filter((a) => a.activo !== false).map((a) => invC.find((x) => x.id === a.id) || { ...a, qtyTxt: 'sin datos todavía', est: 0, d: 0 })
      .filter((a) => a.porComprar || a.ped || esBajo(a)).sort((p, q) => (q.porComprar ? 1 : 0) - (p.porComprar ? 1 : 0) || p.d - q.d);
    const pedido = pedidoItems.map((a) => ({ name: a.name, qtyTxt: a.porComprar ? 'anotado a mano · sin datos' : (a.gasto === 'ojo' ? a.nivel : 'quedan ' + a.qtyTxt + (a.d < 999 ? ' · ' + a.left : '')) + (a.ped && !esBajo(a) ? ' · lo pusiste tú' : ''), color: a.porComprar ? 'var(--ac)' : a.color || RED, manual: !!a.ped && !a.porComprar, quitar: () => set({ inv: updInv(a.id, () => ({ ped: false })) }) }));
    const pedidoOtros = invC.filter((a) => !pedidoItems.some((p) => p.id === a.id)).sort((p, q) => p.d - q.d).map((a) => ({ name: a.name, sub: a.gasto === 'ojo' ? a.nivel : 'quedan ' + a.qtyTxt + (a.d < 999 ? ' · ' + a.left : ''), poner: () => set({ inv: updInv(a.id, () => ({ ped: true })) }) }));
    const llUnidad = (a) => (a.gasto === 'ojo' ? '' : a.cuenta === 'paq' && num(a.paq) > 0 ? plural(a.envase || 'caja', 2) : a.cuenta === 'solopaq' || a.porComprar ? 'paquetes' : a.unidad || 'piezas');
    const ll = s.ll || {};
    const llOrden = s.inv.filter((a) => a.activo !== false).slice().sort((p, q) => (pedidoItems.some((x) => x.id === q.id) ? 1 : 0) - (pedidoItems.some((x) => x.id === p.id) ? 1 : 0) || String(p.name).localeCompare(q.name, 'es'));
    const llegoLista = llOrden.map((a) => { const n = num(ll[a.id]), ojo = a.gasto === 'ojo'; return { name: a.name, sub: ojo ? 'a ojo · queda como "Lleno"' : 'en ' + llUnidad(a) + (pedidoItems.some((x) => x.id === a.id) ? ' · está en el pedido' : ''), n: ojo ? (n ? '✓' : '') : String(n), ojo, noOjo: !ojo, on: n ? 'on' : '', toggle: () => set({ ll: { ...ll, [a.id]: n ? 0 : 1 } }), menos: () => set({ ll: { ...ll, [a.id]: Math.max(0, n - 1) } }), mas: () => set({ ll: { ...ll, [a.id]: n + 1 } }), aria: a.name }; });
    const llN = Object.keys(ll).filter((k) => num(ll[k]) > 0).length;
    const guardarLlego = () => {
      const ids = Object.keys(ll).filter((k) => num(ll[k]) > 0).map(Number); if (!ids.length) { toastErr('Marca con + lo que llegó.'); return; }
      const txt = [];
      const inv = s.inv.map((x) => {
        if (!ids.includes(x.id)) return x;
        const n = num(ll[x.id]), log = [...(x.lleg || []), { f: TISO, n }].slice(-60);
        if (x.gasto === 'ojo') { txt.push(x.name); return { ...x, nivel: 'Lleno', ped: false, lleg: log }; }
        const c = n * (x.cuenta === 'paq' && num(x.paq) > 0 ? num(x.paq) : 1);
        txt.push(UNO(n) + ' ' + (n === 1 ? llUnidad(x).replace(/e?s$/, '').replace(/aj$/, 'aja') : llUnidad(x)) + ' de ' + x.name);
        return x.porComprar ? { ...x, qty: c, qtyF: TISO, usos: { [TISO]: 0 }, porComprar: false, ped: false, gasto: x.gasto || 'uso', lleg: log } : { ...x, qty: num(x.qty) + c, ped: false, lleg: log };
      });
      act({ inv, ll: {}, sheet: null }, 'Llegó: ' + txt.join(', ') + '.' + (ids.some((id) => (s.inv.find((x) => x.id === id) || {}).porComprar) ? ' En lo nuevo toca Editar para decir cómo se gasta.' : ''), { title: '¡Anaquel surtido!', line: txt.join(', '), color: '#079455' });
    };
    const exportTxt = 'Pedido para María:\n' + pedidoItems.map((a) => '• ' + a.name + (a.porComprar ? '' : ' (' + (a.gasto === 'ojo' ? a.nivel.toLowerCase() : 'quedan ' + a.qtyTxt) + ')') + (a.obs ? ' — ' + a.obs : '')).join('\n');
    const copiarPedido = () => { try { navigator.clipboard && navigator.clipboard.writeText(exportTxt); } catch (e) { } set({ copied: true }); setTimeout(() => this.setState({ copied: false }), 2500); };

    // ---- gráficas del anaquel ----
    // Gasto por día: lo que se repartió entre dos conteos (sin picos), o lo que se marcó (tomas), o el promedio diario.
    const consDia = (a, iso) => {
      const tr = (a.tramos || []).find((t) => iso >= t.d && iso < t.h);
      if (tr) return tr.t / Math.max(1, dd(P0(tr.d), P0(tr.h)));
      if (a.gasto === 'horario') { let t = 0, hay = false; Object.keys(a.tomas || {}).forEach((k) => { if (k.slice(0, 10) === iso && a.tomas[k].st === 'dada') { hay = true; t += num(a.tomas[k].c) || num(((a.dosis || []).find((x) => x.h === k.slice(11)) || {}).c) || 1; } }); return hay || iso >= (a.qtyF || TISO) ? t : null; }
      if (a.gasto === 'necesita') { const v = (a.tomasN || []).filter((x) => x.t.slice(0, 10) === iso).reduce((t, x) => t + num(x.c), 0); return v || iso >= (a.qtyF || TISO) ? v : null; }
      if (a.gasto === 'conteo' || a.gasto === 'ojo') return null;
      if (!a.qtyF || iso < a.qtyF || iso > TISO) return null;
      const an = num((a.usos || {})[iso]); return iso === TISO || iso === a.qtyF ? an : Math.max(num(a.uso), an);
    };
    const grVista = s.grVista || 'dias', grPer = s.grPer || 'Semana';
    const grItems = invC.filter((a) => a.gasto !== 'ojo');
    const grSel = grItems.find((a) => a.id === s.grItem) || grItems[0] || null;
    let grBars = [], grTrend = '', grUnidad = '';
    if (grSel) {
      grUnidad = grSel.cuenta === 'solopaq' ? 'paquetes' : grSel.unidad || 'piezas';
      const buckets = [];
      if (grPer === 'Semana') { const lun = addD(TODAY, -((TODAY.getDay() + 6) % 7)); for (let i = 7; i >= 0; i--) { const d0 = addD(lun, -7 * i); buckets.push({ ini: d0, dias: 7, lbl: d0.getDate() + ' ' + MES[d0.getMonth()] }); } }
      else { for (let i = 5; i >= 0; i--) { const ini = new Date(TODAY.getFullYear(), TODAY.getMonth() - i, 1), fin = new Date(ini.getFullYear(), ini.getMonth() + 1, 1); buckets.push({ ini, dias: dd(ini, fin), lbl: MES[ini.getMonth()] }); } }
      const vals = buckets.map((b) => { let t = 0, hay = false; for (let k = 0; k < b.dias; k++) { const d = addD(b.ini, k); if (d > TODAY) break; const v = consDia(grSel, ISO(d)); if (v != null) { hay = true; t += v; } } return hay ? t : null; });
      const mx = Math.max(1e-9, ...vals.filter((v) => v != null));
      const sel = s.grBar != null ? s.grBar : vals.length - 1;
      grBars = buckets.map((b, i) => ({ lbl: b.lbl, h: vals[i] == null ? '0%' : Math.max(3, (vals[i] / mx) * 100) + '%', vacio: vals[i] == null, lleno: vals[i] != null, txt: vals[i] == null ? '' : UNO(Math.round(vals[i] * 2) / 2), ver: i === sel && vals[i] != null, pick: () => set({ grBar: i }), color: i === sel ? 'var(--ac)' : 'color-mix(in srgb, var(--ac) 55%, var(--sf))', aria: (grPer === 'Semana' ? 'Semana del ' : '') + b.lbl + ': ' + (vals[i] == null ? 'sin datos' : UNO(vals[i]) + ' ' + grUnidad) }));
      const conDatos = vals.map((v, i) => [v, i]).filter((x) => x[0] != null && x[1] < vals.length - 1);
      if (conDatos.length >= 2) { const ult = conDatos[conDatos.length - 1][0], prev = conDatos.slice(0, -1).reduce((t, x) => t + x[0], 0) / (conDatos.length - 1); const r = prev > 0 ? (ult - prev) / prev : 0; grTrend = r > 0.15 ? 'Va subiendo: ' + (grPer === 'Semana' ? 'la semana pasada' : 'el mes pasado') + ' gastó ' + Math.round(r * 100) + '% más que antes.' : r < -0.15 ? 'Va bajando: ' + (grPer === 'Semana' ? 'la semana pasada' : 'el mes pasado') + ' gastó ' + Math.round(-r * 100) + '% menos que antes.' : 'Se mantiene parecido.'; }
      else grTrend = 'Todavía hay pocos datos: la gráfica se va llenando conforme uses la app.';
    }
    const grDias = invC.filter((a) => a.gasto !== 'ojo' && a.d < 999).sort((p, q) => p.d - q.d).map((a) => ({ name: a.name, dias: a.d < 1 ? 'hoy' : Math.floor(a.d) + (Math.floor(a.d) === 1 ? ' día' : ' días'), w: Math.max(2, Math.min(100, (a.d / 60) * 100)) + '%', color: a.color, estado: a.d <= 3 ? 'urgente' : a.d <= 10 ? 'pronto' : 'bien' }));
    const grSin = invC.filter((a) => a.gasto !== 'ojo' && a.d >= 999).map((a) => a.name).join(', ');

    // ---- cortes de la tarjeta de crédito (día de corte y de pago los pone la persona) ----
    const TF = s.tdcFechas || null, diaC = TF ? parseInt(TF.corte, 10) || 0 : 0, diaP = TF ? parseInt(TF.pago, 10) || 0 : 0, hayTF = diaC > 0 && diaP > 0;
    const ultDia = (y, m) => new Date(y, m + 1, 0).getDate();
    const corteD = (k) => { const y = Math.floor(k / 12), m = k % 12; return new Date(y, m, Math.min(diaC, ultDia(y, m))); };
    const pagoD = (k) => { let y = Math.floor(k / 12), m = k % 12; if (diaP <= diaC) { m++; if (m > 11) { m = 0; y++; } } return new Date(y, m, Math.min(diaP, ultDia(y, m))); };
    const corteK = (d) => { const k = d.getFullYear() * 12 + d.getMonth(); return d.getDate() > Math.min(diaC, ultDia(d.getFullYear(), d.getMonth())) ? k + 1 : k; };
    const kHoy = hayTF ? corteK(TODAY) : 0;
    const corteTxtK = (k) => 'corte del ' + fD(corteD(k)) + ' · pagas a más tardar el ' + fD(pagoD(k));
    const esCompraTdc = (g) => g.de === 'Tarjeta' && (g.tipo === 'gasto' || g.tipo === 'mover' || g.tipo === 'ajuste');
    const PFde = (g) => g.tipo === 'ajuste' ? g.monto : Math.abs(g.monto) + (g.tipo === 'mover' ? num(g.comision) : 0);
    const queDe = (g) => String(g.concepto || '').replace(/^Compra: /, '').replace(/ a \d+ meses$/, '').toLowerCase();
    const legItemDe = (g) => g.estrId && g.meses == null && / a \d+ meses$/.test(g.concepto || '') ? s.items.find((it) => it.estrId === g.estrId && it.msi && it.activo !== false && String(it.title).toLowerCase() === queDe(g) + ' · mensualidad') || null : null;
    const mesesDe = (g) => {
      if (g.tipo !== 'gasto') return null;
      const PF = PFde(g);
      if (g.meses != null) { const n = parseInt(g.meses, 10) || 0; return n > 1 ? { n, mens: num(g.mens) || Math.round(PF / n * 100) / 100 } : null; }
      const mm = g.estrId && (g.concepto || '').match(/ a (\d+) meses$/); if (!mm) return null;
      const n = parseInt(mm[1], 10), it = legItemDe(g); return { n, mens: it ? num(it.monto) : Math.round(PF / n * 100) / 100, item: it };
    };
    const tdcCargos = () => {
      if (!hayTF) return [];
      const out = [], linked = new Set();
      s.gastos.filter(esCompraTdc).forEach((g) => {
        const k0 = corteK(P0(g.fecha || TISO)) + (g.corteAj || 0), mm = mesesDe(g), go = openRep('mov', g.id), dTxt = 'del ' + fD(P0(g.fecha || TISO));
        if (mm && mm.item) linked.add(mm.item.id);
        if (mm) for (let i = 0; i < mm.n; i++) out.push({ k: k0 + i, monto: mm.mens, title: g.concepto, sub: 'mensualidad ' + (i + 1) + ' de ' + mm.n + ' · compra ' + dTxt, go });
        else out.push({ k: k0, monto: PFde(g), title: g.concepto, sub: (g.tipo === 'ajuste' ? 'ajuste ' : g.tipo === 'mover' ? 'le pediste a la tarjeta ' : 'compra ') + dTxt + (g.corteAj ? ' · la moviste de corte' : ''), go });
      });
      occList(TODAY, corteD(kHoy + 1), (it) => it.paga === 'Tarjeta' && !linked.has(it.id)).forEach((o) => out.push({ k: corteK(o.d), monto: num(o.it.monto), title: o.it.title, sub: 'programado para el ' + fD(o.d), go: openDet(o.it, o.d), prog: true }));
      return out;
    };
    const tfSug = () => { const n = (t) => { const m = String(t || '').match(/\d+/); return m ? m[0] : ''; }; const ic = s.items.find((x) => x.id === IDS.corte), ip = s.items.find((x) => x.id === IDS.pagoTdc); return { tasa: TF && TF.tasa !== '' && TF.tasa != null ? String(TF.tasa) : '', corte: TF ? String(TF.corte) : (ic && ic.diasMes) || n(C.corteTxt), pago: TF ? String(TF.pago) : (ip && ip.diasMes) || n(C.pagoTxt) }; };
    const tf = { ...tfSug(), edit: !hayTF, ...(s.tf || {}) };
    const tfSet = { corte: (e) => set({ tf: { ...tf, corte: e.target.value } }), pago: (e) => set({ tf: { ...tf, pago: e.target.value } }), tasa: (e) => set({ tf: { ...tf, tasa: e.target.value } }) };
    const tfGuardar = () => { const c = parseInt(tf.corte, 10), p = parseInt(tf.pago, 10), ta = String(tf.tasa || '').trim() === '' ? '' : num(tf.tasa); if (!(c >= 1 && c <= 31) || !(p >= 1 && p <= 31)) { toastErr('Escribe el día de corte y el día de pago (de 1 a 31).'); return; } act({ tdcFechas: { corte: c, pago: p, tasa: ta }, tf: null }, 'Fechas de la tarjeta guardadas: corte día ' + c + ', pago día ' + p); };
    const cortesVista = () => {
      if (!hayTF) return [];
      const all = tdcCargos(), grp = (k, name) => { const rows = all.filter((x) => x.k === k).sort((a, b) => (a.prog ? 1 : 0) - (b.prog ? 1 : 0)); const tot = rows.reduce((a, r) => a + r.monto, 0); return { name, sub: 'Cierra el ' + fD(corteD(k)) + ' · pagas a más tardar el ' + fD(pagoD(k)), total: fmt(tot), hasRows: rows.length > 0, noRows: rows.length === 0, rows: rows.map((r) => ({ title: r.title, sub: r.sub, v: fmt(r.monto), c: r.prog ? 'var(--mut)' : (r.monto < 0 ? OK : 'inherit'), go: r.go })) }; };
      const out = [];
      if (pagoD(kHoy - 1) >= TODAY) out.push(grp(kHoy - 1, 'Corte que ya cerró (falta pagarlo)'));
      out.push(grp(kHoy, 'Este corte'), grp(kHoy + 1, 'Siguiente corte'));
      return out;
    };
    // corregir una compra ya guardada: fecha, contado o a meses, y corte
    const openCc = (g) => () => { const mm = mesesDe(g); set({ sheet: 'cc', cc: { id: g.id, fecha: g.fecha || TISO, forma: mm ? 'meses' : 'contado', meses: mm ? String(mm.n) : '', mens: mm ? String(mm.mens) : '', aj: g.corteAj || 0 } }); };
    const ccG = s.cc ? s.gastos.find((x) => x.id === s.cc.id) : null, cc = s.cc || {};
    const ccUp = (o) => set({ cc: { ...cc, ...o } });
    const ccSet = { fecha: (e) => ccUp({ fecha: e.target.value }), meses: (e) => ccUp({ meses: e.target.value, mens: '' }), mens: (e) => ccUp({ mens: e.target.value }) };
    const ccK = ccG && hayTF ? corteK(P0(cc.fecha || TISO)) + (cc.aj || 0) : 0;
    const ccFormas = [['contado', 'De una vez'], ['meses', 'A meses']].map(([k, name]) => ({ name, on: cc.forma === k ? 'on' : '', pick: () => ccUp({ forma: k }) }));
    const ccAjs = [[-1, 'Corte anterior'], [0, 'El que toca'], [1, 'Siguiente corte']].map(([k, name]) => ({ name, on: (cc.aj || 0) === k ? 'on' : '', pick: () => ccUp({ aj: k }) }));
    const ccGuardar = () => {
      if (!ccG) return;
      const PF = PFde(ccG), n = parseInt(cc.meses, 10) || 0, aMeses = ccG.tipo === 'gasto' && cc.forma === 'meses';
      if (aMeses && n < 2) { toastErr('Escribe a cuántos meses (2 o más).'); return; }
      const antes = mesesDe(ccG), g2 = { ...ccG, fecha: cc.fecha || ccG.fecha, corteAj: cc.aj || 0 };
      if (ccG.tipo === 'gasto') { g2.meses = aMeses ? n : 0; g2.mens = aMeses ? (num(cc.mens) || Math.round(PF / n * 100) / 100) : 0; g2.concepto = String(ccG.concepto || '').replace(/ a \d+ meses$/, aMeses ? ' a ' + n + ' meses' : ''); }
      const patch = { sheet: null, cc: null, gastos: s.gastos.map((x) => x.id === ccG.id ? g2 : x) };
      if (ccG.tipo === 'gasto') { const d = (aMeses ? PF : 0) - (antes ? PF : 0); if (Math.abs(d) > 0.004) patch.tdcMsi = Math.max(0, Math.round((MSI0 + d) * 100) / 100); }
      if (antes && antes.item) patch.items = s.items.map((x) => x.id === antes.item.id ? { ...x, activo: false } : x);
      act(patch, hayTF ? 'Acomodada: entra en el ' + corteTxtK(corteK(P0(g2.fecha)) + g2.corteAj).replace(' · ', ' y la ') : 'Compra corregida');
    };

    // ---- hoja de movimientos (gasto, ingreso, mover, pago, ajuste) ----
    const MF0 = { tipo: 'gasto', monto: '', fecha: TISO, concepto: '', de: 'Débito', medio: 'Digital', frente: 'María', a: 'Débito', origen: 'Clases', comision: '', tasa: '', deuda: 'Tarjeta', quinc: false, motivo: '', forma: 'contado', meses: '', mens: '', pagoK: '', edoNoInt: '', edoMin: '', modoInt: false };
    // pago de la tarjeta: para no generar intereses y pago mínimo (estimados que se corrigen con el estado de cuenta)
    const r2 = (x) => Math.round(x * 100) / 100;
    const kCerr = hayTF ? kHoy - 1 : null, edo = hayTF ? ((s.edoCta || {})[kCerr] || {}) : ((s.edoCta || {}).sin || {});
    const tdcFuturo = hayTF ? tdcCargos().filter((x) => !x.prog && x.k > kCerr).reduce((a, x) => a + x.monto, 0) : MSI0;
    const noIntEst = r2(Math.max(0, s.tdc - tdcFuturo)), minEst = noIntEst > 0.005 ? r2(Math.min(noIntEst, Math.max(noIntEst * 0.015, LIMITE * 0.0125))) : 0;
    const tasaTdc = TF ? num(TF.tasa) : 0;
    const openMf = (tipo, extra) => () => set({ sheet: 'mf', files: [], mf: { ...MF0, tipo, ...(tipo === 'mover' || tipo === 'pago' ? { de: 'Dinero reunido' } : {}), ...(tipo === 'pago' && extra && extra.deuda === 'Moto' ? { monto: String(s.reciboMonto) } : {}), ...(extra || {}), ...(tipo === 'pago' ? ((extra && extra.deuda === 'Moto') ? { pagoK: 'recibo' } : { pagoK: 'noint', monto: String(edo.noInt != null ? edo.noInt : noIntEst) }) : {}) } });
    const mf = { ...MF0, ...(s.mf || {}) };
    const mfUp = (o) => set({ mf: { ...mf, ...o } });
    const mfSet = {}; ['monto', 'fecha', 'concepto', 'de', 'a', 'comision', 'tasa', 'meses', 'mens'].forEach((k) => { mfSet[k] = (e) => mfUp({ [k]: e.target.value }); });
    const mfPedir = mf.tipo === 'mover' && mf.de === 'Tarjeta';
    const pNoInt = String(mf.edoNoInt).trim() !== '' ? num(mf.edoNoInt) : (edo.noInt != null ? edo.noInt : noIntEst);
    const pMin = String(mf.edoMin).trim() !== '' ? num(mf.edoMin) : (edo.min != null ? edo.min : minEst);
    const mfMeses = mf.de === 'Tarjeta' && mf.forma === 'meses' ? (parseInt(mf.meses, 10) || 0) : 0;
    const mfOp = mf.tipo === 'pago' ? { tipo: 'pago', monto: mf.monto, de: mf.de, a: mf.deuda } : mf.tipo === 'gasto' ? { tipo: 'gasto', monto: mf.monto, de: mf.de, meses: mfMeses } : mf.tipo === 'ingreso' ? { tipo: 'ingreso', monto: mf.monto, a: mf.a } : mf.tipo === 'mover' ? { tipo: 'mover', monto: mf.monto, de: mf.de, a: mf.a, comision: mf.comision, tasa: mf.tasa } : { tipo: 'ajuste', monto: mf.modoInt ? String((s.tdc || 0) + num(mf.monto)) : mf.monto, de: mf.de };
    const mfRun = runOps([mfOp], BASE), mfR = mfRun.res[0];
    const mfVacio = mf.tipo === 'ajuste' ? String(mf.monto).trim() === '' : num(mf.monto) <= 0;
    // ajuste: diferencia contra lo anotado y si es a favor o en contra
    const ajCr = mf.de === 'Tarjeta', ajAntes = ajCr ? (s.tdc || 0) : (s.cuentas[mf.de] || 0);
    const ajNuevo = mf.modoInt ? ajAntes + num(mf.monto) : num(mf.monto), ajDif = mfVacio ? 0 : Math.round((ajNuevo - ajAntes) * 100) / 100, ajCero = Math.abs(ajDif) < 0.005;
    const ajFav = ajCr ? ajDif < 0 : ajDif > 0;
    const ajTxt = ajCero ? 'Coincide con lo anotado: no hay diferencia.'
      : (ajFav ? 'A favor: ' : 'En contra: ') + (ajCr ? (ajDif > 0 ? 'debes ' + fmt(ajDif) + ' más' : 'debes ' + fmt(-ajDif) + ' menos') : (ajDif > 0 ? 'tienes ' + fmt(ajDif) + ' más' : 'tienes ' + fmt(-ajDif) + ' menos')) + ' de lo que tenías anotado (' + fmt(ajAntes) + ').';
    const AJ_MOTIVOS = ajCr ? ['Gasto no anotado', 'Comisión', 'Interés', 'Impuesto', 'Pago no anotado', 'Centavos', 'Otro'] : ['Gasto no anotado', 'Comisión', 'Interés', 'Impuesto', 'Ingreso no anotado', 'Centavos', 'Otro'];
    const ajMotivos = AJ_MOTIVOS.map((name) => ({ name, on: mf.motivo === name ? 'on' : '', pick: () => mfUp({ motivo: mf.motivo === name ? '' : name }) }));
    const MFT = { gasto: '− Gasto', ingreso: '+ Ingreso', mover: '⇄ Mover', pago: 'Pagar deuda' };
    const mfTipos = Object.keys(MFT).map((k) => ({ name: MFT[k], on: mf.tipo === k ? 'on' : '', pick: () => set({ mf: { ...mf, tipo: k, de: k === 'gasto' ? 'Débito' : (k === 'mover' || k === 'pago' ? 'Dinero reunido' : mf.de), monto: k === 'pago' ? (mf.deuda === 'Moto' ? String(s.reciboMonto) : String(pNoInt)) : mf.monto, pagoK: k === 'pago' ? (mf.deuda === 'Moto' ? 'recibo' : 'noint') : mf.pagoK } }) }));
    const mfTitle = { gasto: 'Registrar gasto', ingreso: 'Registrar ingreso', mover: mfPedir ? 'Pedir a la tarjeta' : 'Mover dinero', pago: 'Pagar una deuda', ajuste: mf.modoInt ? 'Anotar intereses' : ajCr ? 'Ajustar tarjeta de crédito' : 'Ajustar ' + ctaName(mf.de) }[mf.tipo];
    const mfHint = { gasto: 'Un gasto que ya salió. Se descuenta de donde lo pagaste; si fue con la de crédito, sube lo que debes.', ingreso: 'Dinero que ya te llegó: de dónde vino y a dónde llegó.', mover: 'Pasar dinero entre tus cuentas: no ganas ni pierdes, solo cambia de lugar. Si sale de la tarjeta de crédito, es pedirle prestado.', pago: 'Abonar a la tarjeta o a la moto. Solo con dinero que sí tienes, y no más de lo que debes.', ajuste: mf.modoInt ? 'Los intereses que dice tu estado de cuenta. Se suman a lo que debes y quedan como ajuste en contra, aparte de tus gastos.' : mf.de === 'Tarjeta' ? 'Escribe lo que debes según el banco, con centavos. La app te dice la diferencia y la guarda como ajuste, aparte de tus gastos.' : 'Escribe lo que tienes según el banco, con centavos. La app te dice la diferencia y la guarda como ajuste, aparte de tus gastos e ingresos.' }[mf.tipo];
    const mfMontoLbl = { gasto: 'Cuánto', ingreso: 'Cuánto entró', mover: mfPedir ? 'Cuánto pides' : 'Cuánto mueves', pago: 'Cuánto pagas', ajuste: mf.modoInt ? 'Cuánto te cobraron (con IVA)' : ajCr ? 'Cuánto debes según el banco' : 'Cuánto tienes según el banco' }[mf.tipo];
    const mfBtn = { gasto: 'Guardar gasto', ingreso: 'Guardar ingreso', mover: mfPedir ? 'Registrar lo que pedí' : 'Mover', pago: mf.deuda === 'Moto' ? (mf.pagoK === 'capital' ? 'Abonar a capital' : 'Pagar recibo ' + (s.recibo + 1)) : 'Registrar pago', ajuste: mf.modoInt ? 'Anotar intereses' : 'Ajustar' }[mf.tipo];
    const mfDeudas = [['Tarjeta', 'Tarjeta de crédito'], ['Moto', 'Moto']].map(([k, name]) => ({ name, on: mf.deuda === k ? 'on' : '', pick: () => mfUp({ deuda: k, pagoK: k === 'Moto' ? 'recibo' : 'noint', monto: k === 'Moto' ? String(s.reciboMonto) : String(pNoInt) }) }));
    const mfAtajos = mf.deuda === 'Moto'
      ? [['recibo', 'Recibo ' + (s.recibo + 1) + ': ' + fmt(s.reciboMonto), String(s.reciboMonto)], ['capital', 'Abonar a capital', '']]
        .map(([k, name, monto]) => ({ name, on: mf.pagoK === k ? 'on' : '', pick: () => mfUp({ pagoK: k, monto, quinc: false }) }))
      : [['noint', 'Para no generar intereses: ' + fmt(pNoInt), String(pNoInt)], ['min', 'Pago mínimo: ' + fmt(pMin), String(pMin)], ['todo', 'Todo lo que debes: ' + fmt(Math.max(0, s.tdc)), String(Math.max(0, r2(s.tdc)))], ['otro', 'Otra cantidad', '']]
        .map(([k, name, monto]) => ({ name, on: mf.pagoK === k ? 'on' : '', pick: () => mfUp({ pagoK: k, monto }) }));
    const mfEsTdcPago = mf.tipo === 'pago' && mf.deuda !== 'Moto';
    const pagoM = num(mf.monto), resto = r2(pNoInt - pagoM), intEst = tasaTdc > 0 ? r2(resto * tasaTdc / 100 / 12 * 1.16) : 0;
    const mfPagoInfo = !mfEsTdcPago || !(pagoM > 0) ? '' : resto <= 0.005 ? 'Con esto no generas intereses de este corte.'
      : 'Te faltarían ' + fmt(resto) + ' para no generar intereses: el banco te cobra intereses sobre eso' + (tasaTdc > 0 ? ' (aprox. ' + fmt(intEst) + ' en tu siguiente corte, con IVA, a tu tasa de ' + tasaTdc + '% anual).' : '. Para calcular cuánto, pon tu tasa anual en la tarjeta (Cortes › Cambiar).') + ' Cuando te los cobren, anótalos con "Anotar intereses".';
    const mfPagoDe = hayTF ? 'Es del corte del ' + fD(corteD(kCerr)) + ' · pagas a más tardar el ' + fD(pagoD(kCerr)) + '.' : 'Pon tu día de corte y de pago en la tarjeta para saber de qué corte es.';
    const mfEdoTxt = 'Montos ' + ((edo.noInt != null || String(mf.edoNoInt).trim() !== '') ? 'de tu estado de cuenta.' : 'calculados por la app (aprox.). Si tu estado de cuenta dice otra cosa, escríbelo aquí:');
    const mfEdoSet = { noInt: (e) => mfUp({ edoNoInt: e.target.value, ...(mf.pagoK === 'noint' ? { monto: e.target.value } : {}) }), min: (e) => mfUp({ edoMin: e.target.value, ...(mf.pagoK === 'min' ? { monto: e.target.value } : {}) }) };
    const ORIGENES = ['Clases', 'Pensión de María', 'Bienestar', 'Incapacidad', 'Apoyo familiar', 'Otro'];
    const mfOrigenes = ORIGENES.map((name) => ({ name, on: mf.origen === name ? 'on' : '', pick: () => mfUp({ origen: name, a: ['Pensión de María', 'Bienestar', 'Incapacidad'].includes(name) ? 'Dinero de María' : mf.a }) }));
    const mfMedios = ['Física', 'Digital'].map((name) => ({ name: 'Tarjeta ' + name.toLowerCase(), on: mf.medio === name ? 'on' : '', pick: () => mfUp({ medio: name }) }));
    const mfFrentes = ['María', 'Paty', 'Moto', 'Casa', 'Personal'].map((name) => ({ name, on: mf.frente === name ? 'on' : '', pick: () => mfUp({ frente: name }) }));
    const mfGuardar = () => {
      if (mfVacio) { toastErr('Escribe el monto.'); return; }
      if (!mfR.ok) { toastErr('No se puede: ' + mfR.err); return; }
      if (mf.tipo === 'gasto' && mf.de === 'Tarjeta' && mf.forma === 'meses' && mfMeses < 2) { toastErr('Escribe a cuántos meses (2 o más).'); return; }
      if (mf.tipo === 'ajuste' && ajCero) { toastErr('No hay diferencia: lo anotado ya coincide con el banco.'); return; }
      const st = mfRun.st, m = num(mf.monto), fecha = mf.fecha || TISO;
      const patch = { sheet: null, files: [], cuentas: st.cuentas, tdc: st.tdc, moto: st.moto, tdcMsi: st.tdcMsi };
      const medio = mf.tipo === 'gasto' && conMedio(mf.de) ? mf.medio : '';
      let mov, msg, cele = null;
      if (mf.tipo === 'gasto') { mov = mkMov({ tipo: 'gasto', monto: -m, concepto: mf.concepto || 'Gasto', de: mf.de, medio, frente: mf.frente, fecha, files: s.files, ...(mf.de === 'Tarjeta' ? { meses: mfMeses, mens: mfMeses ? (num(mf.mens) || Math.round(m / mfMeses * 100) / 100) : 0 } : {}) }, mfR); msg = 'Gasto de ' + fmt0(m) + ' guardado (' + ctaName(mf.de) + (medio ? ' ' + medio.toLowerCase() : '') + ')'; }
      else if (mf.tipo === 'ingreso') { mov = mkMov({ tipo: 'ingreso', monto: m, concepto: mf.concepto || mf.origen, origen: mf.origen, a: mf.a, fecha }, mfR); msg = 'Ingreso de ' + fmt0(m) + ' guardado'; cele = { title: '¡Entró dinero!', line: '+' + fmt0(m) + ' de ' + mf.origen.toLowerCase() + ' · llegó a ' + mf.a, color: '#079455' }; }
      else if (mf.tipo === 'mover') { mov = mkMov({ tipo: 'mover', monto: m, concepto: mfPedir ? 'Pedí a la tarjeta' : 'Moví dinero', de: mf.de, a: mf.a, comision: mfPedir ? num(mf.comision) : 0, tasa: mfPedir ? num(mf.tasa) : 0, fecha }, mfR); msg = mfPedir ? 'Pediste ' + fmt0(m) + ' a la tarjeta: ahora ' + debeTxt(st.tdc) : 'Moviste ' + fmt0(m) + ' de ' + mf.de + ' a ' + mf.a; }
      else if (mf.tipo === 'pago' && mf.deuda === 'Moto' && mf.pagoK === 'capital') { mov = mkMov({ tipo: 'pago', monto: -m, concepto: 'Moto, abono a capital', pagoK: 'capital', de: mf.de, a: 'Moto', fecha }, mfR); msg = 'Abonaste ' + fmt(m) + ' a capital de la moto. Ahora debes ' + fmt(st.moto); cele = { title: '¡Abono a capital!', line: 'Ahora debes ' + fmt(st.moto) + ' de la moto', color: '#0E9384' }; }
      else if (mf.tipo === 'pago' && mf.deuda === 'Moto') {
        const n = s.recibo + 1; mov = mkMov({ tipo: 'pago', monto: -m, concepto: 'Moto, recibo ' + n, de: mf.de, a: 'Moto', fecha }, mfR);
        patch.recibo = n; patch.recibos = [{ n, fecha, monto: m, de: mf.de }, ...s.recibos];
        if (mf.quinc && Math.abs(m - s.reciboMonto) > 0.004) { patch.reciboMonto = m; patch.items = s.items.map((x) => x.id === IDS.motoRecibo ? { ...x, monto: m } : x); }
        msg = 'Recibo ' + n + ' de la moto pagado'; cele = { title: '¡Recibo ' + n + ' pagado!', line: 'Te faltan ' + (C.motoTotal - n) + ' recibos para liquidar la moto', color: '#0E9384', hasBar: true, from: (s.recibo / (C.motoTotal || 1) * 100) + '%', to: (n / (C.motoTotal || 1) * 100) + '%', barLbl: 'Llevas ' + n + ' de ' + C.motoTotal };
      }
      else if (mf.tipo === 'pago') { mov = mkMov({ tipo: 'pago', monto: -m, concepto: 'Pago a la tarjeta' + ({ noint: ' · para no generar intereses', min: ' · pago mínimo', todo: ' · todo lo que debía' }[mf.pagoK] || ''), pagoK: mf.pagoK, de: mf.de, a: 'Tarjeta', fecha }, mfR); { const e2 = { ...edo }; if (String(mf.edoNoInt).trim() !== '') e2.noInt = num(mf.edoNoInt); if (String(mf.edoMin).trim() !== '') e2.min = num(mf.edoMin); if (e2.noInt !== edo.noInt || e2.min !== edo.min) patch.edoCta = { ...(s.edoCta || {}), [hayTF ? kCerr : 'sin']: e2 }; } msg = 'Pago de ' + fmt0(m) + ' a la tarjeta'; const pa = Math.round(100 - s.tdc / LIMITE * 100), pb = Math.round(100 - st.tdc / LIMITE * 100); cele = { title: '¡Pago hecho!', line: 'Antes: ' + debeTxt(s.tdc) + '. Ahora: ' + debeTxt(st.tdc) + '.', color: '#079455', hasBar: true, from: pa + '%', to: pb + '%', barLbl: 'Crédito libre: ' + pb + '% de tu tarjeta' }; }
      else { const efecto = ajFav ? 'favor' : 'contra'; mov = mkMov({ tipo: 'ajuste', monto: ajDif, concepto: 'Ajuste' + (mf.motivo ? ': ' + mf.motivo : '') + (mf.concepto ? ' · ' + mf.concepto : ''), motivo: mf.motivo, nota: mf.concepto, efecto, antes: ajAntes, despues: r2(ajNuevo), de: mf.de, a: mf.de, fecha }, mfR); msg = mf.modoInt ? 'Intereses anotados: ' + fmt(ajDif) + '. Ya se sumaron a lo que debes.' : 'Ajuste ' + (ajFav ? 'a favor' : 'en contra') + ' de ' + fmt(Math.abs(ajDif)) + ' en ' + (ajCr ? 'la tarjeta de crédito' : ctaName(mf.de)); }
      patch.gastos = [mov, ...s.gastos];
      act(patch, msg, cele);
    };

    // ---- cuentas ----
    const cargosDe = (k) => ACT.filter((it) => it.dinero === 'gasto' && num(it.monto) > 0 && it.paga === k);
    const llegaA = (k) => ACT.filter((it) => it.dinero === 'ingreso' && num(it.monto) > 0 && (it.a || 'Débito') === k);
    const sinCuenta = ACT.filter((it) => it.dinero === 'gasto' && num(it.monto) > 0 && !it.paga);
    const gd = s.guardado || { donde: '', origen: '' };
    const CTAS = [
      { k: 'Débito', ico: 'TD', tipo: 'Tarjeta de débito', sub: 'física y digital · misma cuenta' },
      { k: 'Tarjeta', ico: 'TC', tipo: 'Tarjeta de crédito', sub: 'física y digital · corte ' + C.corteTxt },
      { k: 'Efectivo', ico: '$', tipo: 'Efectivo', sub: 'lo que traes' },
      { k: 'Dinero reunido', ico: 'DR', tipo: 'Bolsa', sub: C.reunidoSub },
      { k: 'Dinero de María', ico: 'M', tipo: 'Bolsa', sub: C.mariaBolsaSub || 'pensión, Bienestar, apoyos' },
      { k: 'Dinero guardado', ico: 'G', tipo: 'Guardado', sub: gd.donde ? 'en ' + gd.donde : 'toca para anotar dónde está' }
    ];
    const goCuenta = (k) => () => set({ tab: 'cuenta', sheet: null, cuentaSel: k });
    const goCuentas = () => set({ tab: 'cuentas', sheet: null });
    const ctaRow = (k) => { const c = CTAS.find((x) => x.k === k); if (k === 'Tarjeta') return { name: 'Tarjeta de crédito', ico: c.ico, sub: c.sub + ' · ' + cargosDe('Tarjeta').length + ' cargos fijos', txt: fmt0(Math.abs(s.tdc)), lbl: s.tdc > 0.005 ? 'debes' : s.tdc < -0.005 ? 'saldo a favor' : 'no debes', color: s.tdc > 0.005 ? WARN : OK, open: goCuenta(k) };
      return { name: k, ico: c.ico, sub: k === 'Débito' ? c.sub + ' · ' + cargosDe('Débito').length + ' cargos fijos' : c.sub, txt: fmt0(s.cuentas[k] || 0), lbl: k === 'Dinero guardado' ? 'guardado' : 'tienes', color: k === 'Dinero guardado' ? 'var(--mut)' : 'inherit', open: goCuenta(k) }; };
    const ctaGroups = [
      { name: 'Tarjetas', hasNote: false, note: '', gl: gl.tdc || gl.hay, bs: 'solid', rows: [ctaRow('Débito'), ctaRow('Tarjeta')] },
      { name: 'Efectivo y bolsas', hasNote: true, note: 'Junto con la débito suman "Cuánto hay": ' + fmt0(hay) + '.', gl: gl.hay, bs: 'solid', rows: [ctaRow('Efectivo'), ctaRow('Dinero reunido'), ctaRow('Dinero de María')] },
      { name: 'Guardado', hasNote: true, note: 'No cuenta en "Cuánto hay" ni lo usan las estrategias. Solo se mueve si tú lo mueves.', gl: '', bs: 'dashed', rows: [ctaRow('Dinero guardado')] }
    ];
    const in30 = (it) => occ(it, TODAY, T30);
    const ct = (() => {
      const k = s.cuentaSel; const meta = CTAS.find((c) => c.k === k); if (!meta) return { actions: [], cargos: [], movs: [], medios: [] };
      const isCr = k === 'Tarjeta', isG = k === 'Dinero guardado', cargos = cargosDe(k).concat(llegaA(k));
      const movs = s.gastos.filter((g) => g.de === k || g.a === k);
      const cargo30 = cargosDe(k).reduce((acc, it) => acc + in30(it).length * num(it.monto), 0);
      const saldo = isCr ? null : (s.cuentas[k] || 0);
      const falta = k === 'Débito' && cargo30 > saldo ? cargo30 - saldo : 0;
      const medios = conMedio(k) ? ['Física', 'Digital'].map((m) => { const subs = cargosDe(k).filter((it) => it.medio === m).length; const nm = movs.filter((g) => g.medio === m).length; return { name: 'Tarjeta ' + m.toLowerCase(), txt: subs + (subs === 1 ? ' cargo fijo' : ' cargos fijos') + ' · ' + nm + ' mov.' }; }) : [];
      return { name: isCr ? 'Tarjeta de crédito' : k, tipo: meta.tipo, goBack: goCuentas,
        q: isCr ? (s.tdc < -0.005 ? 'Saldo a favor' : 'Lo que debes') : (isG ? 'Lo que tienes guardado' : 'Lo que tienes'), big: isCr ? fmt(Math.abs(s.tdc)) : fmt(saldo), color: isCr ? (s.tdc > 0.005 ? WARN : OK) : 'inherit', gl: isCr ? gl.tdc : gl.hay,
        sub: isCr ? 'Libre: ' + fmt0(LIMITE - s.tdc) + ' de ' + fmt0(LIMITE) + ' · fecha límite de pago ' + C.pagoTxt + (MSI0 > 0.005 ? ' · compras a meses nuevas: ' + fmt0(MSI0) : '') : isG ? 'Aparte de "Cuánto hay". Tú decides cuándo moverlo.' : (cargo30 ? 'Cargos de esta cuenta en 30 días: ' + fmt0(cargo30) : meta.sub),
        hasBar: isCr, bar: Math.max(0, Math.min(100, Math.round(s.tdc / LIMITE * 100))) + '%',
        hasAlert: falta > 0, alert: 'En los próximos 30 días se cobran ' + fmt0(cargo30) + ' a esta tarjeta y tienes ' + fmt0(saldo) + '. Te faltan ' + fmt0(falta) + '.', meter: openMf('mover', { a: k, monto: String(Math.ceil(falta)) }),
        isGuardado: isG, donde: gd.donde, origen: gd.origen, setDonde: (e) => act({ guardado: { ...gd, donde: e.target.value } }, 'Anotado dónde está el dinero guardado'), setOrigen: (e) => act({ guardado: { ...gd, origen: e.target.value } }, 'Anotado de dónde salió el dinero guardado'),
        hasMedios: conMedio(k), medios,
        actions: isCr ? [{ name: 'Pagar la tarjeta', cls: 'btn', go: openMf('pago', { deuda: 'Tarjeta' }) }, { name: 'Pedir a la tarjeta', cls: 'btn2', go: openMf('mover', { de: 'Tarjeta', a: 'Débito' }) }, { name: '− Gasto con esta tarjeta', cls: 'btn2', go: openMf('gasto', { de: 'Tarjeta' }) }, { name: 'Ajustar (según el banco)', cls: 'btn2', go: openMf('ajuste', { de: 'Tarjeta', monto: String(Math.round(s.tdc * 100) / 100) }) }, { name: 'Anotar intereses', cls: 'btn2', go: openMf('ajuste', { de: 'Tarjeta', modoInt: true, motivo: 'Interés', monto: '' }) }]
          : isG ? [{ name: '⇄ Guardar más aquí', cls: 'btn2', go: openMf('mover', { de: 'Dinero reunido', a: k }) }, { name: '⇄ Sacar de aquí', cls: 'btn2', go: openMf('mover', { de: k, a: 'Débito' }) }, { name: 'Ajustar saldo', cls: 'btn2', go: openMf('ajuste', { de: k, monto: String(saldo) }) }]
          : [{ name: '− Gasto', cls: 'btn2', go: openMf('gasto', { de: k }) }, { name: '⇄ Meterle dinero', cls: 'btn2', go: openMf('mover', { a: k, de: k === 'Dinero reunido' ? 'Débito' : 'Dinero reunido' }) }, { name: '+ Ingreso', cls: 'btn2', go: openMf('ingreso', { a: k }) }, { name: 'Ajustar saldo', cls: 'btn2', go: openMf('ajuste', { de: k, monto: String(saldo) }) }],
        cargosLbl: isCr ? 'Suscripciones, cargos fijos y compras a meses' : 'Cargos fijos y lo que llega aquí', cargosVacio: isG ? 'El dinero guardado no tiene cargos.' : 'Ninguno asignado. En la ficha de un pago, Editar › "Con qué se paga".',
        cargos: cargos.map((it) => { const nx = nextOcc(it); return { title: it.title, color: colorOf(it), sub: ruleTxt(it).split(' · ')[0] + (it.medio ? ' · tarjeta ' + it.medio.toLowerCase() : '') + (it.msi ? ' · a meses' : ''), amt: (it.dinero === 'ingreso' ? '+' : '−') + fmt0(num(it.monto)), right: nx ? whenTxt(nx) : '', open: openDet(it, nx) }; }),
        hasCargos: cargos.length > 0, noCargos: cargos.length === 0, movs: movs.map(movView), hasMovs: movs.length > 0, noMovs: movs.length === 0,
        hasDetalle: isCr, detalle: openRep('tdc'), isCr, hayTF, tfEdit: isCr && tf.edit, tfVer: isCr && !tf.edit, tfTxt: hayTF ? 'Corte el día ' + diaC + ' · pago a más tardar el día ' + diaP + (tasaTdc > 0 ? ' · tasa ' + tasaTdc + '% anual' : ' · tasa sin anotar') : '', tfCambiar: () => set({ tf: { ...tf, edit: true } }), tfCancel: hayTF ? () => set({ tf: null }) : null, tfHasCancel: hayTF, cortes: isCr ? cortesVista() : [], sinTF: isCr && !hayTF };
    })();
    const movF = s.movFilt || 'Todo';
    const movSel = s.gastos.filter((g) => movF === 'Todo' || (movF === 'Entradas' && g.tipo === 'ingreso') || (movF === 'Salidas' && (g.tipo === 'gasto' || g.tipo === 'pago')) || (movF === 'Entre cuentas' && g.tipo === 'mover') || (movF === 'Ajustes' && g.tipo === 'ajuste'));
    const movFiltros = ['Todo', 'Entradas', 'Salidas', 'Entre cuentas', 'Ajustes'].map((name) => ({ name, on: movF === name ? 'on' : '', pick: () => set({ movFilt: name }) }));

    // ---- calendario: vista de dinero ----
    const CDT = ['Ya pasó', 'Esta semana', 'Lo que viene'], cdTab = CDT.includes(s.cdTab) ? s.cdTab : 'Esta semana';
    const cdTabs = CDT.map((name) => ({ name, on: cdTab === name ? 'on' : '', pick: () => set({ cdTab: name }) }));
    const cdRow = (it, d) => ({ title: it.title, sub: whenTxt(d) + (it.dinero === 'ingreso' ? ' · llega a ' + (it.a || 'Débito') : it.paga ? ' · con ' + ctaName(it.paga).toLowerCase() : ' · falta decir con qué'), v: (it.dinero === 'ingreso' ? '+' : '−') + fmt0(num(it.monto)), vc: it.dinero === 'ingreso' ? OK : (it.paga === 'Tarjeta' ? WARN : RED), color: colorOf(it), go: openDet(it, d) });
    const cdGroup = (ico, name, color, list, sign) => ({ ico, name, color, rows: list, total: list.length ? sign + fmt0(list.reduce((a, r) => a + num(String(r.v).replace(/[^0-9.]/g, '')), 0)) : '' });
    let cdGroups = [], cdHint = '';
    if (cdTab === 'Ya pasó') {
      cdHint = 'Lo que registraste (los últimos 60 días) y lo que el calendario tenía programado. Toca uno para ver su reporte.';
      const desde = addD(TODAY, -60), reg = s.gastos.filter((g) => P0(g.fecha || TISO) >= desde);
      const gRow = (g) => { const v = movView(g); return { title: g.concepto, sub: v.meta, v: v.montoTxt, vc: v.color, color: COLORS[g.frente] || (g.tipo === 'ingreso' ? COLORS.Ingresos : COLORS.Dinero), go: v.open }; };
      cdGroups = [
        cdGroup('−', 'Gastos registrados', RED, reg.filter((g) => g.tipo === 'gasto').map(gRow), '−'),
        cdGroup('+', 'Ingresos registrados', OK, reg.filter((g) => g.tipo === 'ingreso').map(gRow), '+'),
        cdGroup('↓', 'Pagos a deudas', 'var(--ac)', reg.filter((g) => g.tipo === 'pago').map(gRow), '−'),
        cdGroup('⇄', 'Entre cuentas', 'var(--mut)', reg.filter((g) => g.tipo === 'mover').map(gRow), ''),
        { ...cdGroup('=', 'Ajustes (aparte de gastos e ingresos)', 'var(--mut)', reg.filter((g) => g.tipo === 'ajuste').map(gRow), ''), total: '' },
        cdGroup('◷', 'Programado que ya pasó (30 días)', 'var(--mut)', occList(addD(TODAY, -30), addD(TODAY, -1), () => true).reverse().map((o) => cdRow(o.it, o.d)), '')
      ].filter((g) => g.rows.length);
    } else {
      const [a, b] = cdTab === 'Esta semana' ? [TODAY, addD(TODAY, 6)] : [addD(TODAY, 7), addD(TODAY, 60)];
      cdHint = cdTab === 'Esta semana' ? 'Lo que toca de hoy al ' + fD(b) + ', por tipo. Toca uno para abrir su ficha.' : 'Del ' + fD(a) + ' al ' + fD(b) + ' (60 días). Toca uno para abrir su ficha.';
      cdGroups = [
        cdGroup('−', 'Pagos (sale dinero)', RED, occList(a, b, esPagoSale).map((o) => cdRow(o.it, o.d)), '−'),
        cdGroup('+', 'Ingresos', OK, occList(a, b, (it) => it.dinero === 'ingreso').map((o) => cdRow(o.it, o.d)), '+'),
        cdGroup('▭', 'Cargos a tu tarjeta (suben lo que debes)', WARN, occList(a, b, esCargoTdc).map((o) => cdRow(o.it, o.d)), '')
      ].filter((g) => g.rows.length);
    }

    // ---- estrategias y simulador ----
    const sm = { steps: [], nombre: '', editId: null, ...(s.sm || {}) }, steps = sm.steps;
    const newStep = (tipo, o) => ({ id: Date.now() + Math.random(), tipo, que: '', precio: '', asoc: false, extra: '', forma: 'Meses sin intereses', meses: tipo === 'ingreso' ? '6' : '12', tasa: '', comision: '', con: tipo === 'compra' ? 'Tarjeta' : 'Dinero reunido', monto: '', a: tipo === 'pago' ? 'Tarjeta' : 'Débito', de: 'Dinero reunido', origen: '', veces: 'Una vez', ...(o || {}) });
    const setSm = (o) => set({ sm: { ...sm, ...o } });
    const setSteps = (st) => setSm({ steps: st });
    const updStep = (id, patch) => setSteps(steps.map((x) => x.id === id ? { ...x, ...patch } : x));
    const stepToOp = (st) => st.tipo === 'compra' ? { ...st, tipo: 'compra' } : st.tipo === 'pago' ? { tipo: 'pago', monto: st.monto, de: st.con, a: st.a } : st.tipo === 'ingreso' ? { tipo: 'ingreso', monto: st.monto, a: st.a, veces: st.veces, meses: st.meses } : { tipo: 'mover', monto: st.monto, de: st.de, a: st.a, comision: st.comision, tasa: st.tasa };
    const vacioStep = (st) => st.tipo === 'compra' ? num(st.precio) <= 0 : num(st.monto) <= 0;
    const evalEstr = (stArr) => {
      const r = runOps(stArr.map(stepToOp), BASE), meses = [];
      for (let i = 0; i < 24; i++) meses.push([]);
      let intereses = 0;
      r.res.forEach((x, j) => {
        if (!x.ok) return; const st = stArr[j];
        if (st.tipo === 'compra' && x.extra.n) { intereses += x.extra.interes; for (let k = 1; k <= x.extra.n && k <= 24; k++) meses[k - 1].push({ s: '−', c: RED, n: -x.extra.mens, t: (st.que || 'Compra') + ': mensualidad ' + k + ' de ' + x.extra.n + ' (' + fmt(x.extra.mens) + '), se suma a tu pago de la tarjeta' }); }
        if (st.tipo === 'ingreso' && x.extra.n) for (let k = 1; k <= x.extra.n && k <= 24; k++) meses[k - 1].push({ s: '+', c: OK, n: num(st.monto), t: (st.origen || 'Ingreso') + ' ' + k + ' de ' + x.extra.n + ' (' + fmt0(num(st.monto)) + ') llega a ' + st.a });
        if (st.tipo === 'mover' && st.de === 'Tarjeta') { intereses += x.extra.com || 0; if (x.extra.interes) meses[0].push({ s: '−', c: RED, n: -x.extra.interes, t: 'Interés aprox. de lo que pediste a la tarjeta (' + fmt(x.extra.interes) + ') si no lo pagas' }); }
      });
      const errs = r.res.filter((x, j) => !x.ok && !vacioStep(stArr[j])).length, vacios = stArr.filter(vacioStep).length;
      const extraMes = meses[0].reduce((a, e) => a + e.n, 0), nMeses = meses.filter((m) => m.length).length;
      return { r, meses, intereses, errs, vacios, tienes: hayOf(r.st.cuentas), debes: r.st.tdc + r.st.moto, libre: LIMITE - r.st.tdc, extraMes, nMeses };
    };
    const autoName = (stArr) => stArr.map((st) => st.tipo === 'compra' ? (st.que || 'Compra') + ' ' + (st.con !== 'Tarjeta' || st.forma === 'Contado' ? 'de contado' : 'a ' + st.meses + (st.forma === 'Meses con intereses' ? ' meses con interés' : ' MSI')) : st.tipo === 'pago' ? 'pagar ' + fmt0(num(st.monto)) + ' a ' + (st.a === 'Tarjeta' ? 'la tarjeta' : 'la moto') : st.tipo === 'ingreso' ? '+' + fmt0(num(st.monto)) + (st.veces === 'Cada mes' ? ' al mes' : '') : (st.de === 'Tarjeta' ? 'pedir ' : 'mover ') + fmt0(num(st.monto))).join(' + ').replace(/^./, (c) => c.toUpperCase());
    const descStep = (st) => st.tipo === 'compra' ? 'Comprar ' + (st.que || 'algo') + ' (' + fmt0(PF_OF(st)) + ') con ' + ctaName(st.con).toLowerCase() + (st.con === 'Tarjeta' && st.forma !== 'Contado' ? ' a ' + st.meses + ' meses' : ' de contado') : st.tipo === 'pago' ? 'Pagar ' + fmt0(num(st.monto)) + ' a ' + (st.a === 'Tarjeta' ? 'la tarjeta' : 'la moto') + ' con ' + st.con.toLowerCase() : st.tipo === 'ingreso' ? 'Recibir ' + fmt0(num(st.monto)) + (st.veces === 'Cada mes' ? ' cada mes por ' + st.meses + ' meses' : '') + ' en ' + st.a : (st.de === 'Tarjeta' ? 'Pedir ' + fmt0(num(st.monto)) + ' a la tarjeta' : 'Mover ' + fmt0(num(st.monto)) + ' de ' + st.de) + ' a ' + st.a;
    const E = evalEstr(steps);
    const TIPOS = { compra: ['Compra', '−', RED], pago: ['Pago a deuda', '↓', 'var(--ac)'], ingreso: ['Ingreso', '+', OK], mover: ['Mover dinero', '⇄', 'var(--mut)'] };
    const smSteps = steps.map((st, i) => {
      const x = E.r.res[i] || { ok: false, err: '', ef: [], nota: '' }, f = {};
      ['que', 'precio', 'extra', 'meses', 'tasa', 'con', 'monto', 'a', 'de', 'origen', 'comision'].forEach((k) => { f[k] = (e) => updStep(st.id, { [k]: e.target.value }); });
      const base = { ...st, n: i + 1, label: TIPOS[st.tipo][0], ico: TIPOS[st.tipo][1], color: TIPOS[st.tipo][2], f,
        up: () => { if (i === 0) return; const a = steps.slice(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; setSteps(a); }, remove: () => setSteps(steps.filter((y) => y.id !== st.id)),
        isCompra: st.tipo === 'compra', isPago: st.tipo === 'pago', isIngreso: st.tipo === 'ingreso', isMover: st.tipo === 'mover',
        hasErr: !x.ok && !vacioStep(st), err: x.err, hasEf: x.ok && x.ef.length > 0, ef: x.ef.map(efRow), hasNota: x.ok && !!x.nota, nota: x.nota };
      if (st.tipo === 'compra') {
        const P = num(st.precio), d = (st.asoc ? 10 : 0) + num(st.extra), PF = PF_OF(st), esTdc = st.con === 'Tarjeta', forma = esTdc ? st.forma : 'Contado';
        return { ...base, asocOn: st.asoc ? 'on' : '', toggleAsoc: () => updStep(st.id, { asoc: !st.asoc }), hasDesc: P > 0 && d > 0, descTxt: 'Precio final ' + fmt0(PF) + ' · ahorras ' + fmt0(P - PF) + ' (' + d + '%)', esTdc,
          formas: ['Contado', 'Meses sin intereses', 'Meses con intereses'].map((name) => ({ name, on: forma === name ? 'on' : '', pick: () => updStep(st.id, { forma: name }) })), aMeses: esTdc && forma !== 'Contado', conInt: esTdc && forma === 'Meses con intereses' };
      }
      if (st.tipo === 'pago') { const debt = st.a === 'Moto' ? s.moto : s.tdc, q = st.a === 'Moto' ? s.reciboMonto : Math.max(0, debt); return { ...base, todoTxt: st.a === 'Moto' ? 'Un recibo (' + fmt(q) + ')' : 'Dejarla en ceros (' + fmt(q) + ')', todo: () => updStep(st.id, { monto: String(Math.round(q * 100) / 100) }) }; }
      if (st.tipo === 'ingreso') return { ...base, cadaMes: st.veces === 'Cada mes', veces: ['Una vez', 'Cada mes'].map((name) => ({ name, on: st.veces === name ? 'on' : '', pick: () => updStep(st.id, { veces: name }) })) };
      return { ...base, esPedir: st.de === 'Tarjeta' };
    });
    const rowD = (k, a, b, debt, strong) => { const d = b - a, same = Math.abs(d) < 0.5, good = debt ? d < 0 : d > 0; return { k, a: fmt0(a), b: fmt0(b), delta: same ? '= se queda igual' : (good ? '▲ ' : '▼ ') + (d > 0 ? '+' : '−') + fmt0(Math.abs(d)), c: same ? 'var(--mut)' : (good ? OK : RED), op: same && !strong ? 0.5 : 1, w: strong ? 700 : 500, bg: strong ? 'var(--sf2)' : 'transparent' }; };
    const fs = E.r.st;
    const smRows = CK.map((k) => rowD(k + (k === 'Dinero guardado' ? ' (aparte)' : ''), s.cuentas[k] || 0, fs.cuentas[k] || 0, false))
      .concat([rowD('Tarjeta · saldo que debes', pagoMes, fs.tdc - fs.tdcMsi, true), rowD('Tarjeta · compras a meses nuevas', MSI0, fs.tdcMsi, true), rowD('Moto · debes', s.moto, fs.moto, true), rowD('Total que tienes', hay, E.tienes, false, true), rowD('Total que debes', s.tdc + s.moto, E.debes, true, true)]);
    const snapRows = (A, P) => {
      const line = (k, a, b, debt, always) => { const d = b - a, same = Math.abs(d) < 0.5, good = debt ? d < 0 : d > 0; return (always || !same) ? { k, v: fmt0(b) + (same || !P ? '' : '  (' + (d > 0 ? '+' : '−') + fmt0(Math.abs(d)) + ')'), c: same || !P ? 'inherit' : (good ? OK : RED), op: same && P ? 0.55 : 1 } : null; };
      const pa = P || A;
      return [line('Cuánto hay', hayOf(pa.cu), hayOf(A.cu), false, true)].concat(CK.map((k) => line(k, pa.cu[k] || 0, A.cu[k] || 0, false, false)).filter((x) => x && P))
        .concat([line('Tarjeta · saldo que debes', pa.tdc - pa.msi, A.tdc - A.msi, true, true), line('Tarjeta · compras a meses nuevas', pa.msi, A.msi, true, true), line('Crédito libre', LIMITE - pa.tdc, LIMITE - A.tdc, false, true), line('Moto · debes', pa.moto, A.moto, true, true)]);
    };
    const S0 = { cu: s.cuentas, tdc: s.tdc, msi: MSI0, moto: s.moto };
    let prevS = S0; const smPasos = [{ t: 'Antes de empezar (hoy)', color: 'var(--mut)', rows: snapRows(S0, null), hasNota: false, nota: '' }];
    steps.forEach((st, i) => { const x = E.r.res[i]; if (!x) return; if (!x.ok) { smPasos.push({ t: 'Paso ' + (i + 1) + ': ' + descStep(st), color: RED, rows: [], hasNota: true, nota: vacioStep(st) ? 'Falta llenar este paso.' : 'No se puede: ' + x.err + ' Se brinca y los siguientes siguen con lo de antes.' }); return; } smPasos.push({ t: 'Después del paso ' + (i + 1) + ': ' + descStep(st), color: TIPOS[st.tipo][2], rows: snapRows(x.after, prevS), hasNota: !!x.nota, nota: x.nota }); prevS = x.after; });
    const signo = (v) => (v >= 0 ? '+' : '−') + fmt0(Math.abs(v));
    const smKpis = [
      { k: 'Te queda (cuánto hay)', v: fmt0(E.tienes), c: E.tienes < hay - 0.5 ? RED : E.tienes > hay + 0.5 ? OK : 'inherit', sub: 'hoy tienes ' + fmt0(hay) },
      { k: 'Debes en total', v: fmt0(E.debes), c: E.debes < s.tdc + s.moto - 0.5 ? OK : E.debes > s.tdc + s.moto + 0.5 ? RED : 'inherit', sub: 'hoy ' + fmt0(s.tdc + s.moto) + (E.intereses > 0.5 ? ' · te cuesta ' + fmt0(E.intereses) + ' extra' : '') },
      { k: 'Crédito libre', v: fmt0(E.libre), c: E.libre < LIMITE - s.tdc - 0.5 ? RED : E.libre > LIMITE - s.tdc + 0.5 ? OK : 'inherit', sub: 'de ' + fmt0(LIMITE) },
      { k: 'Cada mes, por este plan', v: Math.abs(E.extraMes) < 0.5 ? '$0' : signo(E.extraMes), c: E.extraMes < -0.5 ? RED : E.extraMes > 0.5 ? OK : 'inherit', sub: E.nMeses ? 'durante ' + E.nMeses + (E.nMeses === 1 ? ' mes' : ' meses') : 'no deja pagos ni ingresos' }
    ];
    const mesName = (i) => { const d = new Date(TODAY.getFullYear(), TODAY.getMonth() + i + 1, 1); return MESL[d.getMonth()].replace(/^./, (x) => x.toUpperCase()) + (d.getMonth() === 0 || i === 0 ? ' ' + d.getFullYear() : ''); };
    const mesesOf = (Ex, max) => { const out = []; Ex.meses.forEach((ev, i) => { if (!ev.length || out.length >= max) return; const net = ev.reduce((a, e) => a + e.n, 0); out.push({ mes: mesName(i), neto: signo(net), c: net < 0 ? RED : OK, ev: ev.slice(0, 3).concat(ev.length > 3 ? [{ s: '', c: 'inherit', t: 'y ' + (ev.length - 3) + ' más' }] : []) }); }); const rest = Ex.nMeses - out.length; if (rest > 0) out.push({ mes: 'Y ' + rest + (rest === 1 ? ' mes más' : ' meses más') + ' igual', neto: '', c: 'inherit', ev: [] }); return out; };
    const smMeses = mesesOf(E, 5);
    const smWarn = E.errs ? (E.errs === 1 ? 'Hay 1 paso en rojo que no se puede hacer.' : 'Hay ' + E.errs + ' pasos en rojo que no se pueden hacer.') + ' Ajústalo para poder aplicar.' : (E.vacios ? 'Completa o quita los pasos vacíos.' : '');
    const estrById = (id) => s.estrategias.find((e) => e.id === id);
    const mOf = (Ex) => ({ tienes: Ex.tienes, debes: Ex.debes, libre: Ex.libre, extraMes: Ex.extraMes, intereses: Ex.intereses, nMeses: Ex.nMeses });
    const guardarEstr = () => {
      if (!steps.length) { toastErr('Agrega al menos un paso.'); return; }
      const nombre = (sm.nombre || '').trim() || autoName(steps), cur = sm.editId ? estrById(sm.editId) : null;
      const rec = { id: cur && cur.estado === 'guardada' ? cur.id : Date.now(), nombre, steps: steps.map((x) => ({ ...x })), estado: 'guardada', creada: cur && cur.estado === 'guardada' ? cur.creada : TISO, m: mOf(E) };
      const estrategias = cur && cur.estado === 'guardada' ? s.estrategias.map((e) => e.id === rec.id ? rec : e) : [...s.estrategias, rec];
      act({ estrategias, sm: { steps: [], nombre: '', editId: null }, tab: 'estr' }, 'Estrategia guardada: ' + nombre);
    };
    const aplicarSteps = (stArr, nombre0, existing) => {
      if (!stArr.length) { toastErr('Agrega al menos un paso.'); return; }
      const Ex = evalEstr(stArr);
      if (Ex.errs || Ex.vacios) { toastErr('No se puede aplicar: ' + (Ex.errs ? 'hay pasos que no se pueden hacer con lo que tienes hoy.' : 'hay pasos vacíos.')); return; }
      const id = existing ? existing.id : Date.now(), nombre = (nombre0 || '').trim() || autoName(stArr);
      let nid = s.nextEv; const items = [...s.items], movs = [];
      const corte = TODAY.getDate() < 20 ? new Date(TODAY.getFullYear(), TODAY.getMonth(), 20) : new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 20);
      const nextMonth = new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 1);
      Ex.r.res.forEach((x, j) => {
        const st = stArr[j], m = num(st.monto);
        if (st.tipo === 'compra') {
          const aM = !!x.extra.n; movs.push(mkMov({ tipo: 'gasto', monto: -x.extra.PF, concepto: 'Compra: ' + (st.que || 'compra') + (aM ? ' a ' + x.extra.n + ' meses' : ''), de: st.con, frente: 'Dinero', estrId: id }, x));
          if (aM) items.push({ id: nid++, title: (st.que || 'Compra') + ' · mensualidad', frente: 'Dinero', ap: 'Cuentas', kind: 'repite', cada: 'mes', diasMes: '20', start: ISO(corte), durMode: 'tiempo', durN: String(x.extra.n), durU: 'meses', dinero: 'gasto', monto: Math.round(x.extra.mens * 100) / 100, paga: 'Tarjeta', medio: 'Física', msi: true, cuenta: true, estrId: id, nota: 'Compra a ' + x.extra.n + ' meses: ' + fmt0(x.extra.PF) + '. Cada mes se suma a tu pago de la tarjeta.' });
        }
        if (st.tipo === 'pago') movs.push(mkMov({ tipo: 'pago', monto: -m, concepto: 'Pago a ' + (st.a === 'Tarjeta' ? 'la tarjeta' : 'la moto'), de: st.con, a: st.a, estrId: id }, x));
        if (st.tipo === 'mover') movs.push(mkMov({ tipo: 'mover', monto: m, concepto: st.de === 'Tarjeta' ? 'Pedí a la tarjeta' : 'Moví dinero', de: st.de, a: st.a, comision: st.de === 'Tarjeta' ? num(st.comision) : 0, tasa: st.de === 'Tarjeta' ? num(st.tasa) : 0, estrId: id }, x));
        if (st.tipo === 'ingreso') { if (st.veces === 'Cada mes') items.push({ id: nid++, title: 'Ingreso: ' + (st.origen || 'mensual'), frente: 'Ingresos', kind: 'repite', cada: 'mes', diasMes: '1', start: ISO(nextMonth), durMode: 'tiempo', durN: String(x.extra.n), durU: 'meses', dinero: 'ingreso', monto: m, a: st.a, cuenta: true, estrId: id }); else movs.push(mkMov({ tipo: 'ingreso', monto: m, concepto: st.origen || 'Ingreso', origen: st.origen || 'Otro', a: st.a, estrId: id }, x)); }
      });
      const cambios = diffSt({ cu: s.cuentas, tdc: s.tdc, msi: MSI0, moto: s.moto }, { cu: Ex.r.st.cuentas, tdc: Ex.r.st.tdc, msi: Ex.r.st.tdcMsi, moto: Ex.r.st.moto });
      const rec = { id, nombre, steps: stArr.map((x) => ({ ...x })), estado: 'aplicada', creada: existing ? existing.creada : TISO, aplicada: TISO, m: mOf(Ex), cambios, nMovs: movs.length, nItems: items.length - s.items.length, antes: { cuentas: s.cuentas, tdc: s.tdc, moto: s.moto, tdcMsi: MSI0 } };
      const estrategias = existing ? s.estrategias.map((e) => e.id === id ? rec : e) : [...s.estrategias, rec];
      act({ cuentas: Ex.r.st.cuentas, tdc: Ex.r.st.tdc, moto: Ex.r.st.moto, tdcMsi: Ex.r.st.tdcMsi, items, nextEv: nid, gastos: [...movs.reverse(), ...s.gastos], estrategias, estrActiva: id, tab: 'estr', sheet: null, sm: { steps: [], nombre: '', editId: null } },
        'Estrategia aplicada: ' + nombre, { title: '¡Estrategia aplicada!', line: nombre + (rec.nItems ? ' · ' + rec.nItems + (rec.nItems === 1 ? ' cosa nueva' : ' cosas nuevas') + ' en tu calendario' : ''), color: 'var(--ac)' });
    };
    const aplicar = () => { const cur = sm.editId ? estrById(sm.editId) : null; aplicarSteps(steps, sm.nombre, cur && cur.estado === 'guardada' ? cur : null); };
    const ajustarEstr = (e) => () => set({ tab: 'sim', sheet: null, sm: { steps: e.steps.map((x) => ({ ...x, id: Date.now() + Math.random() })), nombre: e.estado === 'guardada' ? e.nombre : e.nombre + ' (ajustada)', editId: e.estado === 'guardada' ? e.id : null } });
    const canRevert = (e) => e.estado === 'aplicada' && s.estrActiva === e.id && s.gastos.slice(0, e.nMovs || 0).every((g) => g.estrId === e.id) && (s.gastos.length === (e.nMovs || 0) || s.gastos[e.nMovs || 0].estrId !== e.id);
    const revertir = (e) => () => act({ cuentas: e.antes.cuentas, tdc: e.antes.tdc, moto: e.antes.moto, tdcMsi: e.antes.tdcMsi ?? MSI0, gastos: s.gastos.filter((g) => g.estrId !== e.id), items: s.items.map((x) => x.estrId === e.id ? { ...x, activo: false } : x), estrategias: s.estrategias.map((y) => y.id === e.id ? { ...y, estado: 'deshecha' } : y), estrActiva: null, sheet: null }, 'Regresaste a como estabas antes de: ' + e.nombre);
    const toSim = (o) => () => set({ tab: 'sim', sheet: null, sm: { steps: [newStep('compra', o)], nombre: '', editId: null } });
    const nuevaEstr = () => set({ tab: 'sim', sheet: null, sm: { steps: [], nombre: '', editId: null } });
    const smEjemplo = () => setSm({ nombre: 'Ejemplo: dejar la tarjeta en ceros y la camilla a 12 meses', steps: [newStep('pago', { monto: String(Math.round(s.tdc * 100) / 100), a: 'Tarjeta', con: 'Dinero reunido' }), newStep('compra', { que: 'Camilla (precio de ejemplo)', precio: '9000', con: 'Tarjeta', forma: 'Meses sin intereses', meses: '12' })] });
    const ESTADO = { guardada: 'Guardada', aplicada: 'Aplicada', deshecha: 'Deshecha (regresaste)', descartada: 'Descartada' };
    const activaE = s.estrategias.find((e) => e.id === s.estrActiva && e.estado === 'aplicada');
    const guardadasE = s.estrategias.filter((e) => e.estado === 'guardada').map((e) => ({ e, ev: evalEstr(e.steps) })).sort((a, b) => b.ev.tienes - a.ev.tienes);
    const guardadas = guardadasE.map(({ e, ev }) => ({ nombre: e.nombre, sub: (ev.errs ? 'hoy ya no se puede completa · ' : '') + e.steps.length + (e.steps.length === 1 ? ' paso' : ' pasos') + (ev.intereses > 0.5 ? ' · intereses ' + fmt0(ev.intereses) : ''), tienes: fmt0(ev.tienes), debes: fmt0(ev.debes), extra: Math.abs(ev.extraMes) < 0.5 ? '$0' : signo(ev.extraMes), open: openRep('estr', e.id) }));
    const histEstr = s.estrategias.filter((e) => e.estado !== 'guardada' && !(activaE && e.id === activaE.id)).slice().reverse().map((e) => ({ nombre: e.nombre, sub: ESTADO[e.estado] + ' · ' + fD(P0(e.aplicada || e.creada)), open: openRep('estr', e.id) }));
    const activa = activaE ? { nombre: activaE.nombre, sub: 'Aplicada ' + whenTxt(P0(activaE.aplicada)) + ' · te dejó ' + fmt0(activaE.m.tienes) + ' y debes ' + fmt0(activaE.m.debes), open: openRep('estr', activaE.id) } : { nombre: '', sub: '', open: () => {} };
    const estrTag = activaE ? 'en curso' : guardadas.length ? guardadas.length + (guardadas.length === 1 ? ' guardada' : ' guardadas') : 'sin estrategia';
    const estrNombre = activaE ? activaE.nombre : guardadas.length ? 'Tienes ' + guardadas.length + (guardadas.length === 1 ? ' estrategia guardada' : ' estrategias guardadas') + ' para comparar' : 'Todavía no tienes una estrategia';
    const estrSub = activaE ? 'Aplicada ' + whenTxt(P0(activaE.aplicada)) + ' · toca para ver qué cambió, compararla o ajustarla' : 'Arma una en el simulador: qué pagar primero, qué comprar y cómo. Guárdala, compárala con otras y aplica la mejor.';

    // ---- programar ----
    const pf = s.pf, pv = (k) => (e) => set({ pf: { ...pf, [k]: e.target.value } }), pset = (o) => set({ pf: { ...pf, ...o } });
    const pfItem = { ...pf, dias: pf.dias, monto: num(pf.monto) };
    const pfEnd = endOf(pfItem);
    const pfOcc = pf.kind === 'periodo' ? [] : occ(pfItem, P0(pf.start), pfEnd || addD(P0(pf.start), 365));
    const pfKinds = [['uno', 'Un día'], ['repite', 'Se repite'], ['periodo', 'Dura varios días']].map(([k, name]) => ({ name, on: pf.kind === k ? 'on' : '', pick: () => pset(k === 'periodo' && pf.kind !== 'periodo' ? { kind: k, durMode: 'tiempo', durN: '7', durU: 'días' } : k === 'repite' && pf.kind !== 'repite' ? { kind: k, durMode: 'tiempo', durN: '4', durU: 'meses' } : { kind: k }) }));
    const pfFrentes = FRENTES.map((name) => ({ name, on: pf.frente === name ? 'on' : '', pick: () => pset({ frente: name }) }));
    const pfDesde = [['hoy', 'Hoy'], ['manana', 'Mañana'], ['otra', 'Otra fecha']].map(([k, name]) => ({ name, on: pf.startMode === k ? 'on' : '', pick: () => { const st = k === 'hoy' ? TODAY : k === 'manana' ? addD(TODAY, 1) : P0(pf.start); pset({ startMode: k, start: ISO(st), dias: pf.dias && pf.dias.length ? pf.dias : [st.getDay()], diasMes: pf.diasMes || String(st.getDate()) }); } }));
    const pfCadas = [['dia', 'Cada día'], ['semana', 'Cada semana'], ['quincena', 'Cada quincena'], ['mes', 'Cada mes'], ['anio', 'Cada año']].map(([k, name]) => ({ name, on: pf.cada === k ? 'on' : '', pick: () => pset({ cada: k }) }));
    const pfDias = [1, 2, 3, 4, 5, 6, 0].map((x) => { const on = (pf.dias || []).includes(x); return { name: ['D', 'L', 'M', 'M', 'J', 'V', 'S'][x], aria: DN[x], on: on ? 'on' : '', pick: () => pset({ dias: on ? pf.dias.filter((y) => y !== x) : [...(pf.dias || []), x] }) }; });
    const pfDurs = (pf.kind === 'repite' ? [['tiempo', 'Un tiempo'], ['hasta', 'Hasta una fecha'], ['sinfin', 'Sin fin']] : [['tiempo', 'Un tiempo'], ['hasta', 'Hasta una fecha']]).map(([k, name]) => ({ name, on: pf.durMode === k ? 'on' : '', pick: () => pset({ durMode: k, end: pf.end || ISO(addD(P0(pf.start), 30)) }) }));
    const pfDineros = [['ninguno', 'No'], ['ingreso', 'Me pagan'], ['gasto', 'Pago yo']].map(([k, name]) => ({ name, on: pf.dinero === k ? 'on' : '', pick: () => pset({ dinero: k }) }));
    const pfMoney = moneyTxt(pfItem);
    const pfGuardar = () => {
      if (!pf.title.trim()) { set({ toast: { id: Date.now(), msg: 'Escribe qué es antes de guardar', prev: {} } }); return; }
      const it = { ...pf, title: pf.title.trim(), monto: num(pf.monto), id: pf.id ?? s.nextEv };
      const items = pf.id != null ? s.items.map((x) => x.id === pf.id ? { ...x, ...it } : x) : [...s.items, it];
      const st = P0(it.start);
      act({ items, nextEv: pf.id != null ? s.nextEv : s.nextEv + 1, sheet: null, sel: ISO(nextOcc(it) || st), calY: st.getFullYear(), calM: st.getMonth() }, (pf.id != null ? 'Cambios guardados: ' : 'En el calendario: ') + it.title, null, it.id);
    };

    const pfSimular = () => { const st = P0(pf.start); set({ borrador: { ...pf, title: pf.title.trim() || 'Simulación' }, sheet: null, tab: 'cal', view: 'Mes', calY: st.getFullYear(), calM: st.getMonth(), sel: ISO(st) }); };
    const borGuardar = () => { if (!s.borrador) return; const b = s.borrador, it = { ...b, title: (b.title || 'Simulación').trim(), monto: num(b.monto), id: b.id ?? s.nextEv }; const items = b.id != null ? s.items.map((x) => x.id === b.id ? { ...x, ...it } : x) : [...s.items, it]; act({ items, nextEv: b.id != null ? s.nextEv : s.nextEv + 1, borrador: null }, 'En el calendario: ' + it.title, null, it.id); };
    const apGo = (it) => () => { if (it.frente === 'María') set(nav('maria')); else if (it.ap === 'Cuentas' || (it.frente === 'Dinero' && it.paga === 'Tarjeta')) set({ tab: 'cuentas', sheet: null }); else if (['Paty', 'Moto', 'Ingresos'].includes(it.frente)) set({ tab: 'sub', sheet: null, sub: { kind: 'ap', name: it.frente } }); else if (['Casa', 'EXACER', 'Personal'].includes(it.frente)) set({ tab: 'sub', sheet: null, sub: { kind: 'fr', name: it.frente } }); else set(nav('dinero')); };
    const regDe = (it) => () => { if (it.pagoDeuda) openMf('pago', { deuda: it.pagoDeuda, monto: String(it.pagoDeuda === 'Moto' ? s.reciboMonto : Math.round(s.tdc * 100) / 100), de: it.pagoDeuda === 'Moto' ? 'Débito' : 'Dinero reunido' })(); else if (it.dinero === 'ingreso') openMf('ingreso', { monto: String(num(it.monto)), a: it.a || 'Débito', origen: it.frente === 'Ingresos' ? 'Clases' : 'Otro', concepto: it.title })(); else openMf('gasto', { monto: String(num(it.monto)), concepto: it.title, de: it.paga || 'Débito', medio: it.medio || 'Digital', frente: ['María', 'Paty', 'Moto', 'Casa', 'Personal'].includes(it.frente) ? it.frente : 'Personal' })(); };

    // ---- ficha (detalle) ----
    const NIVEL = { rojo: RED, naranja: WARN, gris: '#98A2B3', verde: OK };
    const TRAM = (C.tramites || []).map((t) => ({ color: NIVEL[t.nivel] || '#98A2B3', name: t.name, next: t.next }));
    let det = { kicker: '', title: '', tags: [], hasRule: false, rule: '', hasMoney: false, money: '', hasNext: false, next: '', ejemplo: false, actions: [], canDelete: false, resQ: '¿Cómo te fue?', canExtras: false, hasExtras: false, extras: [] };
    let detIt = null, detD = null;
    if (s.det && s.det.tram != null) {
      const tr = TRAM[s.det.tram] || TRAM[0] || { name: 'Papeleo', next: '' };
      det = { ...det, kicker: 'María · papeleo', title: tr.name, tags: ['Siguiente paso'], hasRule: true, rule: tr.next, resQ: '¿Cómo va?', actions: (/incapacidad/i.test(tr.name) ? [{ name: 'Registrar incapacidad', go: () => openInc() }] : []).concat([{ name: 'Ponerle fecha', go: () => openProg({ title: tr.name + ': ' + tr.next.toLowerCase(), frente: 'María' }) }, { name: 'Ver expediente', go: () => set({ sheet: 'info', info: 'Expediente' }) }]) };
    } else if (s.det) {
      detIt = s.items.find((x) => x.id === s.det.id);
      if (detIt) {
        detD = P0(s.det.iso);
        const nx = occ(detIt, TODAY, addD(TODAY, 400)).slice(0, 4).map(fD).join(', ');
        const isPer = detIt.kind === 'periodo';
        det = { ...det, kicker: (detIt.ap ? detIt.frente + ' · ' + detIt.ap : detIt.frente), title: detIt.title,
          tags: [whenTxt(detD) + (detIt.hora ? ' · ' + detIt.hora : ''), cdOf(detIt)].concat(detIt.nota ? [detIt.nota] : []),
          hasRule: true, rule: ruleTxt(detIt), money: moneyTxt(detIt), hasMoney: !!moneyTxt(detIt), next: nx, hasNext: !isPer && detIt.kind !== 'uno' && !!nx, ejemplo: !!detIt.ejemplo, canExtras: !detIt.cita, hasExtras: (detIt.extras || []).length > 0, extras: (detIt.extras || []).map((x, i) => ({ t: x.nota || 'Fecha especial', sub: DN[P0(x.fecha).getDay()] + ' ' + fD(P0(x.fecha)) + ' · ' + (dd(TODAY, P0(x.fecha)) >= 0 ? 'faltan ' + dd(TODAY, P0(x.fecha)) + ' días' : 'ya pasó'), quitar: () => act({ items: s.items.map((y) => y.id === detIt.id ? { ...y, extras: (y.extras || []).filter((_, j) => j !== i) } : y) }, 'Fecha especial quitada', null, detIt.id) })), canDelete: !detIt.urg && detIt.activo !== false,
          resQ: isPer ? '¿Cómo va?' : '¿Cómo te fue?',
          actions: detIt.cita ? [{ name: 'Editar', go: () => editCita(detIt) }, { name: 'Ver todas', go: () => set({ sheet: null, tab: 'citas' }) }] : [
            { name: 'Editar', go: () => set({ sheet: 'prog', pf: { ...PF0(), ...detIt, startMode: 'otra', monto: detIt.monto ? String(detIt.monto) : '', dias: detIt.dias || [P0(detIt.start).getDay()] } }) },
            { name: 'Ver en el tiempo', go: () => set({ sheet: null, tab: 'cal', view: 'Línea', calY: detD.getFullYear(), calM: detD.getMonth() }) }
            , { name: 'Ir a su apartado', go: apGo(detIt) }
          ].concat(/incapacidad/i.test(detIt.title) ? [{ name: 'Registrar incapacidad', go: () => openInc() }] : []).concat(moneyTxt(detIt) || detIt.pagoDeuda ? [{ name: detIt.dinero === 'ingreso' ? 'Registrar que llegó' : 'Registrar el pago', go: regDe(detIt) }] : [])
        };
      }
    }
    const dc = detIt && detIt.cita ? detIt.cita : null;
    det.hasCita = !!dc; det.noCita = !dc;
    det.citaRows = dc ? [['Qué es', dc.tipo], ['Unidad médica', dc.unidad], ['Departamento', dc.depto], ['Consultorio', dc.consultorio], ['Médico', dc.medico], ['Turno', dc.turno], ['Folio', dc.folio], ['Estudio', dc.estudio], ['Preparación', dc.prep], ['Trámite', dc.tramite], ['Cómo llegas', dc.traslado], ['Notas', dc.nota]].filter((r) => r[1]).map(([k, v]) => ({ k, v })) : [];
    det.papeles = dc ? (dc.papeles || []).map((x, i) => ({ t: x.t, ok: !!x.ok, aria: 'Ya tengo: ' + x.t, toggle: () => set({ items: s.items.map((y) => y.id === detIt.id ? { ...y, cita: { ...y.cita, papeles: y.cita.papeles.map((z, j) => j === i ? { ...z, ok: !z.ok } : z) } } : y) }) })) : [];
    det.hasPapeles = det.papeles.length > 0; det.papelesTxt = det.papeles.filter((x) => x.ok).length + ' de ' + det.papeles.length + ' listos';
    det.fotos = detIt && detIt.fotos ? detIt.fotos.map((src) => ({ src, ver: () => set({ fotoVer: src }) })) : []; det.hasFotos = det.fotos.length > 0;
    // Notas de la ficha: se guardan con fecha; lo escrito y no guardado queda como borrador (no se pierde al cerrar).
    const dKey = s.det ? (s.det.tram != null ? 't' + s.det.tram : detIt ? 'i' + detIt.id : null) : null;
    const notasDe = () => (s.det && s.det.tram != null ? ((s.tramEst || {})[s.det.tram] || {}).notas : detIt && detIt.notas) || [];
    const borr = (dKey && (s.notaBorr || {})[dKey]) || '';
    det.notaVal = borr; det.hasBorr = !!borr.trim();
    det.setNota = (e) => { if (!dKey) return; const v = e.target.value, nb = { ...(s.notaBorr || {}) }; if (v) nb[dKey] = v; else delete nb[dKey]; set({ notaBorr: nb }); };
    det.notas = notasDe().slice().reverse().map((n) => ({ f: fD(P0(n.f)), t: n.t, adj: n.adj && n.adj.length ? 'Adjunto: ' + n.adj.join(', ') : '', hasAdj: !!(n.adj && n.adj.length) }));
    det.hasNotas = det.notas.length > 0; det.notasLbl = 'Notas guardadas · ' + det.notas.length;
    det.noMot = s.noMot || ''; det.setNoMot = (e) => set({ noMot: e.target.value });
    const resOpts = ['Hecho', 'No se pudo', 'Regresar otro día'].map((name) => ({ name, on: s.res === name ? 'on' : '', pick: () => set({ res: name }) }));
    const guardarDet = () => {
      const patch = { sheet: null };
      let msg = 'Ficha guardada', cele = null;
      if (detIt && detIt.cita && s.resTxt != null && s.resTxt.trim() !== (detIt.cita.resultado || '')) { patch.items = s.items.map((x) => (x.id === detIt.id ? { ...x, cita: { ...x.cita, resultado: s.resTxt.trim() } } : x)); msg = 'Resultado guardado: ' + detIt.title; }
      if (detIt && detIt.sinFecha && s.res === 'Hecho') { patch.items = (patch.items || s.items).map((x) => (x.id === detIt.id ? { ...x, sinFecha: false, start: TISO } : x)); detD = TODAY; }
      if (detIt && detIt.ambDe != null && s.res === 'Hecho') patch.items = (patch.items || s.items).map((x) => (x.id === detIt.ambDe && x.cita ? { ...x, cita: { ...x.cita, ambEstado: 'lista' } } : x));
      patch.resTxt = null; patch.noMot = '';
      const txtN = [s.res === 'No se pudo' && (s.noMot || '').trim() ? 'No se pudo: ' + s.noMot.trim() : '', borr.trim()].filter(Boolean).join('\n');
      if (dKey && (txtN || s.files.length)) {
        const n = { f: TISO, t: txtN || 'Adjunto', ...(s.files.length ? { adj: s.files.slice() } : {}) };
        if (s.det.tram != null) { const e = (s.tramEst || {})[s.det.tram] || {}; patch.tramEst = { ...(s.tramEst || {}), [s.det.tram]: { ...e, notas: [...(e.notas || []), n] } }; }
        else patch.items = (patch.items || s.items).map((x) => (x.id === detIt.id ? { ...x, notas: [...(x.notas || []), n] } : x));
        const nb = { ...(s.notaBorr || {}) }; delete nb[dKey]; patch.notaBorr = nb; patch.files = [];
        msg = 'Nota guardada: ' + (detIt ? detIt.title : (TRAM[s.det.tram] || {}).name || 'papeleo');
      }
      if (s.det && s.det.tram != null && s.res === 'Hecho') { const te = patch.tramEst || s.tramEst || {}; patch.tramEst = { ...te, [s.det.tram]: { ...(te[s.det.tram] || {}), ok: true } }; msg = 'Listo: ' + ((TRAM[s.det.tram] || {}).name || 'papeleo'); }
      if (detIt && s.res === 'Hecho') { patch.done = { ...s.done, [doneKey(detIt, detD)]: true }; msg = 'Marcado como hecho: ' + detIt.title; const pg = detIt.dinero === 'gasto' && num(detIt.monto) > 0; cele = { title: pg ? '¡Pagado!' : '¡Hecho!', line: detIt.title + (pg ? ' · ' + fmt0(num(detIt.monto)) : ''), color: pg ? '#079455' : 'var(--ac)' }; }
      if (s.res === 'Regresar otro día' && s.resDate) { const base = detIt ? detIt.title : (TRAM[s.det.tram] || {}).name; patch.items = [...(patch.items || s.items), { id: s.nextEv, title: base + ' (regreso)', frente: detIt ? detIt.frente : 'María', kind: 'uno', start: s.resDate, cuenta: true }]; patch.nextEv = s.nextEv + 1; msg = 'Regreso agregado al calendario: ' + fD(P0(s.resDate)); }
      act(patch, msg, cele, detIt ? detIt.id : null);
    };
    const ex = { fecha: '', nota: '', ...(s.ex || {}) };
    const exAgregar = () => { if (!detIt) return; if (!ex.fecha) { toastErr('Elige la fecha.'); return; } const nota = ex.nota.trim() || 'Fecha especial'; act({ items: s.items.map((x) => x.id === detIt.id ? { ...x, extras: [...(x.extras || []), { fecha: ex.fecha, nota }].sort((a, b) => a.fecha < b.fecha ? -1 : 1) } : x), ex: { fecha: '', nota: '' } }, 'Fecha especial agregada: ' + nota + ', ' + fD(P0(ex.fecha)), null, detIt.id); };
    const borrarDet = () => { if (!detIt) return; act({ items: s.items.map((x) => x.id === detIt.id ? { ...x, activo: false } : x), sheet: null }, 'Pausado: ' + detIt.title + '. Lo ves en Calendario › Pausados.'); };

    // ---- anotar ----
    const an = s.an;
    const anTipos = ['Salida o cita', 'Pendiente', 'Trámite', 'Compra', 'Gasto', 'Nota'].map((name) => ({ name, on: an.tipo === name ? 'on' : '', pick: () => name === 'Gasto' ? set({ sheet: 'mf', files: [], mf: { ...MF0, tipo: 'gasto', concepto: an.text } }) : set({ an: { ...an, tipo: name } }) }));
    const anFrentes = ['María', 'Dinero', 'Paty', 'Moto', 'Casa', 'EXACER', 'Personal'].map((name) => ({ name, on: an.frente === name ? 'on' : '', pick: () => set({ an: { ...an, frente: an.frente === name ? null : name } }) }));
    const anTraslados = ['Moto', 'Tren', 'Uber', 'Ambulancia'].map((name) => ({ name, on: an.traslado === name ? 'on' : '', pick: () => set({ an: { ...an, traslado: an.traslado === name ? null : name } }) }));
    const anGuardar = () => { if (!an.text.trim() && !s.files.length) { set({ sheet: null }); return; } act({ bandeja: [{ id: Date.now(), text: an.text.trim() || 'Adjunto: ' + s.files.join(', '), tipo: an.tipo, frente: an.frente, traslado: an.traslado, files: s.files }, ...s.bandeja], an: { text: '', tipo: 'Salida o cita', frente: null, traslado: null }, files: [], sheet: null }, 'Anotado' + (an.frente ? ' en ' + an.frente : '') + '. Lo ves en Inicio.'); };
    const anFecha = () => { set({ sheet: 'prog', an: { text: '', tipo: 'Salida o cita', frente: null, traslado: null }, pf: { ...PF0(), title: an.text.trim(), frente: an.frente || 'María' } }); };
    const bandeja = s.bandeja.map((b) => ({ text: b.text, meta: b.tipo + (b.frente ? ' · ' + b.frente : ' · sin frente') + (b.traslado ? ' · en ' + b.traslado.toLowerCase() : '') + (b.files && b.files.length ? ' · ' + b.files.length + ' adjunto' : ''),
      fecha: () => set({ sheet: 'prog', bandeja: s.bandeja.filter((x) => x.id !== b.id), pf: { ...PF0(), title: b.text, frente: b.frente || 'María' } }),
      listo: () => act({ bandeja: s.bandeja.filter((x) => x.id !== b.id) }, 'Quitado de Anotado') }));

    // ---- apartados de dinero y frentes (pantalla "sub") ----
    const upOf = (pred, k) => { const out = []; ACT.filter(pred).forEach((it) => { const d = it.kind === 'periodo' ? (endOf(it) >= TODAY ? (P0(it.start) > TODAY ? P0(it.start) : TODAY) : null) : nextOcc(it); if (d) out.push(rowOf(it, d)); }); return out.sort((a, b) => a.d - b.d).slice(0, k || 5); };
    const cumple = ACT.find((x) => x.id === IDS.cumple), corte = ACT.find((x) => x.id === IDS.corte), renta = ACT.find((x) => x.id === IDS.renta), cancelaSeg = s.items.find((x) => x.id === IDS.cancelaSeg);
    const ingresosProg = moneyItems.filter((it) => it.dinero === 'ingreso');
    const goSub = (kind, name) => () => set({ tab: 'sub', sheet: null, sub: { kind, name } });
    const restoreIt = (it) => () => act({ items: s.items.map((x) => x.id === it.id ? { ...x, activo: true } : x) }, 'De vuelta en el calendario: ' + it.title, null, it.id);
    const gastadoEn = (fr) => s.gastos.filter((g) => g.tipo === 'gasto' && g.frente === fr).reduce((a, g) => a + Math.abs(g.monto), 0);
    const goIt0 = (id) => { const it = s.items.find((x) => x.id === id); return it ? openDet(it, nextOcc(it) || P0(it.start)) : null; };
    const RW = (k, v, go) => ({ k, v, go: go || (() => {}), chev: go ? '›' : '' });
    const PRESET_CLASES = { title: 'Clases', frente: 'Ingresos', kind: 'repite', cada: 'semana', dias: [4], durMode: 'tiempo', durN: '4', durU: 'meses', dinero: 'ingreso', a: 'Débito' };
    const SUBS = {
      'Paty': { pred: (it) => it.frente === 'Paty', color: COLORS.Paty, q: C.paty.q, big: cumple ? 'Cumpleaños: ' + cdOf(cumple) : 'Manutención', bigSub: C.paty.bigSub,
        rows: [RW('Manutención', C.paty.manut, ACT.find((x) => x.id === IDS.manut) ? openDet(ACT.find((x) => x.id === IDS.manut), null) : null), RW('Días', C.paty.dias), RW('Gastado en Paty (registrado)', fmt0(gastadoEn('Paty')), () => set({ tab: 'movs', sheet: null, movFilt: 'Salidas' }))],
        actions: [{ name: 'Planear el cumpleaños', cls: 'btn', go: toSim({ que: 'Regalo de cumpleaños', forma: 'Contado', con: 'Débito' }) }, { name: '− Gasto para Paty', cls: 'btn2', go: openMf('gasto', { frente: 'Paty' }) }] },
      'Moto': { pred: (it) => it.frente === 'Moto', color: COLORS.Moto, q: 'Lo que debes de la moto', big: fmt(s.moto), bigSub: 'Recibos pagados: ' + s.recibo + ' de ' + C.motoTotal + ' · cada uno ' + fmt(s.reciboMonto) + ' · termina el ' + C.motoFin,
        rows: [RW('Recibos pagados', s.recibo + ' de ' + C.motoTotal, openRep('recibos')), RW('Por quincena', fmt(s.reciboMonto) + ' · editable', openMf('pago', { deuda: 'Moto', de: 'Débito', quinc: true })), RW('Seguro', 'pagado con la tarjeta, a meses', goIt0(IDS.seguro)), RW('Cancelar la renovación', cancelaSeg ? cdOf(cancelaSeg) : 'por programar', goIt0(IDS.cancelaSeg)), RW('Tasa', C.motoTasa)].concat(C.motoPendiente ? [RW('Pendiente', C.motoPendiente)] : []),
        actions: [{ name: 'Pagar recibo ' + (s.recibo + 1), cls: 'btn', go: openMf('pago', { deuda: 'Moto', de: 'Débito' }) }, { name: 'Historial de recibos', cls: 'btn2', go: openRep('recibos') }],
        note: C.motoNota },
      'Ingresos': { pred: (it) => it.frente === 'Ingresos', color: COLORS.Ingresos, q: 'Lo que entra', big: ingresosProg.length ? '+' + fmt0(entra30) + ' en 30 días' : 'Sin ingreso fijo', bigSub: ingresosProg.length ? 'según lo que programaste' : 'Programa tus clases o registra lo que te llegue',
        rows: ingresosProg.map((it) => RW(it.title, ruleTxt(it).split(' · ')[0] + ' · ' + fmt0(num(it.monto)) + ' c/u → ' + (it.a || 'Débito'), openDet(it, nextOcc(it)))).concat([RW('Registrado', '+' + fmt0(s.gastos.filter((g) => g.tipo === 'ingreso').reduce((a, g) => a + g.monto, 0)), () => set({ tab: 'movs', sheet: null, movFilt: 'Entradas' }))]),
        actions: [{ name: '+ Registrar ingreso', cls: 'btn', go: openMf('ingreso') }, { name: 'Programar un ingreso', cls: 'btn2', go: () => openProg({ title: '', frente: 'Ingresos', kind: 'repite', cada: 'mes', dinero: 'ingreso', a: 'Débito', durMode: 'sinfin' }) }, { name: 'Programar clases', cls: 'btn2', go: () => openProg(PRESET_CLASES) }],
        note: 'Lo que programes aquí aparece en el calendario, en "Próximos 30 días" y en lo que pasa cada mes.' },
      'Casa': { pred: (it) => it.frente === 'Casa', color: COLORS.Casa, q: 'Lo que toca en la casa', big: renta ? 'Renta: ' + cdOf(renta) : 'Renta', bigSub: C.casa.bigSub,
        rows: (C.casa.rows || []).map(([k, v]) => RW(k, v)),
        actions: [{ name: 'Programar algo de la casa', cls: 'btn', go: () => openProg({ frente: 'Casa' }) }] },
      'EXACER': { pred: (it) => it.frente === 'EXACER', color: COLORS.EXACER, q: 'Cómo va', big: 'Por armar', bigSub: 'Lo armamos cuando revisemos tu repositorio de EXACER',
        rows: [], actions: [{ name: 'Programar algo de EXACER', cls: 'btn2', go: () => openProg({ frente: 'EXACER' }) }], note: 'Aquí irá el simulador de alumnos (inscripción, pronto pago, bajas).' },
      'Personal': { pred: (it) => it.frente === 'Personal', color: COLORS.Personal, q: 'Lo tuyo', big: C.personal.big, bigSub: 'Hábitos y cosas personales',
        rows: [], actions: [{ name: 'Programar algo personal', cls: 'btn2', go: () => openProg({ frente: 'Personal' }) }] }
    };
    const sbRaw = s.sub ? SUBS[s.sub.name] : null;
    const SBGL = { 'Moto': gl.moto, 'Ingresos': gl.hay }, SBBAR = { 'Moto': (s.recibo / (C.motoTotal || 1) * 100) + '%' };
    const sb = sbRaw ? (() => {
      const up = upOf(sbRaw.pred), arch = s.items.filter((it) => it.activo === false && sbRaw.pred(it)).map((it) => ({ title: it.title, sub: ruleTxt(it).split(' · ')[0] + ' · pausado', color: colorOf(it), restore: restoreIt(it) }));
      return { ...sbRaw, up, arch, hasArch: arch.length > 0, gl: SBGL[s.sub.name] || '', hasBar: !!SBBAR[s.sub.name], bar: SBBAR[s.sub.name] || '0%', title: s.sub.name, kicker: s.sub.kind === 'ap' ? 'Dinero' : 'Frente', back: s.sub.kind === 'ap' ? 'Dinero' : 'Frentes', goBack: () => set(nav(s.sub.kind === 'ap' ? 'dinero' : 'frentes')), hasRows: sbRaw.rows.length > 0, hasUp: up.length > 0, noUp: up.length === 0, hasNote: !!sbRaw.note, note: sbRaw.note || '' };
    })() : { rows: [], actions: [], up: [], arch: [] };
    const apartados = [
      { name: 'Cuentas', gl: gl.tdc || gl.hay, color: COLORS.Dinero, status: 'débito ' + fmt0(s.cuentas['Débito']) + ' · crédito: ' + debeTxt(s.tdc).replace(/\.\d\d$/, ''), open: goCuentas },
      { name: 'Moto', gl: gl.moto, color: COLORS.Moto, status: 'recibo ' + (s.recibo + 1) + ' de ' + C.motoTotal + ' · ' + fmt0(s.moto), open: goSub('ap', 'Moto') },
      { name: 'Paty', gl: '', color: COLORS.Paty, status: cumple ? 'cumpleaños: ' + cdOf(cumple) : 'manutención', open: goSub('ap', 'Paty') },
      { name: 'Ingresos', gl: gl.hay, color: COLORS.Ingresos, status: ingresosProg.length ? ingresosProg.length + ' programado' + (ingresosProg.length > 1 ? 's' : '') : 'sin ingreso fijo', open: goSub('ap', 'Ingresos') }
    ];

    // ---- María ----
    const mariaUp = upOf((it) => it.frente === 'María' && !it.urg, 1)[0];
    const mariaNext = mariaUp ? 'Lo siguiente: ' + mariaUp.title.replace(/ \(ejemplo\)/, '') + ', ' + mariaUp.right : 'Sin citas programadas';
    const INFO = C.info || {};
    const mariaSecs = [].concat(Object.keys(INFO).map((k) => ({ name: k, go: () => set({ sheet: 'info', info: k }) })));
    const progAmbulancia = () => openProg({ title: 'Espera de ambulancia', frente: 'María', kind: 'periodo', durMode: 'tiempo', durN: '7', durU: 'días', cuenta: true, startMode: 'hoy' });

    // ---- incapacidades de María ----
    const INCS = (s.incap || []).filter((x) => x.activo !== false).map((x) => ({ ...x, dIni: P0(x.desde), dFin: addD(P0(x.desde), Math.max(1, num(x.dias)) - 1) })).sort((a, b) => a.dIni - b.dIni);
    const cubreHoy = INCS.find((x) => x.dIni <= TODAY && x.dFin >= TODAY);
    // Cobertura continua desde hoy: une incapacidades seguidas (o encimadas)
    let cubreHasta = null;
    if (cubreHoy) { cubreHasta = cubreHoy.dFin; let sigue = true; while (sigue) { sigue = false; INCS.forEach((x) => { if (x.dIni <= addD(cubreHasta, 1) && x.dFin > cubreHasta) { cubreHasta = x.dFin; sigue = true; } }); } }
    const ultimaInc = INCS.length ? INCS.reduce((a, b) => (b.dFin > a.dFin ? b : a)) : null;
    const incEstado = cubreHasta ? { color: dd(TODAY, cubreHasta) <= 3 ? WARN : OK, titulo: 'Cubierta hasta el ' + DN[cubreHasta.getDay()] + ' ' + fD(cubreHasta), sub: dd(TODAY, cubreHasta) === 0 ? 'hoy es el último día cubierto: pide la siguiente' : 'faltan ' + dd(TODAY, cubreHasta) + (dd(TODAY, cubreHasta) === 1 ? ' día' : ' días') + ' · el ' + fD(addD(cubreHasta, 1)) + ' ya necesita la siguiente' }
      : ultimaInc && ultimaInc.dIni > TODAY ? { color: WARN, titulo: 'Hoy no está cubierta', sub: 'la siguiente empieza el ' + fD(ultimaInc.dIni) }
      : ultimaInc ? { color: RED, titulo: 'Sin incapacidad vigente', sub: 'la última terminó el ' + fD(ultimaInc.dFin) + ' (hace ' + dd(ultimaInc.dFin, TODAY) + ' días)' }
      : { color: 'var(--mut)', titulo: 'Sin incapacidades registradas', sub: 'registra la que tienes para saber hasta cuándo está cubierta' };
    const INC0 = () => ({ modo: 'tengo', expedida: TISO, desde: ultimaInc ? ISO(addD(ultimaInc.dFin, 1)) : TISO, dias: '', folio: '', nota: '' });
    const inc = { ...INC0(), ...(s.inc || {}) }, incSet = {};
    ['expedida', 'desde', 'dias', 'folio', 'nota'].forEach((k) => { incSet[k] = (e) => set({ inc: { ...inc, [k]: e.target.value } }); });
    const incN = Math.round(num(inc.dias)), incIni = P0(inc.desde), incFin = incN > 0 ? addD(incIni, incN - 1) : null;
    const prevFin = INCS.filter((x) => x.dIni < incIni).reduce((a, x) => (!a || x.dFin > a ? x.dFin : a), null);
    const incHueco = prevFin && dd(prevFin, incIni) > 1 ? dd(prevFin, incIni) - 1 : 0;
    const incResumen = incFin ? 'Cubre del ' + DN[incIni.getDay()] + ' ' + fD(incIni) + ' al ' + DN[incFin.getDay()] + ' ' + fD(incFin) + ' (' + incN + (incN === 1 ? ' día' : ' días') + '). El ' + fD(addD(incFin, 1)) + ' ya necesita la siguiente.' : 'Escribe cuántos días cubre.';
    const incAviso = incHueco ? 'Ojo: entre la anterior (terminó el ' + fD(prevFin) + ') y esta quedan ' + incHueco + (incHueco === 1 ? ' día' : ' días') + ' sin cubrir.' : (inc.expedida && P0(inc.expedida) > incIni ? 'Se expidió después de la fecha en que empieza a cubrir; revisa que esté bien.' : '');
    const openInc = () => set({ sheet: 'incap', inc: INC0() });
    const incModos = [['Ya me la dieron', 'tengo'], ['Voy a pedirla', 'pedir']].map(([name, v]) => ({ name, on: inc.modo === v ? 'on' : '', pick: () => set({ inc: { ...inc, modo: v } }) }));
    const incPedir = () => openCita({ tipo: 'Solicitud', pide: 'Incapacidad', pideQue: 'incapacidad de María', papelesTxt: 'Tarjetón\nCredencial', tieneFecha: false });
    const guardarInc = () => {
      if (incN <= 0) { toastErr('Escribe cuántos días cubre.'); return; }
      if (!inc.desde) { toastErr('Elige desde cuándo cubre.'); return; }
      const id = Date.now(); let nid = s.nextEv;
      const nuevos = [
        { id: nid++, title: 'Incapacidad de María (' + incN + (incN === 1 ? ' día' : ' días') + ')', frente: 'María', kind: 'periodo', start: ISO(incIni), durMode: 'tiempo', durN: String(incN), durU: 'días', cuenta: true, incapId: id, nota: 'Expedida el ' + fD(P0(inc.expedida || TISO)) + (inc.folio ? ' · folio ' + inc.folio : '') + (inc.nota ? ' · ' + inc.nota : '') },
        { id: nid++, title: 'Último día cubierto: pedir la siguiente incapacidad', frente: 'María', kind: 'uno', start: ISO(incFin), imp: true, cuenta: true, incapId: id, nota: 'La incapacidad cubre hasta hoy. El ' + fD(addD(incFin, 1)) + ' ya necesita la siguiente.' }
      ];
      const urgInc = s.items.find((x) => x.urg && x.activo !== false && /incapacidad/i.test(x.title));
      const patch = { incap: [...(s.incap || []), { id, expedida: inc.expedida || TISO, desde: ISO(incIni), dias: incN, folio: inc.folio, nota: inc.nota }], items: [...s.items.map((x) => (urgInc && x.id === urgInc.id ? { ...x, urg: false } : x)), ...nuevos], nextEv: nid, sheet: null, inc: null };
      if (urgInc) patch.done = { ...s.done, [doneKey(urgInc, P0(urgInc.start))]: true };
      act(patch, 'Incapacidad registrada: cubre hasta el ' + fD(incFin) + (urgInc ? '. Lo urgente quedó hecho.' : ''), { title: '¡Incapacidad registrada!', line: 'María está cubierta hasta el ' + DN[incFin.getDay()] + ' ' + fD(incFin) + '. Te aviso en el calendario el último día.', color: '#C11574' });
    };
    const quitarInc = (x) => () => act({ incap: s.incap.map((y) => (y.id === x.id ? { ...y, activo: false } : y)), items: s.items.map((y) => (y.incapId === x.id ? { ...y, activo: false } : y)) }, 'Incapacidad quitada (del ' + fD(x.dIni) + ' al ' + fD(x.dFin) + '). Puedes deshacerlo.');
    const incList = INCS.slice().reverse().map((x) => ({ t: 'Del ' + fD(x.dIni) + ' al ' + fD(x.dFin) + ' · ' + x.dias + (num(x.dias) === 1 ? ' día' : ' días'), sub: 'Expedida el ' + fD(P0(x.expedida)) + (x.folio ? ' · folio ' + x.folio : '') + (x.dFin < TODAY ? ' · ya terminó' : x.dIni > TODAY ? ' · empieza en ' + dd(TODAY, x.dIni) + ' días' : ' · vigente'), color: x.dFin < TODAY ? '#98A2B3' : '#C11574', quitar: quitarInc(x) }));


    // ---- citas, estudios y trámites de María ----
    // Cada cosa es un registro del calendario con "cita". Puede no tener fecha todavía (sinFecha: hay que ir a ventanilla).
    // "antes": pasos en orden que hay que cumplir antes de esa cita; un paso puede ligarse a otro estudio, trámite o cita.
    const CTIPOS = { 'Solicitud': '#7A5AF8', 'Cita': '#C11574', 'Estudio': '#1570EF', 'Trámite': '#B54708' };
    const PIDE = ['Cita', 'Estudio', 'Trámite', 'Incapacidad'];
    const PAPELES_BASE = ['Tarjetón', 'Credencial', 'INE', 'Hoja de solicitud del seguro', 'Carnet'];
    const EST_TIPOS = ['Rayos X', 'Laboratorio', 'Ultrasonido', 'Tomografía', 'Resonancia', 'Patología', 'Otro'];
    const CITAS = s.items.filter((it) => it.cita);
    const itemDe = (id) => s.items.find((x) => x.id === id);
    const uniq = (arr) => Array.from(new Set(arr.filter((x) => x && String(x).trim()).map((x) => String(x).trim()))).sort((a, b) => a.localeCompare(b, 'es'));
    const listaUnidades = uniq(CITAS.map((it) => it.cita.unidad)), listaDeptos = uniq(['Medicina familiar', 'Medicina del trabajo', 'Ortopedia', 'Rehabilitación', 'Laboratorio', 'Rayos X', 'Urgencias', 'Trabajo social', 'Oncología', 'Patología'].concat(CITAS.map((it) => it.cita.depto))), listaMedicos = uniq(CITAS.map((it) => it.cita.medico));
    const citaHecha = (it) => !!it && (it.sinFecha ? false : !!s.done[doneKey(it, P0(it.start))]);
    // En qué va: para estudios, las etapas; para lo demás, con o sin fecha y si ya se hizo
    const etapaDe = (it) => {
      const c = it.cita, hecho = citaHecha(it);
      if (it.activo === false) return { t: 'pausado', c: 'var(--mut)', listo: false };
      if (c.tipo === 'Solicitud') {
        if (hecho) return { t: c.noProcede ? 'no procede' : 'resuelta', c: OK, listo: true };
        if (it.sinFecha) return { t: 'por ir a preguntar', c: RED, listo: false };
        return { t: 'con fecha', c: 'var(--ac)', listo: false };
      }
      if (c.tipo === 'Estudio') {
        if (c.resultado) return { t: 'resultado listo', c: OK, listo: true };
        if (hecho) return { t: 'hecho · esperando resultado', c: WARN, listo: false };
        if (it.sinFecha) return { t: 'por sacar fecha en ventanilla', c: RED, listo: false };
        return { t: 'con fecha', c: 'var(--ac)', listo: false };
      }
      if (hecho) return { t: 'hecho', c: OK, listo: true };
      if (it.sinFecha) return { t: c.tipo === 'Cita' ? 'por sacar cita' : 'por hacer, sin fecha', c: RED, listo: false };
      return { t: 'con fecha', c: 'var(--ac)', listo: false };
    };
    const CF0 = (o) => ({ id: null, tipo: 'Cita', tieneFecha: true, fecha: TISO, hora: '', turno: '', ref: '', unidad: '', depto: '', consultorio: '', medico: '', folio: '', estTipo: '', zona: '', estudio: '', prep: '', tramite: '', papelesTxt: '', traslado: '', vaMaria: false, amb: false, ambDias: '7', nota: '', fotos: [], paraCita: null, vieneDe: null, pide: 'Cita', pideQue: '', motivo: '', ambNota: '', reemplaza: null, tramIdx: null, ...(o || {}) });
    const cf = CF0(s.cf || {}), cfUp = (o) => set({ cf: { ...cf, ...o } }), cfSet = {};
    ['fecha', 'hora', 'unidad', 'depto', 'consultorio', 'medico', 'folio', 'zona', 'estudio', 'prep', 'tramite', 'papelesTxt', 'nota', 'ambDias', 'pideQue', 'motivo', 'ambNota'].forEach((k) => { cfSet[k] = (e) => cfUp({ [k]: e.target.value }); });
    const citaLugar = (c) => [c.unidad, c.depto, c.consultorio ? 'consultorio ' + c.consultorio : ''].filter(Boolean).join(' · ');
    const estNombre = (c) => [c.estTipo, c.zona || c.estudio].filter(Boolean).join(' de ');
    const citaTitulo = (c) => c.tipo === 'Solicitud' ? 'Solicitud · ' + (c.pideQue || (c.pide || 'cita').toLowerCase() + (c.depto ? ' de ' + c.depto : '')) : c.tipo + ' · ' + (c.tipo === 'Estudio' && (c.estTipo || c.zona || c.estudio) ? estNombre(c) : c.tipo === 'Trámite' && c.tramite ? c.tramite : c.depto || c.unidad || 'María');
    const openCita = (o) => set({ sheet: 'cita', cf: CF0(o) });
    const editVals = (it) => { const c = it.cita, amb = c.ambId ? itemDe(c.ambId) : null; return { ...c, ref: c.ref || (c.folio ? 'Folio' : ''), id: it.id, tieneFecha: !it.sinFecha, fecha: it.sinFecha ? TISO : it.start, hora: it.hora || '', papelesTxt: (c.papeles || []).map((x) => x.t).join('\n'), fotos: it.fotos || [], amb: !!(amb && amb.activo !== false), ambDias: String(c.ambDias || 7), paraCita: null, vieneDe: null, reemplaza: null, tramIdx: null }; };
    const editCita = (it, o) => openCita({ ...editVals(it), ...(o || {}) });
    const siguienteCita = (it) => openCita({ tipo: 'Cita', unidad: it.cita.unidad, depto: it.cita.depto, consultorio: it.cita.consultorio, medico: it.cita.medico, traslado: it.cita.traslado, ref: it.cita.ref, folio: '', vaMaria: !!it.cita.vaMaria, tieneFecha: false, vieneDe: it.id });
    // ambulancia: un aviso "Pedir ambulancia" N días antes de la cita (nunca en fin de semana)
    const guardarCita = () => {
      if (cf.tieneFecha && !cf.fecha) { toastErr('Elige la fecha, o marca que todavía no tiene.'); return; }
      const prevIt = cf.id != null ? itemDe(cf.id) : null, prevC = prevIt ? prevIt.cita : {};
      const viejos = prevC.papeles || [];
      const papeles = String(cf.papelesTxt || '').split('\n').map((t) => t.trim()).filter(Boolean).map((t) => ({ t, ok: !!(viejos.find((v) => v.t === t) || {}).ok }));
      const c = { ...prevC, tipo: cf.tipo, turno: cf.turno, ref: cf.ref, unidad: cf.unidad.trim(), depto: cf.depto.trim(), consultorio: cf.consultorio.trim(), medico: cf.medico.trim(), folio: cf.ref === 'Folio' ? cf.folio.trim() : '', estTipo: cf.tipo === 'Estudio' ? cf.estTipo : '', zona: cf.tipo === 'Estudio' ? cf.zona.trim() : '', estudio: cf.tipo === 'Estudio' ? cf.estudio.trim() : '', prep: cf.prep.trim(), tramite: cf.tramite.trim(), papeles, traslado: cf.vaMaria ? (cf.amb ? 'Ambulancia' : cf.traslado) : cf.traslado, vaMaria: !!cf.vaMaria, ambDias: Math.max(1, Math.round(num(cf.ambDias)) || 7), nota: cf.nota.trim(), motivo: String(cf.motivo || '').trim(), ambNota: String(cf.ambNota || '').trim(), antes: prevC.antes || [], vieneDe: prevC.vieneDe || cf.vieneDe || null, pide: cf.tipo === 'Solicitud' ? cf.pide : '', pideQue: cf.tipo === 'Solicitud' ? cf.pideQue.trim() : '' };
      const id = prevIt ? prevIt.id : s.nextEv;
      let nid = prevIt ? s.nextEv : s.nextEv + 1;
      const titulo = citaTitulo(c);
      const it = { title: titulo, frente: 'María', kind: 'uno', start: cf.tieneFecha ? cf.fecha : TISO, sinFecha: !cf.tieneFecha, hora: cf.tieneFecha ? cf.hora : '', cuenta: true, imp: cf.tipo === 'Trámite', cita: c, fotos: cf.fotos || [], nota: [citaLugar(c), c.ref === 'Tarjetón' ? 'en el tarjetón' : c.folio ? 'folio ' + c.folio : ''].filter(Boolean).join(' · ') };
      let items = prevIt ? s.items.map((x) => (x.id === id ? { ...x, ...it } : x)) : [...s.items, { ...it, id }];
      let aviso = '';
      // ambulancia
      const ambViejo = c.ambId ? items.find((x) => x.id === c.ambId) : null;
      const quiereAmb = !!(cf.vaMaria && cf.amb);
      if (quiereAmb) {
        const fechaAmb = cf.tieneFecha ? ISO(fechaAmbu(cf.fecha, c.ambDias)) : TISO;
        const datosAmb = { title: AMB_EST[ambClave(c)].titulo + titulo, frente: 'María', kind: 'uno', start: fechaAmb, sinFecha: !cf.tieneFecha, imp: true, cuenta: true, ambDe: id, activo: true, nota: cf.tieneFecha ? c.ambDias + ' días antes de la cita del ' + fD(P0(cf.fecha)) : 'Se programa cuando la cita tenga fecha' };
        if (ambViejo) {
          const yaPedida = ['pedida', 'proceso', 'lista'].includes(c.ambEstado);
          if (yaPedida && prevIt && (prevIt.start !== it.start || prevIt.sinFecha !== it.sinFecha)) { aviso = ' Ojo: la ambulancia ya estaba pedida para la fecha anterior; avisa a quien te la dio para cambiarla, y márcala otra vez cuando quede.'; c.ambEstado = 'por pedir'; datosAmb.title = AMB_EST['por pedir'].titulo + titulo; }
          items = items.map((x) => (x.id === ambViejo.id ? { ...x, ...datosAmb } : x)); if (c.ambEstado === 'no') c.ambEstado = 'por pedir';
        } else { items.push({ ...datosAmb, id: nid }); c.ambId = nid; nid++; c.ambEstado = 'por pedir'; }
      } else if (ambViejo && ambViejo.activo !== false) {
        items = items.map((x) => (x.id === ambViejo.id ? { ...x, activo: false } : x));
        if (['pedida', 'proceso', 'lista'].includes(c.ambEstado)) aviso = ' Ya la habías pedido: avisa para cancelarla con quien te la dio.';
        c.ambEstado = 'no';
      }
      items = items.map((x) => (x.id === id ? { ...x, cita: { ...c } } : x));
      let doneAmb = s.done;
      // el aviso confirmado queda palomeado; si no se pudo, se queda en hoy
      if (quiereAmb && cf.tieneFecha && (c.ambEstado === 'lista' || c.ambEstado === 'fallo')) { const r = ponerAmbulancia(items, doneAmb, id, c.ambEstado); items = r.items; doneAmb = r.done; }
      // si se creó para ir antes de otra cita, se agrega como paso de esa cita
      if (!prevIt && cf.paraCita != null) items = items.map((x) => (x.id === cf.paraCita && x.cita ? { ...x, cita: { ...x.cita, antes: [...(x.cita.antes || []), { id: Date.now(), t: titulo, link: id, ok: false }] } } : x));
      // si viene de un resultado, la anterior queda ligada
      if (!prevIt && cf.vieneDe != null) items = items.map((x) => (x.id === cf.vieneDe && x.cita ? { ...x, cita: { ...x.cita, siguiente: id } } : x));
      // si viene de una solicitud que ya se resolvió: la solicitud queda resuelta y lo que esperaba a la solicitud ahora espera a esto
      let tramEst = s.tramEst || {}, done = doneAmb;
      if (!prevIt && cf.reemplaza != null) {
        const sol = itemDe(cf.reemplaza);
        if (sol) {
          const fSol = sol.sinFecha ? TISO : sol.start;
          done = { ...done, [doneKey(sol, P0(fSol))]: true };
          items = items.map((x) => (x.id === sol.id ? { ...x, sinFecha: false, start: fSol, cita: { ...x.cita, siguiente: id, dijeron: [...(x.cita.dijeron || []), { f: TISO, t: 'Me dieron fecha: ' + titulo + (it.sinFecha ? '' : ', ' + fD(P0(it.start))) }] } } : x.cita && (x.cita.antes || []).some((q) => q.link === sol.id) ? { ...x, cita: { ...x.cita, antes: x.cita.antes.map((q) => (q.link === sol.id ? { ...q, link: id, t: titulo } : q)) } } : x));
          Object.keys(tramEst).forEach((k) => { if (tramEst[k] && tramEst[k].link === sol.id) tramEst = { ...tramEst, [k]: { ...tramEst[k], link: id } }; });
        }
      }
      if (!prevIt && cf.tramIdx != null) tramEst = { ...tramEst, [cf.tramIdx]: { ...(tramEst[cf.tramIdx] || {}), link: id } };
      const d = P0(it.start);
      const msg = (prevIt ? 'Cambios guardados: ' : it.sinFecha ? (c.tipo === 'Solicitud' ? 'Anotado, por ir a preguntar: ' : 'Anotado, falta sacar fecha: ') : 'En el calendario: ') + titulo + (it.sinFecha ? '' : ', ' + whenTxt(d)) + (aviso && !(quiereAmb && !ambViejo && cf.tieneFecha) ? '.' : '') + (quiereAmb && !ambViejo && cf.tieneFecha ? '. Pedir ambulancia el ' + fD(habil(addD(d, -c.ambDias))) + '.' : '') + aviso;
      act({ items, nextEv: nid, ...(tramEst !== (s.tramEst || {}) ? { tramEst } : {}), ...(done !== s.done ? { done } : {}), sheet: cf.paraCita != null ? 'det' : null, det: cf.paraCita != null ? { id: cf.paraCita, iso: (itemDe(cf.paraCita) || {}).start || TISO } : s.det, cf: null, ...(it.sinFecha ? {} : { sel: it.start, calY: d.getFullYear(), calM: d.getMonth() }) }, msg, null, id);
    };
    const leerFoto = (e) => {
      const fs = Array.from((e.target && e.target.files) || []); if (!fs.length) return;
      fs.forEach((f) => { const rd = new FileReader(); rd.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 1400 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); const url = cv.toDataURL('image/jpeg', 0.72); const cur = CF0(this.state.cf || {}); this.setState({ cf: { ...cur, fotos: [...(cur.fotos || []), url] } }); }; img.src = rd.result; }; rd.readAsDataURL(f); });
    };
    const chips = (list, val, pick, toggle) => list.map((name) => ({ name, on: val === name ? 'on' : '', pick: () => pick(toggle && val === name ? '' : name) }));
    const cfTipos = chips(Object.keys(CTIPOS), cf.tipo, (v) => cfUp({ tipo: v }));
    const cfFechas = [[cf.tipo === 'Solicitud' ? 'Ya sé qué día voy' : 'Ya tiene fecha', true], ['Todavía no', false]].map(([name, v]) => ({ name, on: cf.tieneFecha === v ? 'on' : '', pick: () => cfUp({ tieneFecha: v }) }));
    const cfTurnos = chips(['Matutino', 'Vespertino', 'Nocturno'], cf.turno, (v) => cfUp({ turno: v }), true);
    const cfRefs = chips(['Folio', 'Tarjetón'], cf.ref, (v) => cfUp({ ref: v }), true);
    const cfEstTipos = chips(EST_TIPOS, cf.estTipo, (v) => cfUp({ estTipo: v }), true);
    const cfTraslados = chips(['Moto', 'Tren', 'Uber', 'Ambulancia'], cf.traslado, (v) => cfUp({ traslado: v, ...(v === 'Ambulancia' ? { vaMaria: true, amb: true } : {}) }), true);
    const cfPides = chips(PIDE, cf.pide, (v) => cfUp({ pide: v }));
    const papLineas = String(cf.papelesTxt || '').split('\n').map((t) => t.trim()).filter(Boolean);
    const cfPapRapidos = PAPELES_BASE.map((name) => { const on = papLineas.some((t) => t.toLowerCase() === name.toLowerCase()); return { name, on: on ? 'on' : '', pick: () => cfUp({ papelesTxt: (on ? papLineas.filter((t) => t.toLowerCase() !== name.toLowerCase()) : [...papLineas, name]).join('\n') }) }; });
    const cfFotos = (cf.fotos || []).map((src, i) => ({ src, quitar: () => cfUp({ fotos: cf.fotos.filter((_, j) => j !== i) }) }));
    const cfAmbTxt = !cf.amb ? '' : cf.tieneFecha && cf.fecha ? 'Te aparece "Pedir ambulancia" el ' + DN[fechaAmbu(cf.fecha, Math.round(num(cf.ambDias)) || 7).getDay()] + ' ' + fD(fechaAmbu(cf.fecha, Math.round(num(cf.ambDias)) || 7)) + ', con cuenta regresiva.' : 'Cuando le pongas fecha, se programa sola.';
    // pantalla de citas
    const cTipoSel = s.citaFilt || 'Todo', cLugarSel = s.citaLugar || null;
    const pasaFiltro = (it) => (cTipoSel === 'Todo' || it.cita.tipo === cTipoSel) && (!cLugarSel || it.cita.unidad === cLugarSel || it.cita.depto === cLugarSel);
    const citaRow = (it) => {
      const d = P0(it.start), r = rowOf(it, d), et = etapaDe(it), antes = (it.cita.antes || []), faltan = antes.filter((p) => !pasoListo(p)).length;
      return { ...r, open: openDet(it, d), color: CTIPOS[it.cita.tipo] || r.color, sub: (it.sinFecha ? '' : (it.hora ? it.hora + ' · ' : '')) + (citaLugar(it.cita) || 'sin lugar anotado') + (faltan ? ' · faltan ' + faltan + (faltan === 1 ? ' paso antes' : ' pasos antes') : '') + ((pp) => pp.length ? ' · para: ' + pp[0].title + (pp.length > 1 ? ' y ' + (pp.length - 1) + ' más' : '') : '')(paraDe(it.id)), right: it.sinFecha ? 'sin fecha' : whenTxt(d), tag: et.t === 'con fecha' ? (dd(TODAY, d) === 0 ? 'es hoy' : dd(TODAY, d) > 0 ? 'faltan ' + dd(TODAY, d) + ' días' : 'ya pasó') : et.t, tagColor: et.c };
    };
    const paraDe = (id) => CITAS.filter((x) => x.activo !== false && x.id !== id && (x.cita.antes || []).some((q) => q.link === id));
    const pasoListo = (p) => { if (p.link != null) { const l = itemDe(p.link); return !!l && etapaDe(l).listo; } return !!p.ok; };
    const CACT = CITAS.filter((it) => it.activo !== false && !it.ambDe && pasaFiltro(it));
    const citasSin = CACT.filter((it) => it.sinFecha).map(citaRow);
    // apartado de ambulancias: una por cada cita que viene
    const ambLista = CITAS.filter((it) => it.activo !== false && it.cita.ambId && s.items.some((x) => x.id === it.cita.ambId && x.activo !== false) && (it.sinFecha || P0(it.start) >= TODAY))
      .sort((a, b) => P0(a.start) - P0(b.start)).map((it) => {
        const e = AMB_EST[ambClave(it.cita)], a = itemDe(it.cita.ambId);
        return { t: it.cita.motivo || it.title, sub: it.sinFecha ? 'cita sin fecha' : 'Cita ' + whenTxt(P0(it.start)) + ' · pedir ' + whenTxt(P0(a.start)), est: e.corto, c: e.c, open: () => { openDet(it, P0(it.start))(); set({ detTog: { amb: true } }); } };
      });
    const solCerrada = (it) => it.cita.tipo === 'Solicitud' && etapaDe(it).listo;
    const citasProx = CACT.filter((it) => !it.sinFecha && !solCerrada(it) && (P0(it.start) >= TODAY || (it.cita.tipo === 'Estudio' && !etapaDe(it).listo && citaHecha(it)))).sort((a, b) => P0(a.start) - P0(b.start) || String(a.hora).localeCompare(String(b.hora))).map(citaRow);
    const citasPas = CACT.filter((it) => !it.sinFecha && (solCerrada(it) || P0(it.start) < TODAY) && !(it.cita.tipo === 'Estudio' && !etapaDe(it).listo && citaHecha(it))).sort((a, b) => P0(b.start) - P0(a.start)).map(citaRow);
    const citaFiltros = ['Todo', 'Solicitud', 'Cita', 'Estudio', 'Trámite'].map((name) => ({ name: name === 'Todo' ? 'Todo' : name === 'Solicitud' ? 'Solic.' : name + 's', on: cTipoSel === name ? 'on' : '', pick: () => set({ citaFilt: name }) }));
    const citaLugares = uniq(CITAS.map((it) => it.cita.unidad).concat(CITAS.map((it) => it.cita.depto))).map((name) => ({ name, on: cLugarSel === name ? 'on' : '', pick: () => set({ citaLugar: cLugarSel === name ? null : name }) }));
    // ---- ficha de una cita: referencia, pasos antes, resultado, qué sigue y ambulancia ----
    const updCita = (items, id, f) => items.map((x) => (x.id === id && x.cita ? { ...x, cita: f(x.cita) } : x));
    det.para = []; det.hasPara = false; det.showPara = false; det.paraLbl = ''; det.ligarPara = () => {};
    det.antes = []; det.hasAntes = false; det.hasAmb = false; det.ambTxt = ''; det.ambActs = []; det.ambOpts = []; det.hasAmbR = false; det.ambNota = ''; det.hasAmbNota = false;
    const pCita = detIt ? citaDe(detIt) : null; det.hasMot = !!(pCita && pCita.cita.motivo); det.mot = det.hasMot ? pCita.cita.motivo : '';
    const ambBotones = (p) => Object.keys(AMB_EST).map((k) => { const e = AMB_EST[k], on = ambClave(p.cita) === k; return { name: e.corto, aria: on ? 'true' : 'false', bg: on ? e.c : 'transparent', fg: on ? 'var(--sf)' : e.c, bd: e.c, pick: () => { if (on) return; const r = ponerAmbulancia(s.items, s.done, p.id, k); act({ items: r.items, done: r.done }, e.t + ': ' + p.title, k === 'lista' ? { title: '¡Ambulancia confirmada!', line: p.title + (p.sinFecha ? '' : ' · ' + whenTxt(P0(p.start))), color: '#067647' } : null, p.id); } }; }); det.sigue = []; det.hasSigue = false; det.sigueTxt = ''; det.hasSigueTxt = false; det.verSigue = null;
    det.resLbl = ''; det.resVal = ''; det.esAmb = false; det.hasPrim = false; det.prim = { name: '', go: () => {} }; det.esSol = false; det.noSol = true; det.hideRes = !!(detIt && detIt.cita && detIt.cita.tipo === 'Solicitud'); det.dijeron = []; det.hasDijeron = false; det.abre = {}; det.tog = {}; det.secTit = {}; det.flecha = {};
    const esSolX = (c) => c.tipo === 'Solicitud';
    if (dc && detIt) {
      const et = etapaDe(detIt), id = detIt.id;
      det.tags = detIt.sinFecha ? ['Todavía sin fecha', et.t] : (et.t === 'con fecha' ? det.tags : [et.t].concat(det.tags));
      if (detIt.sinFecha) det.hasRule = false;
      const amb = dc.ambId ? itemDe(dc.ambId) : null, ambOn = !!(amb && amb.activo !== false);
      const ambK = ambClave(dc), ambHecha = ambOn && ambK !== 'por pedir';
      const ambEst = !dc.vaMaria ? '' : !ambOn ? 'no se necesita' : ambK !== 'por pedir' ? AMB_EST[ambK].corto.toLowerCase() : amb.sinFecha ? 'pedirla cuando tenga fecha' : 'pedirla el ' + fD(P0(amb.start));
      const vieneIt = dc.vieneDe != null ? itemDe(dc.vieneDe) : null, sigIt = dc.siguiente != null && dc.siguiente !== 'nada' ? itemDe(dc.siguiente) : null;
      det.citaRows = [['A qué vas', dc.motivo], ['Qué es', dc.tipo], ['En qué va', et.t === 'con fecha' ? '' : et.t], ['Unidad médica', dc.unidad], ['Departamento', dc.depto], ['Consultorio', dc.consultorio], ['Médico', dc.medico], ['Turno', dc.turno], ['Referencia', dc.ref === 'Tarjetón' ? 'Está en el tarjetón' : dc.folio ? 'Folio ' + dc.folio : dc.folio], ['Estudio', dc.tipo === 'Estudio' ? estNombre(dc) || dc.estudio : dc.estudio], ['Preparación', dc.prep], ['Trámite', dc.tramite], ['¿Va María?', dc.vaMaria ? 'Sí' : ''], ['Ambulancia', ambEst], ['Cómo llegas', dc.traslado], ['Viene de', vieneIt ? vieneIt.title : ''], ['Notas', dc.nota]].filter((r) => r[1]).map(([k, v]) => ({ k, v }));
      // pasos antes de esta cita, en orden: cada uno espera al anterior
      let pend = null;
      det.antes = (dc.antes || []).map((p, i) => {
        const l = p.link != null ? itemDe(p.link) : null, listo = pasoListo(p), espera = !listo && pend;
        const lTarde = l && !listo && !l.sinFecha && !detIt.sinFecha && P0(l.start) > P0(detIt.start), lF = l ? (l.sinFecha ? ' · sin fecha' : ' · ' + whenTxt(P0(l.start))) : '';
        const r = { lig: !!l, n: listo ? '✓' : String(i + 1), t: l ? l.title : p.t, estado: (listo ? 'listo' : espera ? 'en espera de: ' + pend : l ? 'sigue · ' + etapaDe(l).t : 'sigue') + lF + (lTarde ? ' · ⚠ es después de esta cita' : ''), color: listo ? OK : espera ? 'var(--mut)' : RED, aria: (l ? 'Abrir: ' : listo ? 'Quitar la palomita: ' : 'Marcar como listo: ') + (l ? l.title : p.t),
          tap: l ? openDet(l, P0(l.start)) : () => act({ items: updCita(s.items, id, (c) => ({ ...c, antes: c.antes.map((q) => (q.id === p.id ? { ...q, ok: !q.ok } : q)) })) }, (p.ok ? 'Pendiente otra vez: ' : 'Listo: ') + p.t, null, id),
          quitar: () => act({ items: updCita(s.items, id, (c) => ({ ...c, antes: c.antes.filter((q) => q.id !== p.id) })) }, 'Paso quitado: ' + r.t + '. Puedes deshacerlo.', null, id) };
        if (!listo && !pend) pend = r.t;
        return r;
      });
      det.hasAntes = det.antes.length > 0;
      // para qué cita es esto (al revés de "Antes de esta cita")
      det.para = paraDe(id).map((c) => { const tarde = !detIt.sinFecha && !c.sinFecha && P0(detIt.start) > P0(c.start) && !et.listo;
        return { t: c.title, sub: c.cita.tipo + ' · ' + (c.sinFecha ? 'sin fecha' : whenTxt(P0(c.start))) + (tarde ? ' · ⚠ esto queda después de esa cita' : ''), c: tarde ? RED : 'var(--mut)', abrir: openDet(c, P0(c.start)),
          quitar: () => act({ items: updCita(s.items, c.id, (cc) => ({ ...cc, antes: (cc.antes || []).filter((q) => q.link !== id) })) }, 'Ya no está ligado a: ' + c.title + '. Puedes deshacerlo.', null, id) }; });
      det.hasPara = det.para.length > 0; det.showPara = det.hasPara || dc.tipo !== 'Cita';
      det.paraLbl = det.hasPara ? 'Se necesita para' : 'Se necesita para (ninguna cita todavía)';
      det.ligarPara = () => set({ sheet: 'elegir', eg: { modo: 'para', para: id, filt: 'Cita' } });
      det.antesTxt = det.antes.filter((x) => x.n === '✓').length + ' de ' + det.antes.length + ' listos';
      det.pasoTxt = s.pasoTxt || '';
      det.setPaso = (e) => set({ pasoTxt: e.target.value });
      det.agregarPaso = () => { const t = String(s.pasoTxt || '').trim(); if (!t) { toastErr('Escribe el paso, por ejemplo: sacar copia del tarjetón.'); return; } act({ items: updCita(s.items, id, (c) => ({ ...c, antes: [...(c.antes || []), { id: Date.now(), t, ok: false }] })), pasoTxt: '' }, 'Paso agregado antes de la cita: ' + t, null, id); };
      const base = { unidad: dc.unidad, depto: dc.depto, medico: dc.medico, ref: dc.ref, vaMaria: !!dc.vaMaria, tieneFecha: false };
      det.antesNuevo = [{ name: '+ Ligar uno ya registrado', cls: 'addlink', pick: () => set({ sheet: 'elegir', eg: { modo: 'antes', para: id, filt: 'Todo' } }) }].concat([['Estudio', '+ Estudio'], ['Trámite', '+ Trámite'], ['Solicitud', '+ Solicitud'], ['Cita', '+ Otra cita']].map(([tipo, name]) => ({ name, cls: 'btn2 sm', pick: () => openCita({ ...base, tipo, depto: tipo === 'Estudio' ? '' : dc.depto, medico: tipo === 'Estudio' ? '' : dc.medico, ref: '', paraCita: id, ...(tipo === 'Solicitud' ? { papelesTxt: 'Tarjetón\nHoja de solicitud del seguro' } : {}) }) })));
      // resultado y qué sigue
      det.resLbl = dc.tipo === 'Estudio' ? 'Resultado (cuando salga)' : 'Qué te dijeron';
      det.resVal = s.resTxt != null ? s.resTxt : dc.resultado || '';
      det.setRes = (e) => set({ resTxt: e.target.value });
      const conRes = (items) => (s.resTxt != null && s.resTxt.trim() !== (dc.resultado || '') ? updCita(items, id, (c) => ({ ...c, resultado: s.resTxt.trim() })) : items);
      const sigueCon = (o) => () => { const items = conRes(s.items); const cfN = CF0({ ...base, ...o, vieneDe: id }); if (items !== s.items) act({ items, sheet: 'cita', cf: cfN, resTxt: null }, 'Resultado guardado. Ahora anota lo que sigue.', null, id); else set({ sheet: 'cita', cf: cfN }); };
      det.sigue = [
        { name: 'Otro estudio', pick: sigueCon({ tipo: 'Estudio', depto: '', medico: '', ref: '', papelesTxt: 'Hoja de solicitud del seguro' }) },
        { name: 'Sacar cita', pick: sigueCon({ tipo: 'Cita' }) },
        { name: 'Un trámite', pick: sigueCon({ tipo: 'Trámite', papelesTxt: 'Tarjetón\nCredencial' }) },
        { name: 'Preguntar al médico', pick: sigueCon({ tipo: 'Cita', nota: 'Preguntar qué sigue' + (dc.resultado || s.resTxt ? ' con el resultado de: ' + detIt.title : '') }) },
        { name: 'Una solicitud', pick: sigueCon({ tipo: 'Solicitud', pide: 'Cita', medico: '', ref: '', papelesTxt: 'Tarjetón\nHoja de solicitud del seguro' }) },
        { name: 'Incapacidad', pick: () => { const items = conRes(s.items); if (items !== s.items) act({ items, sheet: 'incap', inc: INC0(), resTxt: null }, 'Resultado guardado. Ahora registra la incapacidad.', null, id); else set({ sheet: 'incap', inc: INC0() }); } },
        { name: 'Elegir registrado', pick: () => { const items = conRes(s.items), o = { sheet: 'elegir', eg: { modo: 'sigue', para: id, filt: 'Todo' } }; if (items !== s.items) act({ items, resTxt: null, ...o }, 'Resultado guardado. Elige lo que sigue.', null, id); else set(o); } },
        { name: 'Nada por ahora', pick: () => act({ items: updCita(conRes(s.items), id, (c) => ({ ...c, siguiente: 'nada' })), resTxt: null }, 'Anotado: por ahora no sigue nada después de ' + detIt.title, null, id) }
      ];
      det.hasSigue = !esSolX(dc) && !detIt.sinFecha && (et.listo || citaHecha(detIt) || P0(detIt.start) <= TODAY || !!dc.resultado);
      det.sigueTxt = sigIt ? 'Lo que sigue: ' + sigIt.title + ' · ' + etapaDe(sigIt).t : dc.siguiente === 'nada' ? 'Anotaste que por ahora no sigue nada.' : '';
      det.hasSigueTxt = !!det.sigueTxt; det.verSigue = sigIt ? openDet(sigIt, P0(sigIt.start)) : () => {};
      // ambulancia
      det.hasAmb = !!dc.vaMaria; det.ambTxt = 'Ambulancia: ' + ambEst + (ambHecha && ambK !== 'fallo' ? '. Si cambia la fecha, avisa a quien te la dio.' : '');
      det.ambOpts = ambOn ? ambBotones(detIt) : []; det.ambNota = dc.ambNota || ''; det.hasAmbNota = !!det.ambNota;
      const ambPedida = () => { const r = ponerAmbulancia(s.items, s.done, id, 'proceso'); act({ items: r.items, done: r.done }, 'Ambulancia en proceso: ' + detIt.title, null, id); };
      const ambNo = () => { const items = updCita(s.items.map((x) => (amb && x.id === amb.id ? { ...x, activo: false } : x)), id, (c) => ({ ...c, ambEstado: 'no' })); act({ items }, 'Ya no se pide ambulancia para: ' + detIt.title + (ambHecha ? '. Ya la habías pedido: avisa para cancelarla.' : '. Puedes deshacerlo.'), null, id); };
      det.ambActs = ambOn ? [{ name: 'Ya no la requiero', go: ambNo }] : [{ name: 'Pedir ambulancia', go: () => editCita(detIt, { vaMaria: true, amb: true }) }];
      // lo que toca ahora: un solo botón grande arriba
      const esSol = dc.tipo === 'Solicitud';
      det.esSol = esSol; det.noSol = !esSol;
      det.prim = esSol && !et.listo ? { name: 'Ya fui: ¿qué me dijeron?', go: () => set({ sheet: 'dijeron', dj: { op: '', fecha: '', doc: '', nota: '' } }) }
        : detIt.sinFecha ? { name: 'Ya me dieron fecha', go: () => editCita(detIt, { tieneFecha: true, fecha: TISO }) }
        : dc.tipo === 'Estudio' && citaHecha(detIt) && !dc.resultado ? { name: 'Anotar el resultado', go: () => set({ detTog: { ...(s.detTog || {}), res: true } }) }
        : ambOn && ambK === 'por pedir' && !amb.sinFecha && dd(TODAY, P0(amb.start)) <= 0 ? { name: 'Ya pedí la ambulancia', go: ambPedida } : null;
      det.hasPrim = !!det.prim; if (!det.prim) det.prim = { name: '', go: () => {} };
      det.actions = [{ name: 'Editar', go: () => editCita(detIt) }, { name: 'Ver todas', go: () => set({ sheet: null, tab: 'citas' }) }];
      // lo que te han dicho (solicitudes)
      det.dijeron = (dc.dijeron || []).slice().reverse().map((x) => ({ t: x.t, sub: whenTxt(P0(x.f)) })); det.hasDijeron = det.dijeron.length > 0;
      // secciones que se abren y cierran
      const papPend = (dc.papeles || []).filter((x) => !x.ok).length;
      const abreDef = { datos: false, antes: det.hasAntes && det.antes.some((x) => x.n !== '✓'), papeles: papPend > 0, amb: ambOn && ambK !== 'lista', res: det.hasSigue || (dc.tipo === 'Estudio' && citaHecha(detIt)) };
      const tog = s.detTog || {}, abre = {}, togF = {};
      Object.keys(abreDef).forEach((k) => { abre[k] = tog[k] != null ? !!tog[k] : abreDef[k]; togF[k] = () => set({ detTog: { ...tog, [k]: !abre[k] } }); });
      det.abre = abre; det.tog = togF;
      det.secTit = { datos: 'Datos de la hoja', antes: ({ Estudio: 'Antes de este estudio', 'Trámite': 'Antes de este trámite' }[dc.tipo] || 'Antes de esta cita') + (det.hasAntes ? ' · ' + det.antesTxt : ''), papeles: 'Papeles que llevar · ' + det.papelesTxt, amb: 'Ambulancia · ' + ambEst, res: (dc.tipo === 'Estudio' ? 'Resultado' : 'Qué te dijeron') + ' y qué sigue' + (dc.resultado ? ' · anotado' : '') };
      det.flecha = {}; Object.keys(abre).forEach((k) => { det.flecha[k] = abre[k] ? 'Ocultar ▴' : 'Ver ▾'; });
    }
    if (detIt && detIt.ambDe != null) {
      const padre = itemDe(detIt.ambDe);
      det.esAmb = true;
      if (padre) { det.hasAmbR = true; det.ambOpts = ambBotones(padre); det.ambNota = padre.cita.ambNota || ''; det.hasAmbNota = !!det.ambNota; }
      if (padre) det.actions = [{ name: 'Ver la cita', go: openDet(padre, P0(padre.start)) }].concat(det.actions);
    }
    // ---- "¿Qué te dijeron?" de una solicitud ----
    const dj = { op: '', fecha: '', doc: '', nota: '', ...(s.dj || {}) }, djUp = (o) => set({ dj: { ...dj, ...o } });
    const djSol = detIt && detIt.cita && detIt.cita.tipo === 'Solicitud' ? detIt : null, djPide = djSol ? djSol.cita.pide || 'Cita' : 'Cita';
    const DJ_OPS = [djPide === 'Incapacidad' ? 'Me la dieron' : 'Me dieron fecha', 'Que vuelva otro día', 'Que traiga un documento', 'No procede'];
    const djOps = DJ_OPS.map((name, i) => ({ name, on: dj.op === String(i) ? 'on' : '', pick: () => djUp({ op: String(i) }) }));
    const djSet = {}; ['fecha', 'doc', 'nota'].forEach((k) => { djSet[k] = (e) => djUp({ [k]: e.target.value }); });
    const guardarDj = () => {
      const sol = djSol; if (!sol) return;
      const c = sol.cita, fSol = sol.sinFecha ? TISO : sol.start, hist = (t) => [...(c.dijeron || []), { f: TISO, t }], nota = dj.nota.trim();
      if (dj.op === '0') {
        if (djPide === 'Incapacidad') {
          act({ items: s.items.map((x) => (x.id === sol.id ? { ...x, sinFecha: false, start: fSol, cita: { ...c, dijeron: hist('Me dieron la incapacidad' + (nota ? ': ' + nota : '')) } } : x)), done: { ...s.done, [doneKey(sol, P0(fSol))]: true }, sheet: 'incap', inc: INC0(), dj: null }, 'Solicitud resuelta. Ahora registra la incapacidad.', null, sol.id);
          return;
        }
        const q = c.pideQue || '';
        set({ sheet: 'cita', dj: null, cf: CF0({ tipo: djPide, tieneFecha: true, fecha: TISO, unidad: c.unidad, depto: c.depto, papelesTxt: 'Hoja de solicitud del seguro', ...(djPide === 'Estudio' ? { zona: q } : djPide === 'Trámite' ? { tramite: q } : {}), nota, vieneDe: sol.id, reemplaza: sol.id }) });
        return;
      }
      if (dj.op === '1') {
        if (!dj.fecha) { toastErr('Elige qué día te dijeron que vuelvas.'); return; }
        act({ items: s.items.map((x) => (x.id === sol.id ? { ...x, sinFecha: false, start: dj.fecha, cita: { ...c, dijeron: hist('Que vuelva el ' + fD(P0(dj.fecha)) + (nota ? ': ' + nota : '')) } } : x)), sheet: null, dj: null }, 'Solicitud movida al ' + whenTxt(P0(dj.fecha)) + ': ' + sol.title, null, sol.id);
        return;
      }
      if (dj.op === '2') {
        const doc = dj.doc.trim(); if (!doc) { toastErr('Escribe qué documento o escrito te pidieron.'); return; }
        act({ items: s.items.map((x) => (x.id === sol.id ? { ...x, ...(dj.fecha ? { sinFecha: false, start: dj.fecha } : {}), cita: { ...c, papeles: [...(c.papeles || []), { t: doc, ok: false }], dijeron: hist('Que traiga: ' + doc + (dj.fecha ? ', y que vuelva el ' + fD(P0(dj.fecha)) : '') + (nota ? ' · ' + nota : '')) } } : x)), sheet: null, dj: null }, 'Agregado a los papeles: ' + doc + (dj.fecha ? '. Vuelves ' + whenTxt(P0(dj.fecha)) + '.' : ''), null, sol.id);
        return;
      }
      if (dj.op === '3') {
        act({ items: s.items.map((x) => (x.id === sol.id ? { ...x, sinFecha: false, start: fSol, cita: { ...c, noProcede: true, resultado: 'No procede' + (nota ? ': ' + nota : ''), dijeron: hist('No procede' + (nota ? ': ' + nota : '')) } } : x)), done: { ...s.done, [doneKey(sol, P0(fSol))]: true }, sheet: null, dj: null }, 'Solicitud cerrada: no procede.', null, sol.id);
        return;
      }
      toastErr('Elige qué te dijeron.');
    };

    // ---- camino largo: incapacidades → ST-4 → pensión → MetLife ----
    const tramEst = s.tramEst || {};
    let tPend = null;
    const cadena = TRAM.map((tr, i) => {
      const e = tramEst[i] || {}, l = e.link != null ? itemDe(e.link) : null, esInc = /incapacidad/i.test(tr.name), listo = !!e.ok;
      let estado, color;
      if (esInc) { estado = INCS.length ? incEstado.titulo : 'va en paralelo · ' + tr.next; color = INCS.length ? incEstado.color : tr.color; }
      else if (listo) { estado = 'listo'; color = OK; }
      else if (tPend) { estado = 'en espera de: ' + tPend; color = 'var(--mut)'; }
      else { estado = 'sigue · ' + (l ? l.title + ' · ' + etapaDe(l).t : tr.next); color = RED; }
      if (!esInc && !listo && !tPend) tPend = tr.name;
      return { n: listo ? '✓' : esInc ? '↻' : String(i + (TRAM.some((t) => /incapacidad/i.test(t.name)) ? 0 : 1)), name: tr.name, estado, color, open: openTram(i) };
    });
    if (s.det && s.det.tram != null) {
      const i = s.det.tram, tr = TRAM[i] || { name: 'Papeleo', next: '' }, e = tramEst[i] || {}, l = e.link != null ? itemDe(e.link) : null, esInc = /incapacidad/i.test(tr.name);
      det.rule = (esInc && INCS.length ? incEstado.titulo + ' · ' + incEstado.sub : tr.next) + (l ? ' · Anotado: ' + l.title + ' (' + etapaDe(l).t + ')' : '');
      det.tags = [e.ok ? 'Listo' : (cadena[i] || {}).estado || 'Siguiente paso'];
      const solTram = () => openCita({ tipo: 'Solicitud', pide: esInc ? 'Incapacidad' : 'Trámite', pideQue: esInc ? 'incapacidad de María' : tr.name, tramIdx: i, papelesTxt: 'Tarjetón\nCredencial' + (esInc ? '' : '\nHoja de solicitud del seguro'), tieneFecha: false });
      det.actions = (esInc ? [{ name: 'Registrar incapacidad', go: () => openInc() }] : [])
        .concat(l ? [{ name: 'Ver lo anotado', go: openDet(l, P0(l.start)) }] : [])
        .concat([{ name: esInc ? 'Ir a pedirla (solicitud)' : 'Anotar solicitud', go: solTram }, { name: 'Elegir registrado', go: () => set({ sheet: 'elegir', eg: { modo: 'tram', para: i, filt: 'Todo' } }) }])
        .concat(esInc ? [] : [{ name: e.ok ? 'Todavía no está listo' : 'Ya quedó listo', go: () => act({ tramEst: { ...tramEst, [i]: { ...e, ok: !e.ok } }, sheet: null }, (e.ok ? 'Pendiente otra vez: ' : 'Listo: ') + tr.name) }])
        .concat([{ name: 'Ver expediente', go: () => set({ sheet: 'info', info: 'Expediente' }) }]);
      det.hideRes = true;
    }
    // resumen para María e Inicio
    const nPorHacer = CITAS.filter((it) => it.activo !== false && !it.ambDe && it.sinFecha).length;
    const nSolic = CITAS.filter((it) => it.activo !== false && it.cita.tipo === 'Solicitud' && !etapaDe(it).listo).length;
    const citasResumen = [nPorHacer ? nPorHacer + ' por ir a hacer, sin fecha' : '', nSolic ? nSolic + (nSolic === 1 ? ' solicitud abierta' : ' solicitudes abiertas') : ''].filter(Boolean).join(' · ') || 'Todo con fecha';
    det.verRes = !det.hideRes;
    // ---- elegir algo ya registrado para ligarlo (sin duplicarlo) ----
    const eg = s.eg || null, egPara = eg && eg.modo !== 'tram' ? itemDe(eg.para) : null;
    const egYa = new Set(eg && eg.modo === 'antes' && egPara ? (egPara.cita.antes || []).map((q) => q.link).filter((x) => x != null) : eg && eg.modo === 'para' && egPara ? paraDe(egPara.id).map((x) => x.id) : []);
    const egVolver = () => (eg && eg.modo === 'tram' ? set({ sheet: 'det', det: { tram: eg.para }, res: null, eg: null }) : egPara ? set({ sheet: 'det', det: { id: egPara.id, iso: egPara.start }, res: null, resTxt: null, eg: null }) : set({ sheet: null, eg: null }));
    const egFiltSel = (eg && eg.filt) || 'Todo';
    const egLista = !eg ? [] : CITAS.filter((it) => it.activo !== false && !it.ambDe && it.id !== (eg.modo === 'tram' ? null : eg.para) && !egYa.has(it.id) && (egFiltSel === 'Todo' || it.cita.tipo === egFiltSel))
      .sort((p, q) => (etapaDe(p).listo - etapaDe(q).listo) || (!!q.sinFecha - !!p.sinFecha) || (P0(q.start) - P0(p.start)))
      .map((it) => ({ name: it.title, sub: (it.sinFecha ? 'sin fecha' : whenTxt(P0(it.start))) + ' · ' + etapaDe(it).t, color: CTIPOS[it.cita.tipo] || 'var(--ac)', pick: () => {
        if (eg.modo === 'antes' && egPara) act({ items: updCita(s.items, egPara.id, (c) => ({ ...c, antes: [...(c.antes || []), { id: Date.now(), t: it.title, link: it.id, ok: false }] })), sheet: 'det', det: { id: egPara.id, iso: egPara.start }, eg: null, detTog: { ...(s.detTog || {}), antes: true } }, 'Ligado antes de la cita: ' + it.title + ' (con el avance que ya tiene).', null, egPara.id);
        else if (eg.modo === 'para' && egPara) act({ items: updCita(s.items, it.id, (c) => ({ ...c, antes: [...(c.antes || []), { id: Date.now(), t: egPara.title, link: egPara.id, ok: false }] })), sheet: 'det', det: { id: egPara.id, iso: egPara.start }, eg: null }, 'Ligado: ' + egPara.title + ' se necesita para ' + it.title + '. Cada uno sigue con su propia fecha.', null, egPara.id);
        else if (eg.modo === 'sigue' && egPara) act({ items: updCita(updCita(s.items, egPara.id, (c) => ({ ...c, siguiente: it.id })), it.id, (c) => ({ ...c, vieneDe: c.vieneDe || egPara.id })), sheet: 'det', det: { id: egPara.id, iso: egPara.start }, eg: null }, 'Lo que sigue: ' + it.title, null, egPara.id);
        else if (eg.modo === 'tram') act({ tramEst: { ...(s.tramEst || {}), [eg.para]: { ...((s.tramEst || {})[eg.para] || {}), link: it.id } }, sheet: 'det', det: { tram: eg.para }, eg: null }, 'Ligado a ' + ((TRAM[eg.para] || {}).name || 'el camino') + ': ' + it.title);
      } }));
    const egFiltros = ['Todo', 'Solicitud', 'Cita', 'Estudio', 'Trámite'].map((name) => ({ name: name === 'Todo' ? 'Todo' : name === 'Solicitud' ? 'Solic.' : name + 's', on: egFiltSel === name ? 'on' : '', pick: () => set({ eg: { ...eg, filt: name } }) }));
    const egTitulo = !eg ? '' : eg.modo === 'antes' ? 'Va antes de: ' + (egPara ? egPara.title : '') : eg.modo === 'sigue' ? 'Sigue después de: ' + (egPara ? egPara.title : '') : eg.modo === 'para' ? '¿Para qué cita se necesita ' + (egPara ? egPara.title : '') + '?' : 'Para: ' + ((TRAM[eg.para] || {}).name || '');
    const NI0 = { id: null, name: '', tipo: 'Higiene', qty: '', uso: '', unidad: 'piezas', obs: '', cuenta: 'pz', envase: 'caja', paq: '', qtyP: '', gasto: 'uso', dosis: [], btnUso: false, btnTxt: '', porComprar: false, opc: ['1'], minH: '', max24: '', juntoId: '', juntoC: '', min: '', nivel: 'Lleno' };
    const niDe = (a) => { const pq = a.cuenta === 'paq' && num(a.paq) > 0 ? num(a.paq) : 0, est = Math.max(0, num(a.qty) - consumoDe(a)), full = pq ? Math.floor((est + 1e-9) / pq) : 0; return { ...NI0, id: a.id, name: a.name, tipo: a.tipo, qty: a.porComprar ? '' : String(Math.round((est - full * pq) * 100) / 100), qtyP: pq ? String(full) : '', uso: String(a.uso || ''), unidad: a.unidad || 'piezas', obs: a.obs || '', cuenta: a.cuenta || (a.porComprar ? 'solopaq' : 'pz'), envase: a.envase || 'caja', paq: a.paq ? String(a.paq) : '', gasto: a.gasto || 'uso', dosis: (a.dosis || []).map((x) => ({ h: x.h, c: String(x.c) })), btnUso: !!a.btnUso, btnTxt: a.btnTxt || '', porComprar: !!a.porComprar, opc: (a.opc && a.opc.length ? a.opc : [1]).map(String), minH: a.minH ? String(a.minH) : '', max24: a.max24 ? String(a.max24) : '', juntoId: a.junto && a.junto[0] ? String(a.junto[0].id) : '', juntoC: a.junto && a.junto[0] ? String(a.junto[0].c) : '', min: a.min ? String(a.min) : '', nivel: a.nivel || 'Lleno' }; };
    const ni = { ...NI0, ...s.ni }, nv = (k) => (e) => set({ ni: { ...ni, [k]: e.target.value } }), niUp = (o) => set({ ni: { ...ni, ...o } });
    const INV_TIPOS = ['Higiene', 'Medicamento', 'Curación', 'Alimentación', 'Otro'];
    const niTipos = INV_TIPOS.map((name) => ({ name, on: ni.tipo === name ? 'on' : '', pick: () => set({ ni: { ...ni, tipo: name, ...(name === 'Medicamento' && !ni.id && ni.gasto === 'uso' && !ni.uso ? { gasto: 'horario', unidad: 'pastillas', cuenta: 'paq', dosis: ni.dosis.length ? ni.dosis : [{ h: '08:00', c: '1' }] } : {}) } }) }));
    const niCuentas = [['Por piezas', 'pz'], ['Caja o paquete y piezas', 'paq'], ['Solo por paquete', 'solopaq']].map(([name, v]) => ({ name, on: ni.cuenta === v ? 'on' : '', pick: () => niUp({ cuenta: v }) }));
    const niEnvases = ENV.map((name) => ({ name, on: ni.envase === name ? 'on' : '', pick: () => niUp({ envase: name }) }));
    const niGastos = [['Uso diario aproximado', 'uso'], ['Por horario', 'horario'], ['Cuando lo necesita', 'necesita'], ['Por conteo', 'conteo'], ['A ojo', 'ojo']].map(([name, v]) => ({ name, on: ni.gasto === v ? 'on' : '', pick: () => niUp({ gasto: v, ...(v === 'horario' && !ni.dosis.length ? { dosis: [{ h: '08:00', c: '1' }] } : {}) }) }));
    const niDosis = ni.dosis.map((x, i) => ({ h: x.h, c: x.c, setH: (e) => niUp({ dosis: ni.dosis.map((y, j) => (j === i ? { ...y, h: e.target.value } : y)) }), cants: ['½', '1', '1½', '2'].map((name) => { const v = name === '½' ? '0.5' : name === '1½' ? '1.5' : name; return { name, on: String(num(x.c)) === String(num(v)) ? 'on' : '', pick: () => niUp({ dosis: ni.dosis.map((y, j) => (j === i ? { ...y, c: v } : y)) }) }; }), quitar: () => niUp({ dosis: ni.dosis.filter((_, j) => j !== i) }) }));
    const niPaqN = num(ni.paq), niTotal = (ni.cuenta === 'paq' && niPaqN > 0 ? num(ni.qtyP) * niPaqN : 0) + num(ni.qty);
    const niTotalTxt = ni.cuenta === 'paq' && niPaqN > 0 ? 'En total: ' + UNO(niTotal) + ' ' + ni.unidad : '';
    const guardarInsumo = () => {
      if (!ni.name.trim()) { toastErr('Escribe el nombre.'); return; }
      const dosis = ni.gasto === 'horario' ? ni.dosis.filter((x) => x.h).map((x) => ({ h: x.h, c: num(x.c) || 1 })).sort((p, q) => hm(p.h) - hm(q.h)) : [];
      if (ni.gasto === 'horario' && !dosis.length) { toastErr('Agrega al menos un horario, o elige "uso aproximado".'); return; }
      const prev = ni.id != null ? s.inv.find((x) => x.id === ni.id) : null;
      const opcN = ni.opc.map(num).filter((x) => x > 0).sort((p, q) => p - q), jId = ni.juntoId !== '' ? Number(ni.juntoId) : null;
      const extra = { opc: opcN.length ? opcN : [1], minH: num(ni.minH), max24: num(ni.max24), junto: ni.gasto === 'necesita' && jId != null && num(ni.juntoC) > 0 ? [{ id: jId, c: num(ni.juntoC) }] : [], min: num(ni.min), nivel: ni.nivel };
      const data = { ...extra, name: ni.name.trim(), tipo: ni.tipo, qty: niTotal, qtyF: TISO, usos: { [TISO]: 0 }, uso: ni.gasto === 'horario' ? dosis.reduce((t, x) => t + x.c, 0) : ni.gasto === 'uso' ? num(ni.uso) : prev ? num(prev.uso) : 0, unidad: ni.cuenta === 'solopaq' ? 'paquetes' : ni.unidad, obs: ni.obs, cuenta: ni.cuenta, envase: ni.envase, paq: ni.cuenta === 'paq' ? niPaqN : 0, gasto: ni.gasto, dosis, btnUso: ni.gasto === 'uso' && !!ni.btnUso, btnTxt: ni.btnTxt.trim(), porComprar: false };
      if (prev && prev.porComprar && niTotal === 0 && !String(ni.qty).trim()) { data.porComprar = true; data.ped = true; }
      if (prev) act({ inv: s.inv.map((x) => x.id === ni.id ? { ...x, ...data, ...(data.porComprar ? {} : { ped: prev.porComprar ? false : x.ped }) } : x), ni: NI0, sheet: null }, 'Cambios guardados: ' + data.name);
      else act({ inv: [...s.inv, { id: s.nextId, ...data, ped: false }], nextId: s.nextId + 1, ni: NI0, sheet: null, tab: 'anaquel' }, data.name + ' agregado al anaquel');
    };
    // por comprar: solo el nombre; se completa al comprar
    const pcx = { name: '', tipo: 'Higiene', cuenta: 'solopaq', ...(s.pcx || {}) };
    const pcxTipos = INV_TIPOS.map((name) => ({ name, on: pcx.tipo === name ? 'on' : '', pick: () => set({ pcx: { ...pcx, tipo: name } }) }));
    const pcxCuentas = [['Por paquete', 'solopaq'], ['Por piezas', 'pz']].map(([name, v]) => ({ name, on: pcx.cuenta === v ? 'on' : '', pick: () => set({ pcx: { ...pcx, cuenta: v } }) }));
    const guardarPcx = () => { const n = pcx.name.trim(); if (!n) { toastErr('Escribe qué hace falta comprar.'); return; } act({ inv: [...s.inv, { id: s.nextId, name: n, tipo: pcx.tipo, qty: 0, uso: 0, unidad: pcx.cuenta === 'solopaq' ? 'paquetes' : 'piezas', cuenta: pcx.cuenta, gasto: 'uso', porComprar: true, ped: true }], nextId: s.nextId + 1, pcx: null, sheet: null }, 'Anotado por comprar: ' + n + '. Está en el pedido; al comprarlo completas los datos.'); };
    const porComprar = s.inv.filter((a) => a.activo !== false && a.porComprar).map((a) => ({ name: a.name, sub: a.tipo + ' · ' + (a.cuenta === 'solopaq' ? 'por paquete' : 'por piezas') + ' · sin datos todavía', completar: () => set({ sheet: 'insumo', ni: niDe(a) }), quitar: () => act({ inv: s.inv.map((x) => (x.id === a.id ? { ...x, activo: false, ped: false } : x)) }, 'Quitado de por comprar: ' + a.name + '. Puedes deshacerlo.') }));
    const quitarInsumo = () => { if (ni.id == null) return; act({ inv: s.inv.map((x) => x.id === ni.id ? { ...x, activo: false, ped: false } : x), ni: NI0, sheet: null }, 'Quitado del anaquel: ' + ni.name + '. Abajo puedes volver a ponerlo.'); };
    const invArch = s.inv.filter((a) => a.activo === false).map((a) => ({ name: a.name, tipo: a.tipo, restore: () => act({ inv: s.inv.map((x) => x.id === a.id ? { ...x, activo: true } : x) }, 'De vuelta en el anaquel: ' + a.name) }));
    const estOf = (a) => a.d <= 3 ? 'Urgente' : a.d <= 10 ? 'Pronto' : 'Bien';
    const invTipoSel = s.invTipo || 'Todos', invEstSel = s.invEst || null;
    const invShown = invSorted.filter((a) => (invTipoSel === 'Todos' || a.tipo === invTipoSel) && (!invEstSel || estOf(a) === invEstSel));
    const invGroups = INV_TIPOS.map((tp) => { const items = invShown.filter((a) => a.tipo === tp); return { name: tp, count: items.length, items }; }).filter((g) => g.items.length);
    const EST = [['Urgente', RED, 'rgba(217,45,32,.08)'], ['Pronto', WARN, 'rgba(181,71,8,.08)'], ['Bien', OK, 'rgba(6,118,71,.08)']];
    const invEstados = EST.map(([name, color, bgc]) => { const on = invEstSel === name; return { name: name === 'Urgente' ? 'Urgente (3 días o menos)' : name === 'Pronto' ? 'Pronto (10 días)' : 'Bien', n: invC.filter((a) => estOf(a) === name).length, color, aria: on ? 'true' : 'false', bd: on ? color : 'transparent', bg: on ? bgc : 'var(--sf2)', pick: () => set({ invEst: on ? null : name }) }; });
    const invTipos = ['Todos'].concat(INV_TIPOS).map((name) => ({ name, on: invTipoSel === name ? 'on' : '', pick: () => set({ invTipo: name }) }));
    const primero = invSorted[0] || null;
    const anaqBackTab = s.anaqBack || 'maria';
    const ANB = { inicio: 'Inicio', maria: 'María', dinero: 'Dinero', cal: 'Calendario', frentes: 'Frentes' };

    // ---- buscar ----
    const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const qn = norm(s.q).trim();
    const qRes = [];
    if (qn) {
      ACT.forEach((it) => { if (norm(it.title + ' ' + it.frente + ' ' + (it.nota || '')).includes(qn)) qRes.push({ name: it.title, sub: 'Calendario · ' + it.frente + ' · ' + cdOf(it), go: openDet(it, null) }); });
      s.inv.forEach((a) => { if (norm(a.name + ' ' + a.tipo).includes(qn)) qRes.push({ name: a.name, sub: 'Anaquel · quedan ' + a.qty + ' ' + a.unidad, go: () => set(nav('anaquel')) }); });
      TRAM.forEach((tr, i) => { if (norm(tr.name + ' ' + tr.next).includes(qn)) qRes.push({ name: tr.name, sub: 'Papeleo de María · ' + tr.next, go: openTram(i) }); });
      Object.keys(SUBS).forEach((k) => { if (norm(k).includes(qn)) qRes.push({ name: k, sub: ['Paty', 'Moto', 'Ingresos'].includes(k) ? 'Apartado de Dinero' : 'Frente', go: goSub(['Paty', 'Moto', 'Ingresos'].includes(k) ? 'ap' : 'fr', k) }); });
      ['Cuentas', 'Tarjetas', 'Dinero guardado', 'Estrategias', 'Simulador'].forEach((k) => { if (norm(k).includes(qn)) qRes.push({ name: k, sub: 'Dinero', go: k === 'Estrategias' || k === 'Simulador' ? () => set(nav('estr')) : goCuentas }); });
      s.gastos.forEach((g) => { if (norm(g.concepto + ' ' + (g.frente || '') + ' ' + (g.origen || '')).includes(qn)) qRes.push({ name: g.concepto, sub: 'Movimiento · ' + fmt(Math.abs(g.monto)) + ' · ' + whenOf(g), go: openRep('mov', g.id) }); });
    }

    // ---- hojas de lista ----
    let sheetTitle = '', sheetHint = '', sheetItems = [];
    if (s.sheet === 'paus') {
      const ps = s.items.filter((it) => it.activo === false);
      sheetTitle = 'Pausados'; sheetHint = ps.length ? 'Siguen guardados con todos sus datos, pero no salen en el calendario ni en Inicio. Toca uno para volver a ponerlo.' : 'No tienes nada pausado.';
      sheetItems = ps.map((it) => ({ name: it.title, sub: it.frente + ' · ' + ruleTxt(it).split(' · ')[0] + ' · toca para volver a ponerlo', color: colorOf(it), mark: '↺', pick: () => act({ items: s.items.map((x) => x.id === it.id ? { ...x, activo: true } : x) }, 'De vuelta en el calendario: ' + it.title, null, it.id) }));
    }
    if (s.sheet === 'filt') {
      sheetTitle = 'Qué se ve'; sheetHint = 'Arriba, frentes completos: tócalos para mostrarlos u ocultarlos (no se borra nada). Abajo, cada cosa del calendario: tócala para pausarla o volver a ponerla.';
      sheetItems = FRENTES.map((name) => ({ name, sub: { 'María': 'citas, trámites, ambulancia', 'Dinero': 'tarjeta, suscripciones', 'Paty': 'manutención, cumpleaños', 'Moto': 'recibos, seguro', 'Ingresos': 'clases y pagos que entran', 'Casa': 'renta, gas, luz', 'EXACER': 'tu proyecto', 'Personal': 'lo tuyo' }[name], color: COLORS[name], mark: s.filt[name] === false ? '' : '✓', pick: () => set({ filt: { ...s.filt, [name]: s.filt[name] === false } }) }));
      sheetItems.push({ name: 'Mostrar todos los frentes', sub: 'quita los filtros', color: 'transparent', mark: '', pick: () => set({ filt: {} }) });
      sheetItems.push({ name: 'Cada cosa del calendario', sub: s.items.length + ' en total · ' + nPaus + (nPaus === 1 ? ' pausada' : ' pausadas'), color: 'transparent', mark: '', pick: () => {} });
      s.items.forEach((it) => { const p = it.activo === false; sheetItems.push({ name: it.title, sub: it.frente + (p ? ' · pausado: toca para volver a ponerlo' : ' · activo: toca para pausarlo'), color: p ? 'transparent' : colorOf(it), mark: p ? '⏸' : '✓', pick: () => act({ items: s.items.map((x) => x.id === it.id ? { ...x, activo: p } : x) }, (p ? 'De vuelta en el calendario: ' : 'Pausado: ') + it.title, null, it.id) }); });
    }
    if (s.sheet === 'custom') {
      sheetTitle = 'Personalizar'; sheetHint = 'Qué ver en Inicio y cómo se ve la app.';
      const c = s.cards, tg = (k) => () => set({ cards: { ...c, [k]: !c[k] } }), A = 'var(--ac)';
      sheetItems = [
        { name: 'Lo urgente', sub: 'tarjeta grande arriba', mark: c.urgente ? '✓' : '', pick: tg('urgente'), color: A },
        { name: 'Próximos 7 días', sub: 'el pedazo de calendario', mark: c.semana ? '✓' : '', pick: tg('semana'), color: A },
        { name: 'Cuenta regresiva', sub: 'faltan N días', mark: c.cuenta ? '✓' : '', pick: tg('cuenta'), color: A },
        { name: 'María en breve', sub: 'cómo va y lo siguiente', mark: c.maria ? '✓' : '', pick: tg('maria'), color: A },
        { name: 'Dinero en breve', sub: 'cuánto hay y cuánto pagas', mark: c.dinero ? '✓' : '', pick: tg('dinero'), color: A },
        { name: 'Texto grande', sub: 'todo más grande y fácil de tocar', mark: s.grande ? '✓' : '', pick: () => set({ grande: !s.grande }), color: 'transparent' },
        { name: 'Tema: ' + tema, sub: 'toca para cambiar a ' + (dark ? 'claro' : 'oscuro'), mark: '', pick: () => set({ temaLocal: dark ? 'Claro' : 'Oscuro' }), color: 'transparent' },
        { name: 'Color: ' + acento, sub: 'toca para probar otro', mark: '', pick: () => { const o = ['Índigo', 'Verde', 'Coral', 'Grafito']; set({ acentoLocal: o[(o.indexOf(acento) + 1) % 4] }); }, color: 'transparent' },
        { name: 'Configuración', sub: 'copiar el enlace de la app, respaldo de tus datos, historial', mark: '›', pick: () => set({ sheet: 'config' }), color: 'transparent' }
      ];
    }
    if (s.sheet === 'config') {
      sheetTitle = 'Configuración'; sheetHint = 'El enlace abre la app en cualquier teléfono o computadora, pero tus datos no viajan con él: viven solo en este teléfono. Para tenerlos en otro aparato, guarda tus datos en un archivo aquí y cárgalo allá.';
      sheetItems = [
        { name: s.linkCopiado ? 'Enlace copiado ✓' : 'Copiar el enlace de la app', sub: APP_URL + ' · para pegarlo en WhatsApp, notas o tu correo', mark: '⧉', pick: () => {
          const ok = () => { set({ linkCopiado: true, toast: { id: Date.now(), msg: 'Enlace copiado. Ya lo puedes pegar donde quieras.', prev: {} } }); setTimeout(() => this.setState({ linkCopiado: false }), 3000); };
          const manual = () => set({ toast: { id: Date.now(), msg: 'No se pudo copiar solo. Mantén presionado este enlace para copiarlo: ' + APP_URL, prev: {} } });
          try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(APP_URL).then(ok, manual); else manual(); } catch (e) { manual(); }
        }, color: 'transparent' },
        { name: 'Historial de cambios', sub: 'cada cambio guarda un respaldo; puedes volver atrás', mark: '›', pick: () => { set({ sheet: 'hist' }); if (this.props.cargarRespaldos) this.props.cargarRespaldos(); }, color: 'transparent' },
        { name: 'Guardar mis datos en un archivo', sub: 'para guardarlo en Drive, WhatsApp o tu correo', mark: '↓', pick: () => this.props.exportar && this.props.exportar(), color: 'transparent' },
        { name: 'Cargar un archivo de datos', sub: 'un respaldo o un paquete de pendientes; antes se guarda lo de ahora', mark: '↑', pick: () => this.props.importar && this.props.importar(), color: 'transparent' },
        { name: 'Versión de la app', sub: (this.props.version || '') + ' · los datos viven solo en este teléfono', mark: '', pick: () => {}, color: 'transparent' }
      ];
    }
    if (s.sheet === 'hist') {
      const fT = (iso) => { const d = new Date(iso); const dia = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return (ISO(dia) === TISO ? 'hoy' : fD(dia)) + ' a las ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
      const rs = s.resp || [];
      sheetTitle = 'Historial de cambios'; sheetHint = 'Antes de cada cambio se guarda un respaldo en este teléfono (los últimos 80). Toca uno para regresar a como estaba justo antes de ese cambio; lo de ahora también queda guardado.' + (rs.length ? ' Último respaldo: ' + fT(rs[0].t) + '.' : ' Todavía no hay cambios.');
      sheetItems = rs.map((r) => ({ name: r.msg, sub: 'regresar a antes de esto · ' + fT(r.t), mark: '↺', pick: () => this.props.restaurar && this.props.restaurar(r.id, r.msg), color: 'var(--ac)' }));
    }
    if (s.sheet === 'info') {
      sheetTitle = s.info; sheetHint = 'Qué va a tener este apartado. Se llena en una de las siguientes fases.';
      sheetItems = (INFO[s.info] || []).map((x) => ({ name: x, sub: '', mark: '', pick: () => {}, color: COLORS['María'] }));
    }
    const addFiles = (e) => { const fl = Array.from((e.target && e.target.files) || []).map((f) => f.name); if (fl.length) set({ files: [...s.files, ...fl] }); };

    // ---- reportes (hoja "rep") ----
    const R = (k, v, o) => ({ k, v: v == null ? '' : v, sub: '', c: 'inherit', dot: 'transparent', go: () => {}, chev: '', ...(o || {}) });
    const SEC = (name, rows, o) => ({ name, rows, total: '', c: 'inherit', ...(o || {}) });
    const itemById = (id) => s.items.find((x) => x.id === id);
    const goIt = (id) => { const it = itemById(id); return it ? openDet(it, nextOcc(it) || P0(it.start)) : () => {}; };
    let rep = { kicker: '', title: '', hasBig: false, big: '', bigC: 'inherit', sub: '', secs: [], notes: [], actions: [] };
    const RK = s.sheet === 'rep' && s.rep ? s.rep.kind : null;
    const tdcSec = () => {
      const msi = ACT.filter((it) => it.msi || (it.paga === 'Tarjeta' && it.kind === 'periodo'));
      const pedidos = s.gastos.filter((g) => g.tipo === 'mover' && g.de === 'Tarjeta');
      return [
        SEC('Tarjeta de crédito', [
          R(s.tdc < -0.005 ? 'Saldo a favor' : 'Lo que debes', fmt(Math.abs(s.tdc)), { c: s.tdc > 0.005 ? WARN : OK, dot: COLORS.Dinero, go: goCuenta('Tarjeta'), chev: '›' }),
          R('Límite', fmt(LIMITE)), R('Libre para usar', fmt(LIMITE - s.tdc)),
          R('Compras a meses nuevas', fmt(MSI0), { sub: MSI0 > 0.005 ? 'se cobran solas mes con mes' : 'ninguna todavía' }),
          R('Corte', C.corteTxt, { sub: itemById(IDS.corte) ? cdOf(itemById(IDS.corte)) : '', go: goIt(IDS.corte), chev: '›' }),
          R('Fecha límite de pago', C.pagoTxt, { go: goIt(IDS.pagoTdc), chev: '›' }),
          R('Anualidad', C.anualidad, { sub: C.anualidadSub }),
          R('Si pagas tarde', C.tardio, { sub: C.tardioSub })
        ]),
        SEC('Compras a meses en la tarjeta', (C.seguroTxt ? [R('Seguro de la moto', 'ya contado', { sub: C.seguroTxt, dot: COLORS.Moto, go: goIt(IDS.seguro), chev: '›' })] : []).concat(itemById(IDS.renov) ? [R('Renovación del seguro', cdOf(itemById(IDS.renov)), { sub: 'se cobra sola en la tarjeta si no la cancelas', c: WARN, dot: COLORS.Moto, go: goIt(IDS.renov), chev: '›' })] : []).concat(msi.filter((it) => it.id !== IDS.seguro).map((it) => R(it.title, fmt(num(it.monto)) + '/mes', { sub: cdOf(it) + ' · ' + ruleTxt(it).split(' · ').slice(-1)[0], dot: colorOf(it), go: openDet(it, nextOcc(it)), chev: '›' })))),
        SEC('Lo que le has pedido a la tarjeta', pedidos.length ? pedidos.map((g) => R(fmt(g.monto) + ' a ' + g.a, g.comision ? '+' + fmt(g.comision) : 'sin comisión', { sub: whenOf(g) + (g.tasa ? ' · interés ' + g.tasa + '% anual' : ' · interés sin anotar'), c: WARN, go: openRep('mov', g.id), chev: '›' })) : [R('Nada todavía', '', { sub: 'Cuando le pidas, aquí verás la comisión y el interés de cada vez' })])
      ];
    };
    if (RK === 'hay') {
      const rows = [], ini = s.inicial || { fecha: TISO, cuentas: s.cuentas };
      rows.push(R('Así empezaste', fmt(hayOf(ini.cuentas)), { sub: 'cuando empezaste a usar la app · ' + fD(P0(ini.fecha)), dot: 'var(--mut)' }));
      s.gastos.slice().reverse().forEach((g) => { const d = (g.ef || []).filter((e) => HAYK.includes(e.k)).reduce((a, e) => a + e.b - e.a, 0); if (Math.abs(d) < 0.005) return; rows.push(R(g.concepto, (d > 0 ? '+' : '−') + fmt(Math.abs(d)), { sub: movView(g).meta, c: d > 0 ? OK : RED, dot: d > 0 ? OK : RED, go: openRep('mov', g.id), chev: '›' })); });
      rows.push(R('Hoy tienes', fmt(hay), { c: 'var(--ac)', dot: 'var(--ac)' }));
      rep = { ...rep, kicker: 'Dinero · reporte', title: 'Cuánto hay', hasBig: true, big: fmt(hay), sub: 'Débito + efectivo + dinero reunido + dinero de María. El dinero guardado va aparte.',
        secs: [SEC('Dónde está', HAYK.map((k) => R(k, fmt(s.cuentas[k] || 0), { dot: 'var(--ac)', go: goCuenta(k), chev: '›' })).concat([R('Dinero guardado', fmt(s.cuentas['Dinero guardado'] || 0), { sub: 'aparte, no se suma', c: 'var(--mut)', go: goCuenta('Dinero guardado'), chev: '›' })])), SEC('De dónde viene cada centavo', rows)],
        notes: s.gastos.length ? ['Cada renglón es un movimiento que cambió lo que tienes. Los pasos entre tus cuentas no aparecen porque no cambian el total.'] : ['Todavía no registras movimientos: tienes lo mismo con lo que empezaste.'] };
    }
    if (RK === '30') {
      const sec = (pred, sign, c) => occList(TODAY, T30, pred).map((o) => R(o.it.title, sign + fmt(num(o.it.monto)), { sub: whenTxt(o.d) + (o.it.dinero === 'ingreso' ? ' · llega a ' + (o.it.a || 'Débito') : o.it.paga ? ' · con ' + ctaName(o.it.paga).toLowerCase() : ' · falta decir con qué se paga'), c, dot: colorOf(o.it), go: openDet(o.it, o.d), chev: '›' }));
      const qued = hay - sale30 + entra30;
      rep = { ...rep, kicker: 'Dinero · reporte', title: 'Próximos 30 días', hasBig: true, big: fmt0(qued), bigC: qued < 0 ? RED : 'inherit', sub: 'Lo que tendrías el ' + fD(T30) + ' si pasa todo lo programado. Hoy tienes ' + fmt0(hay) + '.',
        secs: [SEC('Lo que vas a pagar', sec(esPagoSale, '−', RED), { total: '−' + fmt0(sale30), c: RED }), SEC('Lo que vas a recibir', sec((it) => it.dinero === 'ingreso', '+', OK), { total: '+' + fmt0(entra30), c: OK }), SEC('Se carga a tu tarjeta', sec(esCargoTdc, '', WARN), { total: fmt0(tdc30), c: WARN })].filter((x) => x.rows.length),
        notes: ['Los cargos a la tarjeta no salen hoy: suben lo que debes y se pagan con el pago del día 9.'].concat(sale30 > hay ? ['Ojo: lo que vas a pagar es más de lo que tienes hoy.'] : []).concat(sinCuenta.length ? [sinCuenta.length + ' pagos no dicen con qué se pagan. Ábrelos y elige la cuenta.'] : []) };
    }
    if (RK === 'deuda' || RK === 'tdc') {
      const motoSec = SEC('Moto', [
        R('Lo que debes', fmt(s.moto), { c: WARN, dot: COLORS.Moto }),
        R('Recibos pagados', s.recibo + ' de ' + C.motoTotal, { go: openRep('recibos'), chev: '›' }),
        R('Por quincena', fmt(s.reciboMonto), { sub: C.motoDias, go: goIt(IDS.motoRecibo), chev: '›' }),
        R('Tasa', C.motoTasa), R('Termina', C.motoFin),
        R('Seguro', 'pagado', { sub: 'con la tarjeta, a meses · ya está en lo que debes', go: goIt(IDS.seguro), chev: '›' }),
        R('Cancelar la renovación', itemById(IDS.cancelaSeg) ? cdOf(itemById(IDS.cancelaSeg)) : '', { sub: C.cancelarTxt, c: WARN, go: goIt(IDS.cancelaSeg), chev: '›' })
      ]);
      rep = RK === 'tdc' ? { ...rep, kicker: 'Cuentas · detalles', title: 'Tarjeta de crédito', hasBig: true, big: fmt(Math.abs(s.tdc)), bigC: s.tdc > 0.005 ? WARN : OK, sub: debeTxt(s.tdc).replace(/^./, (x) => x.toUpperCase()) + ' · libre ' + fmt0(LIMITE - s.tdc), secs: tdcSec(), notes: ['IVA de 16% sobre la anualidad y la penalización. Confírmalo con tu estado de cuenta.'] }
        : { ...rep, kicker: 'Dinero · reporte', title: 'Deuda total', hasBig: true, big: fmt(Math.max(0, s.tdc) + s.moto), bigC: WARN, sub: 'Tarjeta (' + fmt0(Math.max(0, s.tdc)) + ') + moto (' + fmt0(s.moto) + ').', secs: tdcSec().concat([motoSec]), notes: ['Esto lo consultas de vez en cuando. Lo del día a día está en "Cuánto hay" y "Próximos 30 días".'] };
    }
    if (RK === 'mes') {
      const prom = (it) => occ(it, TODAY, addD(TODAY, 364)).length * num(it.monto) / 12;
      const rep2 = (pred, sign, c) => moneyItems.filter((it) => it.kind === 'repite' && pred(it)).map((it) => R(it.title, sign + fmt0(prom(it)) + '/mes', { sub: ruleTxt(it).split(' · ')[0] + (it.paga ? ' · ' + ctaName(it.paga).toLowerCase() : ''), c, dot: colorOf(it), go: openDet(it, nextOcc(it)), chev: '›' }));
      const mm = []; for (let i = 0; i < 6; i++) { const a = i === 0 ? TODAY : new Date(TODAY.getFullYear(), TODAY.getMonth() + i, 1), b = new Date(TODAY.getFullYear(), TODAY.getMonth() + i + 1, 0); const sa = sumW(a, b, esPagoSale), en = sumW(a, b, (it) => it.dinero === 'ingreso'), tc = sumW(a, b, esCargoTdc); mm.push(R((i === 0 ? 'Lo que queda de ' + MESL[a.getMonth()] : MESL[a.getMonth()].replace(/^./, (x) => x.toUpperCase())) + (a.getMonth() === 0 ? ' ' + a.getFullYear() : ''), signo(en - sa), { sub: 'pagas ' + fmt0(sa) + ' · recibes ' + fmt0(en) + (tc ? ' · a la tarjeta ' + fmt0(tc) : ''), c: en - sa < 0 ? RED : OK })); }
      const pSale = moneyItems.filter((it) => it.kind === 'repite' && esPagoSale(it)).reduce((a, it) => a + prom(it), 0), pEntra = moneyItems.filter((it) => it.kind === 'repite' && it.dinero === 'ingreso').reduce((a, it) => a + prom(it), 0);
      rep = { ...rep, kicker: 'Dinero · reporte', title: 'Lo que pasa cada mes', hasBig: true, big: signo(pEntra - pSale) + ' al mes', bigC: pEntra - pSale < 0 ? RED : OK, sub: 'Promedio de lo que entra menos lo que sale, sin contar los cargos a la tarjeta.',
        secs: [SEC('Mes por mes', mm), SEC('Pagos que se repiten', rep2(esPagoSale, '−', RED)), SEC('Ingresos que se repiten', rep2((it) => it.dinero === 'ingreso', '+', OK)), SEC('Cargos fijos a tu tarjeta', rep2(esCargoTdc, '', WARN))].filter((x) => x.rows.length) };
    }
    if (RK === 'mov') {
      const g = s.gastos.find((x) => x.id === s.rep.id);
      if (g) {
        const v = movView(g), d = P0(g.fecha || TISO), pedir = g.tipo === 'mover' && g.de === 'Tarjeta', es = g.estrId ? estrById(g.estrId) : null;
        const det = [R('Tipo', pedir ? 'Pedir a la tarjeta' : TIPON[g.tipo]), R('Fecha', DN[d.getDay()] + ' ' + fD(d) + (g.hora ? ' · ' + g.hora : ''))];
        if (g.de && g.tipo !== 'ajuste') det.push(R('Sale de', ctaName(g.de) + (g.medio ? ' (' + g.medio.toLowerCase() + ')' : ''), { go: goCuenta(g.de), chev: '›' }));
        if (g.a) det.push(R(g.tipo === 'pago' ? 'Abona a' : g.tipo === 'ajuste' ? 'Cuenta' : 'Llega a', g.a === 'Moto' ? 'Moto' : ctaName(g.a), { go: g.a === 'Moto' ? () => goSub('ap', 'Moto')() : goCuenta(g.a), chev: '›' }));
        if (g.tipo === 'ajuste') { const fav = ajFavor(g), cr = g.de === 'Tarjeta'; det.push(R('Resultado', fav ? 'A favor' : 'En contra', { c: fav ? OK : RED })); if (g.antes !== undefined) { det.push(R(cr ? 'Debías según la app' : 'Tenías según la app', fmt(g.antes))); det.push(R(cr ? 'Debes según el banco' : 'Tienes según el banco', fmt(g.despues))); } det.push(R('Motivo', g.motivo || 'sin anotar')); }
        if (g.origen) det.push(R('De dónde vino', g.origen));
        if (g.frente) det.push(R('Para', g.frente));
        if (pedir) { det.push(R('Comisión', g.comision ? fmt(g.comision) : 'sin anotar', { c: WARN })); det.push(R('Interés anual', g.tasa ? g.tasa + '%' : 'sin anotar', { sub: g.tasa ? 'aprox. ' + fmt(g.monto * g.tasa / 100 / 12) + ' al mes mientras no lo pagues' : 'anótalo para saber cuánto te cuesta' })); }
        if (g.files && g.files.length) det.push(R('Ticket', g.files.join(', ')));
        if (es) det.push(R('Viene de la estrategia', es.nombre, { go: openRep('estr', es.id), chev: '›' }));
        const mmG = mesesDe(g); if (mmG) det.push(R('A meses', mmG.n + ' meses de ' + fmt(mmG.mens)));
        if (esCompraTdc(g) && hayTF) det.push(R('Entra en el', corteTxtK(corteK(P0(g.fecha || TISO)) + (g.corteAj || 0))));
        rep = { ...rep, kicker: 'Movimiento · ' + (pedir ? 'deuda nueva' : TIPON[g.tipo].toLowerCase()), title: g.concepto, hasBig: true, big: v.montoTxt, bigC: v.color, sub: v.meta,
          secs: [SEC('Detalles', det), SEC('Qué cambió', (g.ef || []).map((e) => { const r = efRow(e); return R(r.k, r.a + ' → ' + r.b, { c: r.c, dot: r.c }); }))].filter((x) => x.rows.length), notes: g.nota ? [g.nota] : [], actions: esCompraTdc(g) ? [{ name: 'Acomodar en su corte (fecha, meses o corte)', cls: 'btn2', go: openCc(g) }] : [] };
      } else rep = { ...rep, title: 'Movimiento', notes: ['Este movimiento ya no existe (lo deshiciste).'] };
    }
    if (RK === 'recibos') {
      const rows = s.recibos.map((r) => R('Recibo ' + r.n, fmt(r.monto), { sub: fD(P0(r.fecha)) + ' · con ' + r.de.toLowerCase(), c: OK, dot: COLORS.Moto })).concat(C.motoPrevios ? [R('Recibos 1 a ' + C.motoPrevios, 'pagados', { sub: 'antes de usar la app', c: 'var(--mut)' })] : []);
      rep = { ...rep, kicker: 'Moto', title: 'Recibos pagados', hasBig: true, big: s.recibo + ' de ' + C.motoTotal, sub: 'Te faltan ' + (C.motoTotal - s.recibo) + ' · cada uno ' + fmt(s.reciboMonto) + ' (lo puedes cambiar al pagar)', secs: [SEC('Historial', rows)], actions: [{ name: 'Pagar recibo ' + (s.recibo + 1), cls: 'btn', go: openMf('pago', { deuda: 'Moto', de: 'Débito' }) }] };
    }
    if (RK === 'estr') {
      const e = estrById(s.rep.id);
      if (e) {
        const isG = e.estado === 'guardada', ev = isG ? evalEstr(e.steps) : null, m = isG ? mOf(ev) : e.m;
        const pasos = e.steps.map((st, i) => { const x = ev ? ev.r.res[i] : null; return R((i + 1) + '. ' + descStep(st), x && !x.ok ? 'no alcanza' : '', { sub: x && !x.ok ? x.err : '', c: x && !x.ok ? RED : 'inherit', dot: TIPOS[st.tipo][2] }); });
        const camb = (isG ? diffSt({ cu: s.cuentas, tdc: s.tdc, msi: MSI0, moto: s.moto }, { cu: ev.r.st.cuentas, tdc: ev.r.st.tdc, msi: ev.r.st.tdcMsi, moto: ev.r.st.moto }) : (e.cambios || [])).map((c) => { const r = efRow(c); return R(r.k, r.a + ' → ' + r.b, { c: r.c, dot: r.c }); });
        const mesRows = isG ? mesesOf(ev, 6).map((x) => R(x.mes, x.neto, { sub: x.ev.map((y) => y.t).join(' · '), c: x.c })) : [];
        const acts = isG ? [{ name: 'Aplicar esta', cls: 'btn', go: () => aplicarSteps(e.steps, e.nombre, e) }, { name: 'Ajustar en el simulador', cls: 'btn2', go: ajustarEstr(e) }, { name: 'Descartar', cls: 'btn2', go: () => act({ estrategias: s.estrategias.map((y) => y.id === e.id ? { ...y, estado: 'descartada' } : y), sheet: null }, 'Descartada: ' + e.nombre + '. Sigue en el historial.') }]
          : e.estado === 'descartada' ? [{ name: 'Volver a guardadas', cls: 'btn2', go: () => act({ estrategias: s.estrategias.map((y) => y.id === e.id ? { ...y, estado: 'guardada' } : y), sheet: null }, 'De vuelta en guardadas: ' + e.nombre) }, { name: 'Ajustar en el simulador', cls: 'btn2', go: ajustarEstr(e) }]
          : (canRevert(e) ? [{ name: 'Regresar a como estaba', cls: 'btn2', go: revertir(e) }] : []).concat([{ name: 'Ajustar (crea una nueva)', cls: 'btn2', go: ajustarEstr(e) }]);
        rep = { ...rep, kicker: 'Estrategia · ' + ESTADO[e.estado].toLowerCase(), title: e.nombre, hasBig: true, big: 'Te queda ' + fmt0(m.tienes), sub: 'Debes ' + fmt0(m.debes) + ' · crédito libre ' + fmt0(m.libre) + (m.intereses > 0.5 ? ' · te cuesta ' + fmt0(m.intereses) + ' extra' : '') + (Math.abs(m.extraMes) > 0.5 ? ' · ' + signo(m.extraMes) + ' al mes' : ''),
          secs: [SEC('Pasos, en orden', pasos), SEC(isG ? 'Qué cambiaría hoy' : 'Qué cambió al aplicarla (' + fD(P0(e.aplicada)) + ')', camb), SEC('Después, cada mes', mesRows)].filter((x) => x.rows.length), actions: acts,
          notes: isG ? ['Los números se calculan con lo que tienes hoy, así puedes compararla con las demás.'] : e.estado === 'aplicada' && !canRevert(e) ? ['Para regresar, ya registraste otros movimientos después. Usa "Ajustar" para armar una nueva a partir de esta.'] : [] };
      } else rep = { ...rep, title: 'Estrategia', notes: ['Esta estrategia ya no existe.'] };
    }
    rep.hasActions = rep.actions.length > 0;

    const CONF = []; const CC = ['#079455', '#444CE7', '#C11574', '#FDB022', '#6938EF', '#0E9384', '#F04438', '#1570EF']; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = 90 + (i % 3) * 30; CONF.push({ color: CC[i % 8], dx: Math.round(Math.cos(a) * rr) + 'px', dy: Math.round(Math.sin(a) * rr * 0.8 - 10) + 'px', rot: (i * 67 % 360) + 'deg', delay: (i % 4) * 0.04 + 's' }); }
    const hoyTxt = DN[TODAY.getDay()].replace(/^./, (x) => x.toUpperCase()) + ' ' + TODAY.getDate() + ' de ' + MESL[TODAY.getMonth()];
    const nUrg = urg && !urgDone ? 1 : 0;
    const saludo = (nUrg ? 'Hoy tienes 1 cosa urgente' : 'Hoy no hay nada urgente') + ' y ' + wkAll.length + ' en los próximos 7 días.';

    const DIN_TABS = ['dinero', 'estr', 'sim', 'movs', 'cuentas', 'cuenta'];
    const hayDesglose = HAYK.filter((k) => Math.abs(s.cuentas[k] || 0) > 0.004).map((k) => ({ 'Débito': 'débito', 'Efectivo': 'efectivo', 'Dinero reunido': 'reunido', 'Dinero de María': 'de María' })[k] + ' ' + fmt0(s.cuentas[k])).join(' · ') + ((s.cuentas['Dinero guardado'] || 0) > 0.004 ? ' · guardado aparte ' + fmt0(s.cuentas['Dinero guardado']) : '');

    const solInc = s.items.find((x) => x.activo !== false && esSolInc(x) && !etapaDe(x).listo);
    const urgEsInc = !!(urg && deIncap(urg));
    const quedan = cubreHasta ? dd(TODAY, cubreHasta) : null;
    const tarjetaInc = {
      hasCardInc: INCS.length > 0 || !!solInc || (urgEsInc && !urgDone),
      cardUrgente: s.cards.urgente && !!urg && !urgEsInc,
      ci: {
        num: quedan != null ? String(quedan) : '!', numTxt: quedan != null ? (quedan === 1 ? 'día' : 'días') : '',
        color: urgEsInc && !urgDone && quedan == null ? RED : incEstado.color, titulo: incEstado.titulo, sub: incEstado.sub,
        hasNota: !!(solInc || (urgEsInc && !urgDone)), nota: solInc ? 'Solicitud abierta: falta que te la den' : urgEsInc && !urgDone ? urg.title : '',
        pedir: solInc ? openDet(solInc, P0(solInc.start)) : () => incPedir(), pedirTxt: solInc ? 'Ver la solicitud' : 'Ir a pedirla',
        registrar: () => openInc(), ver: () => set(nav('citas'))
      }
    };

    // ---- pendientes y notas de cada frente ----
    const PTIPOS = ['Hacer', 'Llamar', 'Comprar', 'Nota'];
    const pn = { t: '', tipo: 'Hacer', para: '', ...(s.pn || {}) }, pnUp = (o) => set({ pn: { ...pn, ...o } });
    const frAqui = t === 'maria' ? 'María' : t === 'dinero' ? 'Dinero' : t === 'sub' && s.sub ? s.sub.name : null;
    const PEND = s.pend || [];
    const pendRow = (p, conFrente) => {
      const esNota = p.tipo === 'Nota', tarde = !!p.para && !p.hecho && P0(p.para) < TODAY;
      return { t: p.t, sub: [conFrente ? p.frente : '', p.tipo, p.para ? (tarde ? 'era para ' : 'para ') + whenTxt(P0(p.para)) : ''].filter(Boolean).join(' · '), c: tarde ? RED : 'var(--mut)',
        esNota, esTarea: !esNota, mark: p.hecho ? '✓' : '', deco: p.hecho ? 'line-through' : 'none', op: p.hecho ? 0.55 : 1, aria: (p.hecho ? 'Volver a pendiente: ' : 'Marcar como hecho: ') + p.t,
        marcar: () => act({ pend: PEND.map((x) => (x.id === p.id ? { ...x, hecho: !x.hecho } : x)) }, (p.hecho ? 'Pendiente otra vez: ' : 'Hecho: ') + p.t),
        quitar: () => act({ pend: PEND.filter((x) => x.id !== p.id) }, 'Quitado: ' + p.t + '. Puedes deshacerlo.') };
    };
    const orden = (a, b) => (!!a.hecho - !!b.hecho) || String(a.para || '9999').localeCompare(String(b.para || '9999')) || a.id - b.id;
    const delFrente = PEND.filter((p) => p.frente === frAqui).sort(orden);
    const abiertos = PEND.filter((p) => !p.hecho && p.tipo !== 'Nota').sort(orden);
    const porFrente = {
      hasCardPend: abiertos.length > 0, cardPend: abiertos.map((p) => pendRow(p, true)),
      pf2: {
        rows: delFrente.map((p) => pendRow(p, false)), has: delFrente.length > 0, t: pn.t, para: pn.para,
        setT: (e) => pnUp({ t: e.target.value }), setPara: (e) => pnUp({ para: e.target.value }),
        tipos: PTIPOS.map((name) => ({ name, on: pn.tipo === name ? 'on' : '', pick: () => pnUp({ tipo: name }) })),
        agregar: () => { const txt = String(pn.t || '').trim(); if (!txt) { toastErr('Escribe qué es.'); return; } act({ pend: [...PEND, { id: Date.now(), frente: frAqui, tipo: pn.tipo, t: txt, para: pn.tipo === 'Nota' ? '' : pn.para, hecho: false, f: TISO }], pn: { t: '', tipo: pn.tipo, para: '' } }, (pn.tipo === 'Nota' ? 'Nota guardada: ' : 'Anotado: ') + txt); }
      }
    };
    return {
      themeClass: (dark ? 'oscuro ' : 'claro ') + acMap[acento] + (s.grande ? ' grande' : ''),
      isInicio: t === 'inicio', isCal: t === 'cal', isDinero: t === 'dinero', isEstr: t === 'estr', isSim: t === 'sim', isCuentas: t === 'cuentas', isFrentes: t === 'frentes', isMaria: t === 'maria', isAnaquel: t === 'anaquel', isSub: t === 'sub' && !!sbRaw, isMovs: t === 'movs', isCuenta: t === 'cuenta',
      nInicio: t === 'inicio' ? 'on' : '', nCal: t === 'cal' ? 'on' : '', nDinero: DIN_TABS.includes(t) || (t === 'sub' && s.sub && s.sub.kind === 'ap') ? 'on' : '', nFrentes: t === 'frentes' || t === 'maria' || t === 'citas' || t === 'anaquel' || (t === 'sub' && s.sub && s.sub.kind === 'fr') ? 'on' : '',
      goInicio: () => set(nav('inicio')), goCal: () => set(nav('cal')), goDinero: () => set(nav('dinero')), goEstr: () => set(nav('estr')), goFrentes: () => set(nav('frentes')), goMaria: () => set(nav('maria')), goCitas: () => set(nav('citas')), goMoto: goSub('ap', 'Moto'), goMovs: () => set(nav('movs')),
      goAnaquel: () => set({ tab: 'anaquel', sheet: null, anaqBack: t === 'anaquel' ? s.anaqBack : t }),
      stop: (e) => { if (e && e.stopPropagation) e.stopPropagation(); }, closeAll: () => { const t = s.sheet === 'add' && s.an.text.trim() ? 'Todavía no se guarda. Lo que escribiste te espera al tocar +.' : s.sheet === 'det' && det.hasBorr ? 'La nota todavía no se guarda. Te espera en esa ficha.' : null; set(t ? { sheet: null, toast: { id: Date.now(), msg: t, prev: {} } } : { sheet: null }); },
      gl, hasCele: !!s.cele, cele: s.cele ? { hasBar: false, from: '0%', to: '0%', barLbl: '', ...s.cele } : { hasBar: false }, closeCele: () => set({ cele: null }),
      confeti: CONF,
      hasToast: !!s.toast, toastMsg: s.toast ? s.toast.msg : '', undo, closeToast: () => set({ toast: null }),
      hoyTxt, saludo, urgFrente: urg ? urg.frente + ' · ' + cdOf(urg).replace('es hoy', 'hoy') : '',
      mariaTitulo: C.maria.titulo, mariaDetalle: (nPorHacer || nSolic ? citasResumen + ' · ' : '') + (INCS.length ? ['Incapacidad: ' + incEstado.titulo.replace(/^./, (x) => x.toLowerCase())].concat(String(C.maria.detalle || '').split(' · ').filter((x) => x && !/incapacidad/i.test(x))).join(' · ') : C.maria.detalle), mariaColor: C.maria.color || 'var(--red)',
      masAdelante: (C.masAdelante || []).map((m) => ({ t: m.t, sub: m.sub, color: COLORS[m.frente] || '#667085', go: ['Paty', 'Moto', 'Ingresos'].includes(m.frente) ? goSub('ap', m.frente) : ['Casa', 'EXACER', 'Personal'].includes(m.frente) ? goSub('fr', m.frente) : m.frente === 'María' ? () => set(nav('maria')) : () => set(nav('dinero')) })),
      hasMasAdelante: (C.masAdelante || []).length > 0, masCount: (C.masAdelante || []).length, masEjemplo: (C.masAdelante || []).slice(0, 1).map((m) => m.t.toLowerCase()).join(''),
      showBienvenida: !!s.bienvenida, bvImportar: () => this.props.importar && this.props.importar(), bvBlanco: () => set({ bienvenida: false }),
      cardSemana: s.cards.semana, cardCuenta: s.cards.cuenta && cuentaReg.length > 0, cardMaria: s.cards.maria, cardDinero: s.cards.dinero,
      urgTitle: urg ? urg.title : '', urgSub: urg ? urg.nota : '', openUrg: urg ? openDet(urg, P0(urg.start)) : () => {}, urgOp: urgDone ? 0.6 : 1, urgDeco: urgDone ? 'line-through' : 'none', urgTag: urgDone ? 'HECHO' : 'URGENTE', urgTagColor: urgDone ? OK : RED,
      wk, wkList, wkHas: wkList.length > 0, wkHint, cuentaReg, mariaNext,
      bandeja, hasBandeja: bandeja.length > 0, bandejaCount: bandeja.length,
      showLater: s.showLater, toggleLater: () => set({ showLater: !s.showLater }), laterArrow: s.showLater ? '▴' : '▾',

      calTitle, calPrev: () => { const d = new Date(s.calY, s.calM - step, 1); set({ calY: d.getFullYear(), calM: d.getMonth() }); }, calNext: () => { const d = new Date(s.calY, s.calM + step, 1); set({ calY: d.getFullYear(), calM: d.getMonth() }); }, calHoy: () => set({ calY: TODAY.getFullYear(), calM: TODAY.getMonth(), sel: TISO }),
      calViews, isMesView: s.view === 'Mes', isAnioView: s.view === 'Año', isLineaView: s.view === 'Línea', isDinView: s.view === 'Dinero',
      openFilt: () => set({ sheet: 'filt' }), filtTxt: (nFilt ? (FRENTES.length - nFilt) + ' de ' + FRENTES.length + ' frentes' : 'todo') + (nPaus ? ' · ' + nPaus + ' pausadas' : ''),
      progHoy: () => openProg({ startMode: 'hoy' }), progDia: () => { const d = P0(s.sel); openProg({ startMode: s.sel === TISO ? 'hoy' : 'otra', start: s.sel, dias: [d.getDay()], diasMes: String(d.getDate()) }); },
      weeks, periodos, hasPeriodos: periodos.length > 0, dayItems, dayEmpty: dayItems.length === 0, dayHas: dayItems.length > 0, dayTitle,
      anio, tlRanges, tlMonths, tlRows, tlEmpty: tlRows.length === 0,
      cdTabs, cdHint, cdGroups, cdNone: cdGroups.length === 0,
      hasBorrador: !!BOR, bor: BOR ? { title: BOR.title, rule: ruleTxt(BOR) + (borEn && (BOR.kind !== 'repite' || endOf(BOR)) ? ' · ' + semTxt(dd(borSt, borEn) + 1) + ' · termina ' + DN[borEn.getDay()] + ' ' + fD(borEn) : ''), money: moneyTxt(BOR), hasMoney: !!moneyTxt(BOR) } : { hasMoney: false },
      borGuardar, borAjustar, borQuitar: () => set({ borrador: null }),

      showAdd: s.sheet === 'add', openAdd: () => set({ sheet: 'add', files: [], anAbre: !!s.an.text.trim() }), anBorr: !!s.anAbre && !!s.an.text.trim(), an, anText: (e) => set({ an: { ...an, text: e.target.value } }), anTipos, anFrentes, anTraslados, anEsSalida: an.tipo === 'Salida o cita', anGuardar, anFecha,
      files: s.files, hasFiles: s.files.length > 0, addFiles,
      showDet: s.sheet === 'det' && (!!detIt || (s.det && s.det.tram != null)), det, resOpts, resNo: s.res === 'No se pudo', resVolver: s.res === 'Regresar otro día', resDate: s.resDate, setResDate: (e) => set({ resDate: e.target.value }), guardarDet, borrarDet,
      ex, exFecha: (e) => set({ ex: { ...ex, fecha: e.target.value } }), exNota: (e) => set({ ex: { ...ex, nota: e.target.value } }), exAgregar,
      showProg: s.sheet === 'prog', pf, pfHead: pf.id != null ? 'Editar' : 'Programar o simular', pfTitle: pv('title'), pfStart: pv('start'), pfDiasMes: pv('diasMes'), pfDurN: pv('durN'), pfDurU: pv('durU'), pfEnd: pv('end'), pfHora: pv('hora'), pfHoras: pv('horas'), pfMonto: pv('monto'),
      pfKinds, pfFrentes, pfDesde, pfOtra: pf.startMode === 'otra', pfRepite: pf.kind === 'repite', pfCadas, pfSemana: pf.cada === 'semana', pfMes: pf.cada === 'mes', pfDias, pfNoUno: pf.kind !== 'uno', pfDurs, pfTiempo: pf.durMode === 'tiempo', pfHasta: pf.durMode === 'hasta',
      pfToggleCuenta: () => pset({ cuenta: !pf.cuenta }), pfCuentaTxt: pf.cuenta ? 'Sí' : 'No', pfCuentaAria: pf.cuenta ? 'true' : 'false', pfDineros, pfConDinero: pf.dinero !== 'ninguno',
      pfResumen: (pf.title || 'Esto') + ': ' + ruleTxt(pfItem).replace(/^./, (x) => x.toLowerCase()) + (pfEnd && pf.kind !== 'uno' ? ' · ' + semTxt(dd(P0(pf.start), pfEnd) + 1) : ''), pfMoney, pfHasMoney: !!pfMoney, pfNext: pfOcc.slice(0, 5).map(fD).join(', ') + (pfOcc.length > 5 ? '…' : ''), pfHasNext: pf.kind === 'repite' && pfOcc.length > 0, pfGuardar, pfSimular,
      pfEsGasto: pf.dinero === 'gasto', pfEsIngreso: pf.dinero === 'ingreso', pfPaga: pv('paga'), pfA: pv('a'), pfMedioShow: pf.paga === 'Tarjeta' || pf.paga === 'Débito',
      pfMedios: ['Física', 'Digital'].map((m) => ({ name: 'Tarjeta ' + m.toLowerCase(), on: pf.medio === m ? 'on' : '', pick: () => pset({ medio: m }) })),

      hayTxt: fmt0(hay), hayDesglose, sale30Txt: fmt0(sale30), entra30Txt: fmt0(entra30), tdc30Txt: fmt0(tdc30), prox30Txt, deudaTxt: fmt0(Math.max(0, s.tdc) + s.moto),
      repHay: openRep('hay'), rep30: openRep('30'), repDeuda: openRep('deuda'), repMes: openRep('mes'),
      estrTag, estrNombre, estrSub,
      apartados, sb, ctaGroups, ct, hasSinCuenta: sinCuenta.length > 0, sinCuentaTxt: sinCuenta.length + (sinCuenta.length === 1 ? ' pago fijo no dice' : ' pagos fijos no dicen') + ' con qué se pagan: ' + sinCuenta.map((it) => it.title).join(', ') + '.',
      asignarCuenta: () => { const it = sinCuenta[0]; if (it) set({ sheet: 'prog', pf: { ...PF0(), ...it, startMode: 'otra', monto: String(it.monto), dias: it.dias || [P0(it.start).getDay()] } }); },
      hasGastos: s.gastos.length > 0, noGastos: s.gastos.length === 0, movs5: s.gastos.slice(0, 5).map(movView),
      movFiltros, movList: movSel.map(movView), movNone: movSel.length === 0, movHas: movSel.length > 0,
      movEntro: fmt0(s.gastos.filter((g) => g.tipo === 'ingreso').reduce((a, g) => a + g.monto, 0)), movSalio: fmt0(s.gastos.filter((g) => g.tipo === 'gasto' || g.tipo === 'pago').reduce((a, g) => a - g.monto, 0)),
      openGasto: openMf('gasto'), openIngreso: openMf('ingreso'), openMover: openMf('mover'),
      mfEsTdc: mf.tipo === 'gasto' && mf.de === 'Tarjeta', mfEsMeses: mf.tipo === 'gasto' && mf.de === 'Tarjeta' && mf.forma === 'meses',
      mfFormas: [['contado', 'De una vez'], ['meses', 'A meses']].map(([k, name]) => ({ name, on: mf.forma === k ? 'on' : '', pick: () => mfUp({ forma: k }) })),
      mfMensTxt: mfMeses > 1 && num(mf.monto) > 0 ? 'Serían ' + fmt(Math.round(num(mf.monto) / mfMeses * 100) / 100) + ' al mes. Si el banco te dice otra cantidad (con intereses), escríbela.' : 'Escribe a cuántos meses.',
      mfCorteTxt: hayTF ? 'Entra en el ' + corteTxtK(corteK(P0(mf.fecha || TISO))) + (mf.forma === 'meses' && mfMeses > 1 ? ' (la primera mensualidad)' : '') + '.' : 'Pon tu día de corte y de pago en la tarjeta de crédito para saber en qué corte entra.',
      tf, tfSet, tfGuardar, showCc: s.sheet === 'cc' && !!ccG, cc, ccSet, ccFormas, ccAjs, ccGuardar, ccTitle: ccG ? ccG.concepto : '', ccMonto: ccG ? fmt(Math.abs(PFde(ccG))) : '', ccEsGasto: !!ccG && ccG.tipo === 'gasto', ccEsMeses: !!ccG && ccG.tipo === 'gasto' && cc.forma === 'meses',
      ccMensTxt: ccG && (parseInt(cc.meses, 10) || 0) > 1 ? 'Serían ' + fmt(Math.round(PFde(ccG) / parseInt(cc.meses, 10) * 100) / 100) + ' al mes. Si el banco te dice otra cantidad, escríbela.' : 'Escribe a cuántos meses.',
      ccCorteTxt: !ccG ? '' : hayTF ? 'Entra en el ' + corteTxtK(ccK) + ((cc.aj || 0) ? ' (la moviste a mano)' : '') + '.' : 'Pon tu día de corte y de pago en la tarjeta de crédito para acomodarla.',
      showMf: s.sheet === 'mf', mf, mfSet, mfTipos, mfTitle, mfHint, mfMontoLbl, mfBtn, mfNoAjuste: mf.tipo !== 'ajuste', mfEsAjuste: mf.tipo === 'ajuste', ajCta: ajCr ? 'Tarjeta de crédito' : ctaName(mf.de), ajHasDif: mf.tipo === 'ajuste' && !mfVacio && mfR.ok, ajTxt, ajColor: ajCero ? 'var(--mut)' : (ajFav ? OK : RED), ajMotivos,
      mfEsGasto: mf.tipo === 'gasto', mfEsIngreso: mf.tipo === 'ingreso', mfEsMover: mf.tipo === 'mover', mfEsPedir: mfPedir, mfEsPago: mf.tipo === 'pago', mfEsMoto: mf.tipo === 'pago' && mf.deuda === 'Moto',
      mfMedioShow: mf.tipo === 'gasto' && conMedio(mf.de), mfMedios, mfFrentes, mfOrigenes, mfDeudas, mfAtajos,
      mfEsTdcPago, mfPagoInfo, mfHasPagoInfo: !!mfPagoInfo, mfPagoDe, mfEdoTxt, mfEdoSet, mfEdoNoInt: String(mf.edoNoInt).trim() !== '' ? mf.edoNoInt : String(pNoInt), mfEdoMin: String(mf.edoMin).trim() !== '' ? mf.edoMin : String(pMin), mfEsRecibo: mf.tipo === 'pago' && mf.deuda === 'Moto' && mf.pagoK !== 'capital', mfEsCapital: mf.tipo === 'pago' && mf.deuda === 'Moto' && mf.pagoK === 'capital', mfMotoDebe: fmt(s.moto),
      mfToggleQuinc: () => mfUp({ quinc: !mf.quinc }), mfQuincTxt: mf.quinc ? 'Sí' : 'No', mfQuincAria: mf.quinc ? 'true' : 'false', mfQuincActual: fmt(s.reciboMonto),
      mfHasErr: !mfVacio && !mfR.ok, mfErr: mfR.err, mfHasEf: !mfVacio && mfR.ok && mfR.ef.length > 0, mfEf: mfR.ef.map((e) => mf.tipo === 'ajuste' ? { ...efRow(e), a: fmt(e.a), b: fmt(e.b), c: ajCero ? 'var(--mut)' : (ajFav ? OK : RED) } : efRow(e)), mfHasNota: !!mfR.nota, mfNota: mfR.nota, mfBtnOp: !mfVacio && mfR.ok ? 1 : 0.55, mfGuardar,
      showRep: s.sheet === 'rep', rep,

      hasActiva: !!activaE, noActiva: !activaE, activa, nuevaEstr, guardadas, hasGuardadas: guardadas.length > 0, histEstr, hasHistEstr: histEstr.length > 0,
      smNombre: sm.nombre, smNombreSet: (e) => setSm({ nombre: e.target.value }), smSteps, smEmpty: steps.length === 0, smEjemplo,
      smAddCompra: () => setSteps([...steps, newStep('compra')]), smAddPago: () => setSteps([...steps, newStep('pago')]), smAddIngreso: () => setSteps([...steps, newStep('ingreso')]), smAddMover: () => setSteps([...steps, newStep('mover')]),
      smKpis, smRows, smPasos, smMeses, smMesNone: smMeses.length === 0, smMesHas: smMeses.length > 0, smHasWarn: !!smWarn, smWarn, guardarEstr, aplicar,

      frentes: [
        { name: 'María', color: COLORS['María'], status: INCS.length ? incEstado.titulo.replace(/^./, (x) => x.toLowerCase()) : C.maria.status, open: () => set(nav('maria')) },
        { name: 'Dinero', color: COLORS.Dinero, status: 'corte de la tarjeta: ' + (corte ? cdOf(corte) : ''), open: () => set(nav('dinero')) },
        { name: 'Casa', color: COLORS.Casa, status: 'renta: ' + (renta ? cdOf(renta) : ''), open: goSub('fr', 'Casa') },
        { name: 'EXACER', color: COLORS.EXACER, status: 'por armar', open: goSub('fr', 'EXACER') },
        { name: 'Personal', color: COLORS.Personal, status: C.personal.status, open: goSub('fr', 'Personal') }
      ],
      tramites: TRAM.map((tr, i) => ({ ...tr, ...(INCS.length && /incapacidad/i.test(tr.name) ? { color: incEstado.color, next: incEstado.titulo + ' · ' + incEstado.sub } : {}), open: openTram(i) })), mariaSecs, progAmbulancia,
      hasFotoVer: !!s.fotoVer, fotoVer: s.fotoVer || '', cerrarFoto: () => set({ fotoVer: null }),
      showEg: s.sheet === 'elegir' && !!eg, egLista, hasEg: egLista.length > 0, noEg: egLista.length === 0, egFiltros, egTitulo, egVolver,
      showDj: s.sheet === 'dijeron' && !!djSol, dj, djOps, djSet, guardarDj, djTitulo: djSol ? djSol.title : '', djConFecha: dj.op === '1' || dj.op === '2', djFechaLbl: dj.op === '1' ? '¿Qué día vuelves?' : '¿Y qué día vuelves? (si te dijeron)', djConDoc: dj.op === '2', djConNota: dj.op !== '',
      djTip: dj.op === '0' ? (djPide === 'Incapacidad' ? 'La solicitud queda resuelta y te abro el registro de la incapacidad.' : 'Te abro la ' + djPide.toLowerCase() + ' para que pongas la fecha y la hora. La solicitud queda resuelta y lo que esperaba por ella, ahora espera a esto.') : dj.op === '1' ? 'La misma solicitud se mueve a ese día.' : dj.op === '2' ? 'El documento se agrega a los papeles que llevas.' : dj.op === '3' ? 'La solicitud se cierra y queda la nota.' : '', djHayTip: dj.op !== '',
      cadena, hasCadena: cadena.length > 0, citasResumen, incModos, incEsPedir: inc.modo === 'pedir', incEsTengo: inc.modo !== 'pedir', incPedir,
      cfPides, cfPapRapidos, cfEsSol: cf.tipo === 'Solicitud', cfNoSol: cf.tipo !== 'Solicitud',
      isCitas: t === 'citas', ambLista, hasAmbLista: ambLista.length > 0, citasSin, hasCitasSin: citasSin.length > 0, citasProx, citasPas, hasCitasProx: citasProx.length > 0, noCitasProx: citasProx.length === 0, hasCitasPas: citasPas.length > 0, citaFiltros, citaLugares, hasCitaLugares: citaLugares.length > 1,
      nuevaCita: () => openCita(), showCita: s.sheet === 'cita', cf, cfSet, cfTipos, cfTurnos, cfTraslados, cfFotos, hasCfFotos: cfFotos.length > 0, leerFoto, guardarCita, cfHead: cf.id != null ? 'Editar' : 'Nueva', cfBtn: cf.id != null ? 'Guardar cambios' : 'Guardar en el calendario',
      cfEsEstudio: cf.tipo === 'Estudio', cfEsTramite: cf.tipo === 'Trámite', listaUnidades, listaDeptos, listaMedicos,
      cfFechas, cfTieneFecha: !!cf.tieneFecha, cfRefs, cfEsFolio: cf.ref === 'Folio', cfEsTarjeton: cf.ref === 'Tarjetón', cfEstTipos, cfAmbTxt, cfHayAmbTxt: !!cfAmbTxt, cfVaMaria: !!cf.vaMaria, cfAmb: !!cf.amb,
      cfVaOpts: [['Sí va', true], ['No va', false]].map(([name, v]) => ({ name, on: !!cf.vaMaria === v ? 'on' : '', pick: () => cfUp({ vaMaria: v, ...(v ? {} : { amb: false }) }) })),
      cfAmbOpts: [['Sí, pedir ambulancia', true], ['No hace falta', false]].map(([name, v]) => ({ name, on: !!cf.amb === v ? 'on' : '', pick: () => cfUp({ amb: v, ...(v ? { traslado: 'Ambulancia' } : cf.traslado === 'Ambulancia' ? { traslado: '' } : {}) }) })),
      cfPara: cf.paraCita != null ? 'Va antes de: ' + ((itemDe(cf.paraCita) || {}).title || 'la cita') : cf.vieneDe != null ? 'Sigue después de: ' + ((itemDe(cf.vieneDe) || {}).title || 'la anterior') : '', cfHayPara: cf.paraCita != null || cf.vieneDe != null,
      ...tarjetaInc, ...porFrente,
      incEstado, incList, hasIncList: incList.length > 0, openInc, showInc: s.sheet === 'incap', inc, incSet, incResumen, incAviso, hasIncAviso: !!incAviso, guardarInc,
      inv: invSorted, invTop: invSorted.slice(0, 3), invCount: invC.length, bajosTxt, invGroups, invEmpty: invShown.length === 0, invEstados, invTipos,
      primero: primero || {}, hasPrimero: !!primero, invArch, hasInvArch: invArch.length > 0,
      anaqBack: () => set({ tab: anaqBackTab, sheet: null }), anaqBackLbl: ANB[anaqBackTab] || 'Atrás',
      showInsumo: s.sheet === 'insumo', openInsumo: () => set({ sheet: 'insumo', ni: NI0 }), ni, niTipos, niName: nv('name'), niQty: nv('qty'), niUso: nv('uso'), niUnidad: nv('unidad'), niObs: nv('obs'), guardarInsumo, quitarInsumo,
      niCuentas, niEnvases, niGastos, niEsNec: ni.gasto === 'necesita', niEsConteo: ni.gasto === 'conteo', niEsOjo: ni.gasto === 'ojo', niConCant: ni.gasto !== 'ojo', niMinH: nv('minH'), niMax24: nv('max24'), niMin: nv('min'), niJuntoC: nv('juntoC'), niJuntoId: nv('juntoId'),
      niOpc: ['½', '1', '1½', '2'].map((name) => { const v = name === '½' ? '0.5' : name === '1½' ? '1.5' : name, on = ni.opc.some((x) => num(x) === num(v)); return { name, on: on ? 'on' : '', pick: () => niUp({ opc: on ? ni.opc.filter((x) => num(x) !== num(v)) : [...ni.opc, v] }) }; }),
      niNiveles: NIVELES.map(([name]) => ({ name, on: ni.nivel === name ? 'on' : '', pick: () => niUp({ nivel: name }) })),
      niJuntos: s.inv.filter((x) => x.activo !== false && !x.porComprar && x.id !== ni.id).map((x) => ({ v: String(x.id), name: x.name + ' (' + (x.unidad || 'piezas') + ')' })), niDosis, niAddDosis: () => niUp({ dosis: [...ni.dosis, { h: '20:00', c: '1' }] }), niEsPaq: ni.cuenta === 'paq', niEsSoloPaq: ni.cuenta === 'solopaq', niNoSoloPaq: ni.cuenta !== 'solopaq', niEsHorario: ni.gasto === 'horario', niEsUso: ni.gasto === 'uso', niTotalTxt, hasNiTotal: !!niTotalTxt, niPaq: nv('paq'), niQtyP: nv('qtyP'), niBtnTxt: nv('btnTxt'),
      niQtyLbl: ni.cuenta === 'paq' ? (ni.unidad === 'piezas' ? 'Piezas' : ni.unidad.replace(/^./, (x) => x.toUpperCase())) + ' sueltas' : ni.cuenta === 'solopaq' ? 'Paquetes que hay' : 'Cuántos hay', niBtnLbl: ni.gasto === 'necesita' ? 'Qué dice el botón' : 'Qué dice el botón', niBtnPh2: /salbut|nebul/i.test(ni.name) ? 'Nebulicé' : 'Le di', niUsoLbl: ni.cuenta === 'solopaq' ? 'Paquetes al día (aprox.)' : 'Se usan al día (aprox.)', niEnvLbl: 'Cuántas ' + ni.unidad + ' trae cada ' + ni.envase, niEnvsLbl: plural(ni.envase, 2).replace(/^./, (x) => x.toUpperCase()) + (/a$/.test(ni.envase) ? ' completas' : ' completos'),
      niBtnOpts: [['Sí, con botón', true], ['No hace falta', false]].map(([name, v]) => ({ name, on: !!ni.btnUso === v ? 'on' : '', pick: () => niUp({ btnUso: v }) })), niBtnPh: /pa[ñn]al/i.test(ni.name) ? 'Cambié pañal' : 'Ej. Usé 1',
      porComprar, hasPorComprar: porComprar.length > 0, showPcx: s.sheet === 'pcx', openPcx: () => set({ sheet: 'pcx', pcx: null }), pcx, pcxTipos, pcxCuentas, pcxName: (e) => set({ pcx: { ...pcx, name: e.target.value } }), guardarPcx,
      tomasHoy, hasTomas: tomasHoy.length > 0, tomasResumen, todoDado, hasTomasPend: tomasPend.length > 0,
      hasContar: !!contar, contarV: contarVals(contar), cq, cqSet,
      niHead: ni.id != null ? (ni.porComprar ? 'Completar: ya lo compré' : 'Editar insumo') : 'Nuevo insumo', niBtn: ni.id != null ? 'Guardar cambios' : 'Agregar al anaquel', niEditing: ni.id != null,
      showPedido: s.sheet === 'pedido', openPedido: () => set({ sheet: 'pedido', showExport: false }), pedido, hasPedido: pedidoItems.length > 0, pedidoVacio: pedidoItems.length === 0, pedidoCount: pedidoItems.length,
      pedidoResumen: pedidoItems.map((a) => a.name).join(', '), pedidoOtros, hasPedidoOtros: pedidoOtros.length > 0, verTodoPed: !!s.verTodoPed, toggleVerTodo: () => set({ verTodoPed: !s.verTodoPed }), verTodoLbl: s.verTodoPed ? 'Ocultar lo demás' : 'Ver todo (' + pedidoOtros.length + ')',
      showLlego: s.sheet === 'llego', openLlego: () => set({ sheet: 'llego', ll: {} }), llegoLista, llN, guardarLlego, llBtn: llN ? 'Guardar lo que llegó (' + llN + ')' : 'Guardar lo que llegó',
      showGraf: s.sheet === 'graf', openGraf: () => set({ sheet: 'graf', grBar: null }), grVistas: [['Qué se acaba primero', 'dias'], ['Cuánto se gasta', 'gasto']].map(([name, v]) => ({ name, on: grVista === v ? 'on' : '', pick: () => set({ grVista: v }) })), grEsDias: grVista === 'dias', grEsGasto: grVista !== 'dias',
      grDias, hasGrDias: grDias.length > 0, grSin, hasGrSin: !!grSin, grBars, grTrend, grUnidad, hasGrSel: !!grSel, grSelName: grSel ? grSel.name : '',
      grItems: grItems.map((a) => ({ name: a.name, on: grSel && grSel.id === a.id ? 'on' : '', pick: () => set({ grItem: a.id, grBar: null }) })), grPers: ['Semana', 'Mes'].map((name) => ({ name: name === 'Semana' ? 'Por semana' : 'Por mes', on: grPer === name ? 'on' : '', pick: () => set({ grPer: name, grBar: null }) })),
      showExport: s.showExport, toggleExport: () => set({ showExport: !s.showExport }), exportLabel: s.showExport ? 'Ocultar lista' : 'Ver lista', exportTxt, copiarPedido, copiarLabel: s.copied ? 'Copiado ✓' : 'Copiar para WhatsApp',
      showBuscar: s.sheet === 'buscar', openBuscar: () => set({ sheet: 'buscar', q: '' }), q: s.q, setQ: (e) => set({ q: e.target.value }), qRes, qEmpty: !qn, qNone: !!qn && qRes.length === 0, qHas: qRes.length > 0,
      showSheetList: ['filt', 'custom', 'config', 'hist', 'info', 'paus'].includes(s.sheet), hasPaus: nPaus > 0, nPaus, openPaus: () => set({ sheet: 'paus' }), sheetTitle, sheetHint, sheetItems, sheetHasItems: sheetItems.length > 0,
      openCustom: () => set({ sheet: 'custom' }), openConfig: () => set({ sheet: 'config' })
    };
  }
}
