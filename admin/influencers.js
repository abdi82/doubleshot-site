// The page where an influencer gets a link, a discount for the fans and a share of what it brings in.
import { earned } from './sales.js';
import { el, stat, top, when } from './ui.js';

const money = (sum, currency) => new Intl.NumberFormat('sv-SE', { style: 'currency', currency }).format(sum);
const kr = (sum) => `${Math.round(sum)} kr`;
const address = (id) => `doubleshot.pro/${id}`;
const short = (name) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').slice(0, 20);
export const gives = (i) => (i.gift === 'month' ? 'en månad gratis' : `${i.percent} % rabatt första året`);
const WRONG = { name: 'Skriv ett namn.', id: 'Länken får bara ha bokstäver a till z och siffror, 2 till 20 tecken. Vissa ord är upptagna.', percent: 'Rabatten ska vara mellan 5 och 90 %.', share: 'Andelen ska vara mellan 0 och 90 %.' };
const STORE = { android: 'Android', iphone: 'iPhone' };

/** What the influencer can be sent, ready to paste. */
export const letter = (i) => `Hej ${i.name}!\n\nHär är din länk till DoubleShot: https://${address(i.id)}\n\nDina följare får ${gives(i)}. Du får ${i.share} % av det som är kvar efter moms och butikens avgift, på allt de betalar under sina första 12 månader.\n\nFinns appen redan i mobilen? Då skriver de ${i.id.toUpperCase()} under ”Har du en kod?” på prissidan i appen.\n\nKom ihåg att märka inlägget tydligt som reklam.`;

