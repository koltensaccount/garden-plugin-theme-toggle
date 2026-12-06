const { parseHTML } = require('linkedom');
const { document } = parseHTML('<html><body></body></html>');
const SVG_NS = 'http://www.w3.org/2000/svg';
let dark = false;
const palette = () => ({
  '--text-normal': dark ? '#eeeeee' : '#202124',
  '--text-muted': dark ? '#a8adb5' : '#62676e',
  '--background-primary': dark ? '#202124' : '#ffffff',
  '--background-modifier-border': dark ? '#565b63' : '#c4c9d0',
  '--font-text': 'Noto Sans',
});
function resolve(value) {
  let result = String(value || '');
  for (let n = 0; n < 8 && result.includes('var('); n++) {
    let idx = result.indexOf('var(');
    let out = '';
    let cursor = 0;
    while (idx !== -1) {
      out += result.slice(cursor, idx);
      let depth = 0;
      let end = -1;
      for (let i = idx + 3; i < result.length; i++) {
        if (result[i] === '(') depth++;
        else if (result[i] === ')') {
          depth--;
          if (depth === 0) { end = i; break; }
        }
      }
      if (end === -1) {
        out += result.slice(idx);
        cursor = result.length;
        break;
      }
      const inner = result.slice(idx + 4, end).trim();
      const comma = inner.indexOf(',');
      const key = (comma === -1 ? inner : inner.slice(0, comma)).trim();
      const fallback = comma === -1 ? '' : inner.slice(comma + 1).trim();
      out += palette()[key] || fallback || '#808080';
      cursor = end + 1;
      idx = result.indexOf('var(', cursor);
    }
    out += result.slice(cursor);
    if (out === result) break;
    result = out;
  }
  return result;
}
function decorate(el, options = {}) {
  if (options.cls) el.setAttribute('class', options.cls);
  for (const [key, value] of Object.entries(options.attr || {})) el.setAttribute(key, value);
  el.setCssProps = props => { for (const [key, value] of Object.entries(props)) el.style.setProperty(key, value); };
  el.createDiv = opts => el.appendChild(createDiv(opts));
  if (el.localName === 'canvas') {
    // The upstream SVG export path only uses its canvas to validate font names.
    el.getContext = () => ({ font: '10px sans-serif' });
  }
  return el;
}
decorate(document.body);
const activeDocument = document;
const createSvg = (tag, opts) => decorate(document.createElementNS(SVG_NS, tag), opts);
function createEl(tag, opts) { return decorate(document.createElement(tag), opts); }
function createDiv(opts) { return createEl('div', opts); }
const getComputedStyle = el => ({
  getPropertyValue: key => palette()[key] || '',
  get color() { return resolve(el.style?.getPropertyValue('--etz-probe') || palette()['--text-normal']); },
});
const window = { devicePixelRatio: 1 };
const setDark = value => { dark = value; };
export { activeDocument, createSvg, createEl, createDiv, getComputedStyle, window, resolve, setDark };
