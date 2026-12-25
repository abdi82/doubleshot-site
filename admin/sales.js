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
