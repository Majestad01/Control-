// Motor de plantillas: lee el HTML de <template id="tpl"> (el mismo de la maqueta aprobada)
// y lo convierte en elementos de Preact con los valores de cada momento.
// Entiende {{ruta.al.valor}}, <sc-if value="{{…}}"> y <sc-for list="{{…}}" as="x">.
import { h } from '../vendor/preact.mjs';

const RX = /\{\{\s*([^}]+?)\s*\}\}/g;
const SOLO = /^\{\{\s*([^}]+?)\s*\}\}$/;
const TEXTO_CAMBIA = new Set(['input', 'textarea']);

function partes(str) {
  const out = []; let last = 0, m;
  RX.lastIndex = 0;
  while ((m = RX.exec(str))) {
    if (m.index > last) out.push(str.slice(last, m.index));
    out.push({ ruta: m[1] });
    last = m.index + m[0].length;
  }
  if (last < str.length) out.push(str.slice(last));
  return out;
}

function compilar(nodo) {
  if (nodo.nodeType === 3) {
    const t = nodo.nodeValue;
    if (!t.includes('{{')) return t.trim() === '' && t.includes('\n') ? null : t;
    return { texto: partes(t) };
  }
  if (nodo.nodeType !== 1) return null;
  const tag = nodo.tagName.toLowerCase();
  const hijos = Array.from(nodo.childNodes).map(compilar).filter((x) => x !== null);
  if (tag === 'sc-if') return { si: SOLO.exec(nodo.getAttribute('value') || '')?.[1] || 'false', hijos };
  if (tag === 'sc-for') return { cada: SOLO.exec(nodo.getAttribute('list') || '')?.[1] || '', como: nodo.getAttribute('as') || 'item', hijos };
  const attrs = [];
  for (const a of Array.from(nodo.attributes)) {
    let name = a.name;
    if (name.startsWith('hint-')) continue;
    if (name === 'onchange' && TEXTO_CAMBIA.has(tag) && nodo.getAttribute('type') !== 'file' && nodo.getAttribute('type') !== 'checkbox' && nodo.getAttribute('type') !== 'date' && nodo.getAttribute('type') !== 'time') {
      if (nodo.hasAttribute('oninput')) continue;
      name = 'oninput';
    }
    const solo = SOLO.exec(a.value);
    if (solo) attrs.push({ name, ruta: solo[1] });
    else if (a.value.includes('{{')) attrs.push({ name, partes: partes(a.value) });
    else attrs.push({ name, valor: a.value === '' && (name === 'multiple' || name === 'disabled' || name === 'checked') ? true : a.value });
  }
  return { tag, attrs, hijos };
}

function leer(ruta, alcance) {
  ruta = ruta.trim();
  if (ruta === 'true') return true;
  if (ruta === 'false') return false;
  const seg = ruta.split('.');
  let v;
  for (let i = alcance.length - 1; i >= 0; i--) {
    if (seg[0] in alcance[i]) { v = alcance[i][seg[0]]; break; }
  }
  for (let i = 1; i < seg.length && v != null; i++) v = v[seg[i]];
  return v;
}

const txt = (v) => (v == null || v === false ? '' : String(v));

function pintar(n, alcance, out) {
  if (typeof n === 'string') { out.push(n); return; }
  if (n.texto) { out.push(n.texto.map((p) => (typeof p === 'string' ? p : txt(leer(p.ruta, alcance)))).join('')); return; }
  if (n.si !== undefined) { if (leer(n.si, alcance)) n.hijos.forEach((c) => pintar(c, alcance, out)); return; }
  if (n.cada !== undefined) {
    const lista = leer(n.cada, alcance) || [];
    lista.forEach((item) => { const a = alcance.concat([{ [n.como]: item }]); n.hijos.forEach((c) => pintar(c, a, out)); });
    return;
  }
  const props = {};
  for (const a of n.attrs) {
    let v;
    if (a.ruta !== undefined) v = leer(a.ruta, alcance);
    else if (a.partes) v = a.partes.map((p) => (typeof p === 'string' ? p : txt(leer(p.ruta, alcance)))).join('');
    else v = a.valor;
    if (a.name.startsWith('on') && typeof v !== 'function') continue;
    if (v === undefined || v === null) continue;
    props[a.name] = v;
  }
  const hijos = [];
  n.hijos.forEach((c) => pintar(c, alcance, hijos));
  out.push(h(n.tag, props, ...hijos));
}

export function crearPlantilla(template) {
  const raiz = Array.from(template.content.childNodes).map(compilar).filter((x) => x !== null && typeof x !== 'string');
  return (valores) => { const out = []; raiz.forEach((n) => pintar(n, [valores], out)); return out.length === 1 ? out[0] : h('div', null, ...out); };
}
