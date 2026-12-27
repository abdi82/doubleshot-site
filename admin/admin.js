import { COUNTRIES, LAND } from './map.js';
import { makePages } from './pages.js';
import { place, summary, time, visits } from './stats.js';
import { bar, el, flag, land, list, stat, svg, when } from './ui.js';

const API = 'https://rxyweclqzothzyaddtqt.supabase.co', KEY = 'sb_publishable_ygaTMh09xnO2kefkdPTIWA_O0I9pHnO';
const app = document.getElementById('app'), nav = document.getElementById('nav'), menu = document.getElementById('menu');
const PAGES = { '/': 'Startsidan (svenska)', '/en/': 'Startsidan (engelska)', '/privacy/': 'Integritet (svenska)', '/en/privacy/': 'Integritet (engelska)', '/terms/': 'Villkor (svenska)', '/en/terms/': 'Villkor (engelska)' };
const DEVICES = { iphone: 'iPhone', android: 'Android', tablet: 'Surfplatta', computer: 'Dator' };
const CLICKS = { iphone: 'Tryckte på ladda ner till iPhone', android: 'Tryckte på ladda ner till Android', mail: 'Tryckte på mejladressen' };
const VIEWS = { world: ['Världen', '0 17 1000 394', 1000], europe: ['Europa', '467 50 150 106', 150], africa: ['Afrika', '444 139 223 211', 223] };
// Signing in
let session = null;
const keep = (next) => {
  session = next && { access: next.access_token, refresh: next.refresh_token, until: Date.now() + (Number(next.expires_in) || 3600) * 1000 - 60000 };
  if (session) { localStorage.setItem('ds-session', JSON.stringify(session)); } else localStorage.removeItem('ds-session');
};
const auth = async (path, body, options = {}) => {
  const answer = await fetch(`${API}/auth/v1/${path}`, { method: 'POST', ...options, headers: { apikey: KEY, 'content-type': 'application/json', ...options.headers }, body: body && JSON.stringify(body) });
  const data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw Object.assign(new Error(data.msg ?? data.error_description ?? 'fel'), { status: answer.status, code: data.error_code });
  return data;
};
let renewing = null;
const token = async () => {
  if (session.until < Date.now()) {
    renewing ??= auth('token?grant_type=refresh_token', { refresh_token: session.refresh }).then(keep).finally(() => { renewing = null; });
    await renewing;
  }
  return session.access;
};
const read = async (query, from = 0) => {
  const answer = await fetch(`${API}/rest/v1/${query}`, { headers: { apikey: KEY, authorization: `Bearer ${await token()}`, range: `${from}-${from + 999}` } });
  if (!answer.ok) throw Object.assign(new Error('read'), { status: answer.status });
  return answer.json();
};
/** Saves or removes something as the admin who is signed in. */
const write = async (method, query, body) => {
  const answer = await fetch(`${API}/rest/v1/${query}`, { method, headers: { apikey: KEY, authorization: `Bearer ${await token()}`, 'content-type': 'application/json', prefer: 'return=minimal' }, body: body && JSON.stringify(body) });
  if (!answer.ok) throw Object.assign(new Error('write'), { status: answer.status });
};
/** Asks one of our own functions on the server to do something. */
const run = async (name, body) => {
  const answer = await fetch(`${API}/functions/v1/${name}`, { method: 'POST', headers: { apikey: KEY, authorization: `Bearer ${await token()}`, 'content-type': 'application/json' }, body: JSON.stringify(body) }), data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw Object.assign(new Error('run'), { status: answer.status, data });
  return data;
};
const readAll = async (query, most = 50000) => {
  const rows = [];
  for (let from = 0; from < most; from += 1000) {
    const part = await read(query, from);
    rows.push(...part);
    if (part.length < 1000) break;
  }
  return rows;
};

