// Every page in the menu except the first one. Each gets what it needs from the database and gives back what to show.
import { influencers } from './influencers.js';
import { daily, income, lifetimes, plans, slug } from './sales.js';
import { el, flag, land, list, out, stat, table, top, when } from './ui.js';

const PLAN = { month: 'Månad', year: '12 månader', lifetime: 'Lifetime' };
const STORE = { iphone: 'iPhone', android: 'Android' };
const STATE = { trial: 'Provar gratis', paying: 'Betalar', stopping: 'Uppsagd, löper ut', ended: 'Avslutad' };
const KIND = { trial: 'Började prova gratis', buy: 'Köpte', renew: 'Förnyades', stop: 'Sade upp', resume: 'Ångrade uppsägningen', end: 'Tog slut', refund: 'Fick pengarna tillbaka' };
const APPLE = 'https://appstoreconnect.apple.com/', GOOGLE = 'https://play.google.com/console/';
const money = (sum, currency) => new Intl.NumberFormat('sv-SE', { style: 'currency', currency }).format(sum);
const day = (text) => new Date(`${text}T12:00:00`).toLocaleDateString('sv-SE', { dateStyle: 'medium' });
const month = (text) => new Date(`${text}-15T12:00:00`).toLocaleDateString('sv-SE', { month: 'long', year: 'numeric' });
const place = (code) => `${flag(code)} ${land(code)}`;
const since = (days) => new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