export async function influencers({ readAll, write, run, again }) {
  const [all, views, clicks, events, payouts] = await Promise.all([
    readAll('influencers?select=id,gift,percent,share,created_at,stopped_at,iphone,android,iphone_problem,android_problem,campaigns(name)&order=created_at.desc,id'),
    readAll('page_views?select=campaign,visitor&campaign=not.is.null&order=id'), readAll('clicks?select=campaign,name&campaign=not.is.null&order=id'),
    readAll('purchases?select=id,at,store,product,kind,amount,net,currency,country,line,influencer&order=at.desc,id'), readAll('payouts?select=id,influencer,at,amount,currency&order=at.desc,id')]);
  const told = el('p', { role: 'status', class: 'soft' });
  const field = (props) => el('input', props);
  const name = field({ maxlength: 80, required: true, placeholder: 'Till exempel Amina' }), link = field({ maxlength: 20, required: true, placeholder: 'amina', autocapitalize: 'none', spellcheck: 'false' });
  const gift = el('select', {}, el('option', { value: 'percent' }, 'Rabatt första året'), el('option', { value: 'month' }, 'En månad gratis'));
  const percent = field({ type: 'number', min: 5, max: 90, value: 20, required: true }), share = field({ type: 'number', min: 0, max: 90, value: 20, required: true });
  const percentBox = el('label', { class: 'narrow' }, 'Rabatt i %', percent), sum = el('p', { class: 'soft small' });
  let typed = false;
  const show = () => {
    const month = gift.value === 'month', cut = month ? 0 : Number(percent.value) || 0, price = 249 * (1 - cut / 100), left = price / 1.25 * 0.85, part = left * (Number(share.value) || 0) / 100;
    percentBox.hidden = month; percent.disabled = month;
    sum.textContent = `Exempel, 12 månader för 249 kr: följaren betalar ${kr(price)}${month ? ' efter gratismånaden' : ''}. Efter moms och butikens avgift är ${kr(left)} kvar. Influencern får ${kr(part)} och du ${kr(left - part)}.`;
  };
  name.addEventListener('input', () => { if (!typed) link.value = short(name.value); });
  link.addEventListener('input', () => { typed = link.value !== ''; link.value = short(link.value); });
  for (const f of [gift, percent, share]) f.addEventListener('input', show);
  show();
  const ask = async (body, button) => {
    button.disabled = true; told.textContent = 'Vänta, butikerna ställs in …';
    try { await run('influencers', body); again(); } catch (x) {
      button.disabled = false;
      told.textContent = x.status === 409 ? 'Den länken är redan upptagen. Välj en annan.' : WRONG[x.data?.wrong] ?? 'Det gick inte. Försök igen.';
    }
  };
  const copy = async (text, what) => { try { await navigator.clipboard.writeText(text); told.textContent = `${what} är kopierad.`; } catch { told.textContent = text; } };

  const card = (row) => {
    const i = { ...row, name: row.campaigns.name }, seen = new Set(views.filter((v) => v.campaign === i.id).map((v) => v.visitor)).size, press = (s) => clicks.filter((k) => k.campaign === i.id && k.name === s).length;
    const got = earned(events, i), paid = payouts.filter((p) => p.influencer === i.id), out = (currency) => paid.filter((p) => p.currency === currency).reduce((s, p) => s + Number(p.amount), 0);
    const owed = got.money.map(([currency, m]) => ({ currency, earned: m.earned, left: Math.floor((m.ready - out(currency)) * 100 + 1e-6) / 100 })), missing = Object.keys(STORE).filter((s) => (i.stopped_at ? i[s] === 'ready' : i[s] !== 'ready'));
    return el('section', { class: 'card' },
      el('div', { class: 'row between' }, el('div', {}, el('h2', {}, i.name), el('p', {}, address(i.id)), el('p', { class: 'soft small' }, `Följarna får ${gives(i)}. Influencern får ${i.share} %. ${i.stopped_at ? `Avslutad ${when(i.stopped_at)}` : `Skapad ${when(i.created_at)}`}.`)),
        !i.stopped_at && el('div', { class: 'row' }, el('button', { class: 'pill main', type: 'button', onclick: () => copy(`https://${address(i.id)}`, 'Länken') }, 'Kopiera länken'), el('button', { class: 'pill', type: 'button', onclick: () => copy(letter(i), 'Texten till influencern') }, 'Kopiera text att skicka'))),
      el('div', { class: 'stats' }, stat('Besökare', String(seen)), stat('Gick till Android', String(press('android')), 'tryck'), stat('Gick till iPhone', String(press('iphone')), 'tryck'), stat('Provar gratis', String(got.trials)), stat('Betalar', String(got.customers), 'kunder')),
      missing.length > 0 && el('div', { class: 'row' }, el('p', { class: 'soft' }, i.stopped_at ? `Rabatten är inte avstängd på ${missing.map((s) => STORE[s]).join(' och ')} än.` : `Rabatten är inte klar på ${missing.map((s) => STORE[s]).join(' och ')} än. Länken fungerar, men följarna får ordinarie pris där.`),
        el('button', { class: 'pill', type: 'button', title: missing.map((s) => `${STORE[s]}: ${i[`${s}_problem`] ?? 'väntar'}`).join('\n'), onclick: (e) => ask({ action: i.stopped_at ? 'stop' : 'retry', id: i.id }, e.currentTarget) }, 'Försök igen')),
      owed.length ? el('ul', {}, owed.map((o) => el('li', { class: 'visit' }, el('div', {}, el('b', {}, `Att betala: ${money(Math.max(0, o.left), o.currency)}`), el('p', { class: 'soft small' }, `Tjänat ${money(o.earned, o.currency)}, utbetalt ${money(out(o.currency), o.currency)}`)),
        o.left > 0 && el('div', { class: 'row' }, el('button', { class: 'pill', type: 'button', onclick: async () => {
          if (!confirm(`Har du betalat ${money(o.left, o.currency)} till ${i.name}? Det här antecknar bara, inga pengar skickas.`)) return;
          try { await write('POST', 'payouts', { influencer: i.id, amount: o.left, currency: o.currency }); again(); } catch { told.textContent = 'Det gick inte att spara. Försök igen.'; }
        } }, 'Markera som betald'))))) : el('p', { class: 'soft small' }, 'Inget att betala än.'),
      !i.stopped_at && el('div', {}, el('button', { class: 'pill', type: 'button', onclick: (e) => {
        if (confirm(`Avsluta ${i.name}? Länken och rabatten slutar gälla. De som redan har köpt räknas som vanligt.`)) ask({ action: 'stop', id: i.id }, e.currentTarget);
      } }, 'Avsluta')));
  };
  const live = all.filter((i) => !i.stopped_at);
  return [top('Influencers', 'Ge varje influencer en egen länk. Följarna får något extra, influencern en andel, och du ser vad det ger.'),
    el('section', { class: 'card' }, el('h2', {}, 'Ny influencer'), el('form', { class: 'line-form', onsubmit: (e) => {
      e.preventDefault();
      ask({ action: 'add', name: name.value.trim(), id: link.value, gift: gift.value, percent: gift.value === 'percent' ? Number(percent.value) : null, share: Number(share.value) }, e.submitter);
    } }, el('label', {}, 'Namn', name), el('label', {}, 'Länk: doubleshot.pro/', link), el('label', { class: 'narrow' }, 'Följarna får', gift), percentBox, el('label', { class: 'narrow' }, 'Influencerns del i %', share), el('button', { class: 'pill main' }, 'Skapa')), sum,
      el('p', { class: 'soft small' }, 'Procenten går inte att ändra i efterhand. Avsluta och skapa en ny i så fall.'), told),
    live.length >= 9 && el('section', { class: 'card note' }, el('p', {}, `Du har ${live.length} aktiva. Apple tillåter högst 10 samtidigt.`)),
    ...(all.length ? [...live, ...all.filter((i) => i.stopped_at)].map(card) : [el('section', { class: 'card' }, el('p', { class: 'soft' }, 'Inga influencers än.'))]),
    el('p', { class: 'soft small' }, 'Pengar räknas på det som är kvar efter moms och butikens avgift, under varje kunds första 12 månader, och går att betala ut efter 30 dagar. Google anger beloppet exakt. För iPhone är det uträknat, så stäm av mot Apples rapport före utbetalning.')];
}
