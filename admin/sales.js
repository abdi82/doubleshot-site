// The numbers behind the pages for sales and the app. Amounts stay in the currency they were paid in.
const add = (map, key, by) => map.set(key, (map.get(key) ?? 0) + by);
const most = (map) => [...map].sort((a, b) => b[1] - a[1]);
const early = (a, b) => a.at.localeCompare(b.at);

/** Every subscription as it stands now: "trial", "paying", "stopping" (runs out, no renewal) or "ended". */
export function plans(events) {
  const lines = new Map();
  for (const e of [...events].sort(early)) {
    if (e.product === 'lifetime') continue;
    const key = `${e.store}:${e.line}`, plan = lines.get(key) ?? { store: e.store, country: e.country, since: e.at, state: 'ended', before: 'paying' };
    plan.product = e.product;
    if (e.kind === 'trial') plan.state = 'trial';
    else if (e.kind === 'buy' || e.kind === 'renew') plan.state = 'paying';
    else if (e.kind === 'stop') { if (plan.state !== 'stopping' && plan.state !== 'ended') { plan.before = plan.state; plan.state = 'stopping'; } }
    else if (e.kind === 'resume') { if (plan.state === 'stopping') plan.state = plan.before; }
    else plan.state = 'ended';
    lines.set(key, plan);
  }
  return [...lines.values()];
}

/** Lifetime purchases that have not been paid back. */
export function lifetimes(events) {
  const lines = new Map();
  for (const e of [...events].sort(early)) {
    if (e.product !== 'lifetime') continue;
    const key = `${e.store}:${e.line}`;
    if (e.kind === 'buy') lines.set(key, { ...e, refunded: false }); else if (e.kind === 'refund' && lines.has(key)) lines.get(key).refunded = true;
  }
  return [...lines.values()].reverse();
}

/** What customers have paid, minus what they got back: per currency, and per month, product and store in each currency. */
export function income(events) {
  const total = new Map(), months = new Map(), products = new Map(), stores = new Map();
  for (const e of events) {
    const sign = e.kind === 'buy' || e.kind === 'renew' ? 1 : e.kind === 'refund' ? -1 : 0;
    if (!sign || !e.currency || e.amount == null) continue;
    const sum = sign * Number(e.amount);
    add(total, e.currency, sum); add(months, `${e.at.slice(0, 7)} ${e.currency}`, sum); add(products, `${e.product} ${e.currency}`, sum); add(stores, `${e.store} ${e.currency}`, sum);
  }
  return { total: most(total), months: [...months].sort((a, b) => b[0].localeCompare(a[0])), products: most(products), stores: most(stores) };
}

export function daily(rows, kind) {
  const days = new Map(), stores = new Map(), lands = new Map();
  let total = 0;
  for (const row of rows) {
    if (row.kind !== kind) continue;
    const day = days.get(row.day) ?? { day: row.day, iphone: 0, android: 0 };
    day[row.store] += row.count; days.set(row.day, day);
    add(stores, row.store, row.count); add(lands, row.country, row.count); total += row.count;
  }
  return { total, days: [...days.values()].sort((a, b) => b.day.localeCompare(a.day)), stores: Object.fromEntries(stores), lands: most(lands) };
}

/** A short code for a campaign link. */
export const slug = (name) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36).replace(/-+$/, '');

// VAT that Apple takes off before we are paid. Countries that are not here are counted without it.
const VAT = Object.fromEntries('AT20 BE21 BG20 HR25 CY19 CZ21 DE19 DK25 EE24 ES21 FI25.5 FR20 GR24 HU27 IE23 IT22 LT21 LU17 LV21 MT18 NL21 PL23 PT23 RO21 SE25 SI22 SK23 GB20 NO25 IS24 CH8.1 TR20 AE5 SA15 KE16 ZA15 EG14 IN18 AU10 NZ15 JP10 KR10 MX16'.split(' ').map((x) => [x.slice(0, 2), Number(x.slice(2)) / 100]));
/** What is left for us of a payment. Google says it exactly. For Apple it is worked out: without VAT and their 15 percent. */
export const kept = (e) => (e.net != null ? Number(e.net) : Number(e.amount) / (1 + (VAT[e.country] ?? 0)) * 0.85);
const DAY = 86400000;

/**
 * What an influencer has brought in: their share of what is left for us, from each customer's first 12 months of
 * payments. A payment is "ready" to be paid out after 30 days, when most refunds have come. A refund takes the latest one back.
 */
export function earned(events, { id, share }, now = Date.now()) {
  const lines = new Map(), money = new Map();
  for (const e of [...events].sort(early)) lines.set(`${e.store}:${e.line}`, [...(lines.get(`${e.store}:${e.line}`) ?? []), e]);
  let customers = 0, trials = 0;
  for (const all of lines.values()) {
    const from = all.findIndex((e) => e.influencer);
    if (from < 0 || all[from].influencer !== id) continue;
    const paid = [];
    let first = null;
    for (const e of all.slice(from)) {
      const at = Date.parse(e.at);
      if (first != null && at - first >= 360 * DAY) continue;
      if (e.kind === 'refund') paid.pop();
      else if ((e.kind === 'buy' || e.kind === 'renew') && Number(e.amount) > 0 && e.currency) { first ??= at; paid.push({ at, currency: e.currency, sum: kept(e) * share / 100 }); }
    }
    if (paid.length) customers++; else if (all.at(-1).kind === 'trial') trials++;
    for (const p of paid) {
      const m = money.get(p.currency) ?? { earned: 0, ready: 0 };
      m.earned += p.sum; if (now - p.at >= 30 * DAY) m.ready += p.sum;
      money.set(p.currency, m);
    }
  }
  return { customers, trials, money: [...money].sort((a, b) => b[1].earned - a[1].earned) };
}