export function makePages({ read, readAll, write, run, email, secret, again }) {
  const events = () => readAll('purchases?select=id,at,store,product,kind,amount,currency,country,line&order=at.desc,id');
  const days = (n) => readAll(`store_days?select=day,store,kind,country,count&day=gte.${since(n)}&order=day.desc,store,kind,country`);
  const connected = async (what) => { const names = (await read('sources?select=name')).map((s) => s.name); return { iphone: names.includes(`iphone-${what}`), android: names.includes(`android-${what}`) }; };

  /** Says it when a number is missing, so that nobody reads it as a zero. */
  const missing = (on, what) => {
    const off = Object.keys(STORE).filter((s) => !on[s]);
    if (!off.length) return null;
    return el('section', { class: 'card note' }, el('h2', {}, off.length === 2 ? 'Butikerna är inte inkopplade än' : `${STORE[off[0]]} är inte inkopplad än`),
      el('p', {}, `${what} ${off.length === 2 ? 'från Apple och Google' : off[0] === 'iphone' ? 'från Apple' : 'från Google'} syns här när kopplingen är klar. Till dess finns siffrorna hos butiken.`),
      el('div', { class: 'row' }, off.includes('iphone') && out('Öppna Apple', APPLE), off.includes('android') && out('Öppna Google Play', GOOGLE)));
  };
  const some = (on) => on.iphone || on.android;
  const n = (on, value) => (some(on) ? String(value) : '–');

  async function users() {
    const [on, onDays, all, rows] = await Promise.all([connected('purchases'), connected('days'), events(), days(395)]);
    const got = daily(rows, 'downloads'), now = plans(all), paying = now.filter((p) => p.state === 'paying' || p.state === 'stopping').length, trying = now.filter((p) => p.state === 'trial').length, forever = lifetimes(all).filter((l) => !l.refunded).length;
    return [top('Användare', 'Hur många som har appen och hur många som har Advanced.'),
      el('div', { class: 'stats' }, stat('Nedladdningar', n(onDays, got.total), 'senaste 13 månaderna'), stat('Har Advanced', n(on, paying + trying + forever), 'alla sorter'), stat('Prenumererar', n(on, paying)), stat('Provar gratis', n(on, trying)), stat('Lifetime', n(on, forever))),
      missing(onDays, 'Nedladdningar'), missing(on, 'Köp'),
      some(onDays) && list('Länder', got.lands.slice(0, 20).map(([c, k]) => [place(c), k]), 'Inga nedladdningar än.'),
      el('p', { class: 'soft small' }, 'Appen har inga konton. Därför finns antal och länder här, men inga namn eller mejladresser.')];
  }

  async function subscriptions() {
    const [on, all] = await Promise.all([connected('purchases'), events()]);
    const now = plans(all), count = (state) => now.filter((p) => p.state === state).length, live = now.filter((p) => p.state !== 'ended'), of = (key, value) => live.filter((p) => p[key] === value).length;
    return [top('Prenumerationer', 'Månad och 12 månader, som de ser ut just nu.'),
      el('div', { class: 'stats' }, stat('Betalar', n(on, count('paying'))), stat('Provar gratis', n(on, count('trial')), '7 dagar'), stat('Uppsagda', n(on, count('stopping')), 'löper ut'), stat('Avslutade', n(on, count('ended')), 'totalt')),
      missing(on, 'Prenumerationer'),
      ...(some(on) ? [el('div', { class: 'three' }, list('Sort', ['month', 'year'].map((p) => [PLAN[p], of('product', p)]), ''), list('Telefon', Object.keys(STORE).filter((s) => on[s]).map((s) => [STORE[s], of('store', s)]), '')),
        table('Senaste händelserna', ['När', 'Vad', 'Sort', 'Telefon', 'Land'], all.filter((e) => e.product !== 'lifetime').slice(0, 100).map((e) => [when(e.at), KIND[e.kind], PLAN[e.product], STORE[e.store], place(e.country)]), 'Inga prenumerationer än.')] : [])];
  }

  async function lifetime() {
    const [on, all] = await Promise.all([connected('purchases'), events()]);
    const got = lifetimes(all), kept = got.filter((l) => !l.refunded);
    return [top('Lifetime-köp', 'De som har betalat en gång för alltid.'),
      el('div', { class: 'stats' }, stat('Köp', n(on, kept.length)), stat('Återbetalda', n(on, got.length - kept.length))), missing(on, 'Lifetime-köp'),
      some(on) && table('Senaste köpen', ['När', 'Pris', 'Telefon', 'Land', ''], got.slice(0, 200).map((l) => [when(l.at), l.currency && l.amount != null ? money(l.amount, l.currency) : '–', STORE[l.store], place(l.country), l.refunded ? 'Återbetalt' : '']), 'Inga Lifetime-köp än.')];
  }

  async function revenue() {
    const [on, all] = await Promise.all([connected('purchases'), events()]);
    const got = income(all), split = (rows, names) => rows.map(([key, sum]) => { const [what, currency] = key.split(' '); return [names(what), money(sum, currency)]; });
    return [top('Intäkter', 'Vad kunderna har betalat, minus återbetalningar.'),
      el('div', { class: 'stats' }, ...(got.total.length ? got.total.map(([currency, sum]) => stat(currency, money(sum, currency), 'totalt')) : [stat('Totalt', n(on, 0))])), missing(on, 'Intäkter'),
      ...(some(on) ? [el('div', { class: 'three' }, list('Per månad', split(got.months, month), 'Inga intäkter än.'), list('Per sort', split(got.products, (p) => PLAN[p]), 'Inga intäkter än.'), list('Per telefon', split(got.stores, (s) => STORE[s]), 'Inga intäkter än.'))] : []),
      el('p', { class: 'soft small' }, 'Beloppen är priset kunden såg, i kundens valuta. Moms och butikens avgift är inte avdragna. Utbetalningarna finns hos Apple och Google.')];
  }

  async function downloads() {
    const [on, rows] = await Promise.all([connected('days'), days(90)]);
    const got = daily(rows, 'downloads');
    return [top('Nedladdningar', 'Senaste 90 dagarna, från App Store och Google Play.'),
      el('div', { class: 'stats' }, stat('Totalt', n(on, got.total)), stat('iPhone', on.iphone ? String(got.stores.iphone ?? 0) : '–'), stat('Android', on.android ? String(got.stores.android ?? 0) : '–')), missing(on, 'Nedladdningar'),
      ...(some(on) ? [table('Per dag', ['Dag', 'iPhone', 'Android'], got.days.map((d) => [day(d.day), on.iphone ? d.iphone : '–', on.android ? d.android : '–']), 'Inga nedladdningar än.'), list('Länder', got.lands.slice(0, 20).map(([c, k]) => [place(c), k]), 'Inga nedladdningar än.')] : [])];
  }

  async function active() {
    const [on, rows] = await Promise.all([connected('days'), days(30)]);
    const got = daily(rows, 'active'), last = got.days[0];
    return [top('Aktiva användare', 'Hur många telefoner som öppnade appen, dag för dag.'),
      el('div', { class: 'stats' }, stat('Senaste dagen', n(on, last ? last.iphone + last.android : 0), last && day(last.day)), stat('Snitt per dag', n(on, got.days.length ? Math.round(got.total / got.days.length) : 0), 'senaste 30 dagarna')), missing(on, 'Aktiva användare'),
      some(on) && table('Per dag', ['Dag', 'iPhone', 'Android'], got.days.map((d) => [day(d.day), on.iphone ? d.iphone : '–', on.android ? d.android : '–']), 'Inga siffror än.'),
      el('p', { class: 'soft small' }, 'Apple räknar bara dem som har valt att dela statistik, så det verkliga antalet är högre.')];
  }

  const crashes = async () => [top('Krasch-rapporter', 'Kommer senare i admin.'),
    el('section', { class: 'card note' }, el('h2', {}, 'Finns redan hos butikerna'), el('p', {}, 'Apple och Google samlar krascher från telefoner där ägaren har godkänt det.'), el('div', { class: 'row' }, out('Öppna Apple', APPLE), out('Öppna Google Play', GOOGLE)))];

  async function campaigns() {
    const [every, views, clicks] = await Promise.all([readAll('campaigns?select=id,name,created_at,influencers(id)&order=created_at.desc,id'), readAll('page_views?select=campaign,visitor&campaign=not.is.null&order=id'), readAll('clicks?select=campaign,name&campaign=not.is.null&order=id')]);
    // Influencers have a page of their own.
    const all = every.filter((c) => !c.influencers);
    const told = el('p', { role: 'status', class: 'soft' }), name = el('input', { maxlength: 80, required: true, placeholder: 'Till exempel TikTok januari' });
    const lang = el('select', {}, el('option', { value: '' }, 'Svenska sidan'), el('option', { value: 'en/' }, 'Engelska sidan'));
    const address = (id, path = '') => `https://doubleshot.pro/${path}?k=${id}`;
    const copy = async (id) => { const text = address(id, lang.value); try { await navigator.clipboard.writeText(text); told.textContent = `Kopierat: ${text}`; } catch { told.textContent = text; } };
    return [top('Kampanjer', 'Gör en egen länk för varje inlägg, annons eller samarbete och se vad som ger besök.'),
      el('section', { class: 'card' }, el('h2', {}, 'Ny kampanj'), el('form', { class: 'line-form', onsubmit: async (e) => {
        e.preventDefault();
        const id = slug(name.value);
        if (id.length < 2) { told.textContent = 'Skriv ett namn med minst två bokstäver, a till ö.'; return; }
        try { await write('POST', 'campaigns', { id, name: name.value.trim() }); again(); } catch (x) { told.textContent = x.status === 409 ? 'Det finns redan en kampanj med det namnet.' : 'Det gick inte. Försök igen.'; }
      } }, el('label', {}, 'Namn', name), el('button', { class: 'pill main' }, 'Skapa länk')), told),
      el('section', { class: 'card' }, el('div', { class: 'row between' }, el('h2', {}, 'Dina kampanjer'), all.length > 0 && el('label', { class: 'pick' }, 'Länken går till', lang)),
        all.length ? el('ul', {}, all.map((c) => {
          const seen = views.filter((v) => v.campaign === c.id), pressed = clicks.filter((k) => k.campaign === c.id && k.name !== 'mail').length;
          return el('li', { class: 'visit campaign' }, el('div', {}, el('b', {}, c.name), el('p', { class: 'soft small' }, address(c.id).slice(8)), el('p', { class: 'soft small' }, when(c.created_at))),
            el('div', { class: 'row' }, el('span', { class: 'tag' }, 'Besökare', el('b', {}, String(new Set(seen.map((v) => v.visitor)).size))), el('span', { class: 'tag' }, 'Tryck på ladda ner', el('b', {}, String(pressed))),
              el('button', { class: 'pill', type: 'button', onclick: () => copy(c.id) }, 'Kopiera länken'),
              el('button', { class: 'pill', type: 'button', onclick: async () => {
                if (!confirm(`Ta bort kampanjen ”${c.name}”? Länken fungerar fortfarande men räknas inte längre, och siffrorna försvinner.`)) return;
                try { await write('DELETE', `campaigns?id=eq.${c.id}`); again(); } catch { told.textContent = 'Det gick inte att ta bort. Försök igen.'; }
              } }, 'Ta bort')));
        })) : el('p', { class: 'soft' }, 'Inga kampanjer än.')),
      el('p', { class: 'soft small' }, 'Räknar besök på hemsidan och tryck på ladda ner. Själva nedladdningen i butiken räknas inte per länk.')];
  }

  async function settings() {
    const [who, buys, numbers] = await Promise.all([email(), connected('purchases'), connected('days')]);
    const yes = (on) => (on ? 'Inkopplad' : 'Inte inkopplad');
    return [top('Inställningar', `Du är inloggad som ${who}.`), secret,
      list('Kopplingar', [['Köp från Apple', yes(buys.iphone)], ['Köp från Google', yes(buys.android)], ['Nedladdningar och aktiva från Apple', yes(numbers.iphone)], ['Nedladdningar och aktiva från Google', yes(numbers.android)]], '')];
  }

  return { anvandare: users, prenumerationer: subscriptions, lifetime, intakter: revenue, nedladdningar: downloads, aktiva: active, krascher: crashes, kampanjer: campaigns, influencers: () => influencers({ readAll, write, run, again }), installningar: settings };
}