function door(note = '') {
  nav.hidden = menu.hidden = true;
  const told = el('p', { role: 'status', class: 'soft' }, note);
  const email = el('input', { type: 'email', name: 'email', autocomplete: 'username', required: true });
  const password = el('input', { type: 'password', name: 'password', autocomplete: 'current-password' });
  const problem = (e) => { told.textContent = e.status === 429 ? 'Vänta en stund och försök igen.' : e.code === 'invalid_credentials' ? 'Fel e-post eller lösenord.' : 'Det gick inte. Kontrollera e-posten och försök igen.'; };
  app.replaceChildren(el('div', { class: 'door' },
    el('h1', {}, 'Logga in'),
    el('form', { onsubmit: async (e) => {
      e.preventDefault();
      told.textContent = 'Loggar in …';
      try { keep(await auth('token?grant_type=password', { email: email.value.trim(), password: password.value })); start(); } catch (x) { problem(x); }
    } },
    el('label', {}, 'E-post', email), el('label', {}, 'Lösenord', password),
    el('button', { class: 'pill main' }, 'Logga in'),
    el('button', { class: 'pill', type: 'button', onclick: async () => {
      if (!email.reportValidity()) return;
      told.textContent = 'Skickar …';
      try {
        await auth(`otp?redirect_to=${encodeURIComponent('https://doubleshot.pro/admin/')}`, { email: email.value.trim(), create_user: false });
        told.textContent = 'Länken är skickad. Öppna mejlet på den här enheten.';
      } catch (x) { problem(x); }
    } }, 'Mejla mig en inloggningslänk')),
    told));
}

/** Choosing a password, after the first link or whenever. */
function passwordCard() {
  const field = el('input', { type: 'password', autocomplete: 'new-password', minlength: 10, required: true });
  const told = el('p', { role: 'status', class: 'soft small' });
  return el('section', { class: 'card pass' }, el('h2', {}, 'Välj lösenord'),
    el('p', { class: 'soft' }, 'Då slipper du vänta på en länk nästa gång. Minst tio tecken.'),
    el('form', { onsubmit: async (e) => {
      e.preventDefault();
      try {
        await auth('user', { password: field.value }, { method: 'PUT', headers: { authorization: `Bearer ${await token()}` } });
        field.value = ''; told.textContent = 'Lösenordet är sparat.';
      } catch { told.textContent = 'Det gick inte. Välj ett längre lösenord, eller logga in igen.'; }
    } }, el('label', {}, 'Nytt lösenord', field), el('div', {}, el('button', { class: 'pill' }, 'Spara lösenord'))), told);
}

// The page itself
const state = { days: 7, code: null, view: 'world', all: false, rows: [], clicks: [] };
const secret = passwordCard();

function map(lands) {
  const [, box, width] = VIEWS[state.view], unit = width / 1000, most = Math.max(1, ...lands.map((l) => l.views));
  const tip = el('div', { class: 'tip', hidden: true });
  const wrap = el('div', { class: 'map' });
  const drawing = svg('svg', { viewBox: box, role: 'img', 'aria-label': 'Karta över var besöken kommer ifrån' }, svg('path', { d: LAND, fill: '#e3e5e9', stroke: '#c3c7ce', 'stroke-width': 0.5 * unit }));
  for (const l of [...lands].sort((a, b) => b.views - a.views)) {
    const at = COUNTRIES[l.code];
    if (!at) continue;
    const x = (at[1] + 180) / 360 * 1000, y = (90 - at[0]) / 360 * 1000, r = (4.5 + 13 * Math.sqrt(l.views / most)) * unit;
    const color = l.online ? '#00995a' : '#111';
    const dot = svg('g', { class: 'dot' },
      ...(l.online || state.code === l.code ? [svg('circle', { cx: x, cy: y, r: r + 3.5 * unit, fill: l.online ? '#00995a33' : 'none', stroke: color, 'stroke-width': 1.2 * unit })] : []),
      svg('circle', { cx: x, cy: y, r, fill: color, stroke: '#fff', 'stroke-width': 1.5 * unit }),
      svg('circle', { cx: x, cy: y, r: Math.max(r, 12 * unit), fill: 'transparent' }));
    dot.addEventListener('mousemove', (e) => {
      const edge = wrap.getBoundingClientRect();
      tip.hidden = false; tip.style.left = `${e.clientX - edge.left + wrap.scrollLeft}px`; tip.style.top = `${e.clientY - edge.top}px`;
      tip.replaceChildren(el('b', {}, land(l.code)), el('br'), `${l.views} sidvisningar, ${l.people} besökare`);
    });
    dot.addEventListener('mouseleave', () => { tip.hidden = true; });
    dot.addEventListener('click', () => { state.code = state.code === l.code ? null : l.code; draw(); });
    drawing.append(dot);
  }
  wrap.append(drawing, tip);
  return wrap;
}

