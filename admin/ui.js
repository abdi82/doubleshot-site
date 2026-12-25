// Small building blocks for the admin page.
const names = new Intl.DisplayNames(['sv'], { type: 'region' });
export const land = (code) => (!code || code === 'unknown' ? 'Okänt land' : names.of(code));
export const flag = (code) => (!code || code === 'unknown' ? '🌐' : String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0))));
export const when = (iso) => new Date(iso).toLocaleString('sv-SE', { dateStyle: 'medium', timeStyle: 'short' });

/** Text always goes in as text, never as code. */
export function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value === true) node.setAttribute(key, '');
    else if (value != null && value !== false) node.setAttribute(key, value);
  }
  node.append(...kids.flat().filter((kid) => kid != null && kid !== false));
  return node;
}
export const svg = (tag, props, ...kids) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(props)) node.setAttribute(key, value);
  node.append(...kids);
  return node;
};
export const bar = (part) => { const i = el('i'); i.style.width = `${Math.max(3, part * 100)}%`; return el('span', { class: 'bar' }, i); };
export const stat = (name, value, note, live) => el('div', { class: live ? 'live' : null }, el('span', { class: 'soft small' }, name), el('b', {}, value), note && el('span', { class: 'soft small' }, note));
export const list = (title, rows, empty) => el('section', { class: 'card' }, el('h2', {}, title),
  rows.length ? el('ul', {}, rows.map(([name, n]) => el('li', { class: 'line' }, el('span', {}, name), el('b', {}, String(n))))) : el('p', { class: 'soft' }, empty));
export const table = (title, heads, rows, empty) => el('section', { class: 'card' }, el('h2', {}, title), rows.length
  ? el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, heads.map((h) => el('th', {}, h)))), el('tbody', {}, rows.map((row) => el('tr', {}, row.map((cell) => el('td', {}, cell)))))))
  : el('p', { class: 'soft' }, empty));
export const out = (text, href) => el('a', { class: 'pill', href, target: '_blank', rel: 'noreferrer' }, text);
export const top = (title, text) => el('div', {}, el('h1', {}, title), el('p', { class: 'soft' }, text));