function draw() {
  const { rows, days, code } = state, s = summary(rows), who = visits(rows, code), known = s.lands.filter((l) => l.code !== 'unknown');
  const most = Math.max(1, ...s.lands.map((l) => l.views)), counts = new Map();
  for (const c of state.clicks) counts.set(c.name, (counts.get(c.name) ?? 0) + 1);
  const head = el('div', { class: 'row between' }, el('div', {}, el('h1', {}, 'Besökare'), el('p', { class: 'soft' }, 'Vilka som besöker doubleshot.pro, varifrån, och vad de tittar på.')),
    el('div', { class: 'row', role: 'group', 'aria-label': 'Period' }, [[1, '24 timmar'], [7, '7 dagar'], [30, '30 dagar']].map(([n, text]) => el('button', { class: 'pill', type: 'button', 'aria-pressed': String(days === n), onclick: () => { state.days = n; state.code = null; load(); } }, text))));
  const numbers = el('div', { class: 'stats' }, stat('Här just nu', String(s.online), 'senaste 5 minuterna', s.online > 0), stat('Besökare', String(s.people), 'unika per dag'), stat('Sidvisningar', String(s.views)),
    stat('Tid per besökare', time(s.each), 'i snitt'), stat('Länder', String(known.length)), stat('Ladda ner', String((counts.get('iphone') ?? 0) + (counts.get('android') ?? 0)), 'tryck i perioden'));
  const empty = el('section', { class: 'card empty' }, el('h2', {}, 'Inga besök än'), el('p', { class: 'soft' }, 'Här syns besöken så fort någon öppnar doubleshot.pro. Dina egna besök räknas inte.'));
  const where = () => el('section', { class: 'card' }, el('div', { class: 'two' },
    el('div', {}, el('div', { class: 'row between' }, el('div', { class: 'row', role: 'group', 'aria-label': 'Del av kartan' }, Object.entries(VIEWS).map(([key, [text]]) => el('button', { class: 'pill', type: 'button', 'aria-pressed': String(state.view === key), onclick: () => { state.view = key; draw(); } }, text))),
      el('p', { class: 'soft small' }, 'Större prick = fler besök. Grön = här just nu.')), map(known)),
    el('div', {}, el('h2', {}, 'Länder'), el('ol', {}, s.lands.map((l) => el('li', {}, el('button', { type: 'button', class: `land${code === l.code ? ' on' : ''}`, onclick: () => { state.code = code === l.code ? null : l.code; draw(); } },
      el('span', { class: 'line' }, el('span', {}, `${flag(l.code)} ${land(l.code)}`), el('b', {}, String(l.views))), bar(l.views / most), el('span', { class: 'soft small' }, `${l.people} besökare, ${time(l.seconds)}`))))))));
  const pages = () => el('section', { class: 'card' }, el('h2', {}, 'Tid på varje sida'), el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, ['Sida', 'Visningar', 'Total tid', 'Snitt'].map((h) => el('th', {}, h)))),
    el('tbody', {}, s.pages.map((p) => el('tr', {}, el('td', {}, PAGES[p.path] ?? p.path), el('td', {}, String(p.views)), el('td', {}, time(p.seconds)), el('td', {}, time(p.seconds / p.views))))))));
  const latest = () => el('section', { class: 'card' }, el('div', { class: 'row between' }, el('h2', {}, code ? `Besök från ${land(code)}` : 'Senaste besöken'), code && el('button', { class: 'pill', type: 'button', onclick: () => { state.code = null; draw(); } }, 'Visa alla länder')),
    el('div', {}, who.slice(0, state.all ? 200 : 15).map((v) => el('div', { class: 'visit' }, el('div', {}, el('b', {}, when(v.first)), el('p', { class: 'soft small' }, `${flag(v.code)} ${land(v.code)}, ${DEVICES[v.device] ?? v.device}`), el('p', { class: 'soft small' }, v.source ? `Kom från ${v.source}` : 'Direkt till sidan')),
      el('div', { class: 'row' }, v.pages.slice(0, 20).map((p) => el('span', { class: 'tag' }, PAGES[p.path] ?? p.path, el('b', {}, time(p.seconds)))))))),
    who.length > 15 && el('div', {}, el('button', { class: 'pill', type: 'button', onclick: () => { state.all = !state.all; draw(); } }, state.all ? 'Visa färre' : 'Visa fler')));
  app.replaceChildren(head, numbers, ...(rows.length ? [where(), pages(),
    el('div', { class: 'three' }, list('Vad de tryckte på', Object.entries(CLICKS).filter(([k]) => counts.get(k)).map(([k, text]) => [text, counts.get(k)]), 'Inga tryck i perioden.'),
      list('Varifrån de kom', s.sources.slice(0, 12), 'Alla gick direkt till sidan.'), list('Enheter', s.devices.map(([k, n]) => [DEVICES[k] ?? k, n]), '')), latest()] : [empty]),
    el('p', { class: 'soft small' }, 'Besöken räknas utan kakor, namn eller IP-adresser. Samma person två olika dagar räknas som två besökare. Robotar och de som valt att inte spåras räknas inte.'));
}
// The menu
const MENU = [['Översikt', [['', 'Hem']]],
  ['Användare & intäkter', [['anvandare', 'Användare'], ['prenumerationer', 'Prenumerationer'], ['lifetime', 'Lifetime-köp'], ['intakter', 'Intäkter']]],
  ['App', [['nedladdningar', 'Nedladdningar'], ['aktiva', 'Aktiva användare'], ['krascher', 'Krasch-rapporter', 'senare']]],
  ['Marknadsföring', [['influencers', 'Influencers'], ['kampanjer', 'Kampanjer']]],
  ['System', [['installningar', 'Inställningar']]]];
const pages = makePages({ read, readAll, write, run, secret, again: () => load(), email: async () => (await auth('user', null, { method: 'GET', headers: { authorization: `Bearer ${await token()}` } })).email });
const route = () => { const name = location.hash.replace(/^#\//, ''); return Object.hasOwn(pages, name) ? name : ''; };
const open = (yes) => { nav.classList.toggle('open', yes); menu.setAttribute('aria-expanded', String(yes)); };
function drawMenu() {
  const now = route();
  nav.replaceChildren(...MENU.map(([title, links], i) => el('div', {}, el('h2', {}, title), el('ul', {}, links.map(([name, text, later]) => el('li', {}, el('a', { href: `#/${name}`, 'aria-current': name === now ? 'page' : null }, text, later && el('span', { class: 'soft small' }, later)))),
    i === MENU.length - 1 && el('li', {}, el('button', { type: 'button', onclick: leave }, 'Logga ut'))))));
}
menu.addEventListener('click', () => open(menu.getAttribute('aria-expanded') !== 'true'));

let turn = 0;
async function load() {
  const mine = ++turn, name = route(), since = new Date(Date.now() - state.days * 86400000).toISOString();
  try {
    if (name) {
      const shown = await pages[name]();
      if (mine === turn) app.replaceChildren(...shown.filter(Boolean));
      return;
    }
    const [rows, clicks] = await Promise.all([readAll(`page_views?select=created_at,updated_at,path,referrer,device,country,visitor,seconds&created_at=gte.${since}&order=created_at.desc,id`), readAll(`clicks?select=name,created_at&created_at=gte.${since}&order=created_at.desc,id`)]);
    if (mine !== turn) return;
    Object.assign(state, { rows, clicks });
    draw();
  } catch (e) {
    if (mine !== turn) return;
    if (e.status === 400 || e.status === 401 || e.status === 403) { clearInterval(clock); keep(null); door('Du har loggats ut. Logga in igen.'); } else if (name || !state.rows.length) app.replaceChildren(el('p', {}, 'Siffrorna gick inte att hämta. Ladda om sidan.'));
  }
}

let clock;
async function start() {
  try {
    if (!(await read('admins?select=user_id')).length) { keep(null); return door('Det här kontot har inte tillgång till admin.'); }
  } catch { keep(null); return door('Logga in igen.'); }
  localStorage.setItem('ds-admin', '1');
  nav.hidden = menu.hidden = false;
  drawMenu();
  clearInterval(clock);
  // Not while someone is writing or choosing something.
  clock = setInterval(() => { if (!document.hidden && session && !['INPUT', 'SELECT'].includes(document.activeElement?.tagName)) load(); }, 60000);
  load();
}
async function leave() {
  clearInterval(clock); turn++;
  await auth('logout?scope=local', null, { headers: { authorization: `Bearer ${session?.access}` } }).catch(() => {});
  keep(null); Object.assign(state, { rows: [], clicks: [] }); door('Du är utloggad.');
}
addEventListener('hashchange', () => {
  open(false);
  if (!session) return;
  drawMenu(); app.replaceChildren(el('p', { class: 'soft' }, 'Laddar …')); scrollTo(0, 0); load();
});

// Coming from the link in the mail
const back = new URLSearchParams(location.hash.slice(1));
if (location.hash && !location.hash.startsWith('#/')) history.replaceState(null, '', location.pathname);
if (back.get('access_token')) { keep(Object.fromEntries(back)); start(); }
else if (back.get('error')) door('Länken har redan använts eller är för gammal. Skicka en ny.');
else {
  try { session = JSON.parse(localStorage.getItem('ds-session')); } catch {}
  session ? start() : door();
}
