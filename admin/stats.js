// The numbers behind the admin page. One visitor is counted once per day, because the number that ties
// their pages together is thrown away every night.
export const ONLINE = 5 * 60000;
export const place = (row) => row.country ?? 'unknown';
const last = (row) => Math.max(Date.parse(row.created_at), row.updated_at ? Date.parse(row.updated_at) : 0);
const most = (map) => [...map].sort((a, b) => b[1] - a[1]);
const add = (map, key, by = 1) => map.set(key, (map.get(key) ?? 0) + by);

export function summary(rows, now = Date.now()) {
  const people = new Set(), online = new Set(), lands = new Map(), pages = new Map(), sources = new Map(), devices = new Map();
  let seconds = 0;
  for (const row of rows) {
    const here = now - last(row) < ONLINE, code = place(row);
    seconds += row.seconds; people.add(row.visitor); if (here) online.add(row.visitor);
    const land = lands.get(code) ?? { code, views: 0, people: new Set(), online: new Set(), seconds: 0 };
    land.views++; land.people.add(row.visitor); land.seconds += row.seconds; if (here) land.online.add(row.visitor);
    lands.set(code, land);
    const page = pages.get(row.path) ?? { path: row.path, views: 0, seconds: 0 };
    page.views++; page.seconds += row.seconds; pages.set(row.path, page);
    if (row.referrer) add(sources, row.referrer);
    add(devices, row.device);
  }
  return {
    views: rows.length, people: people.size, online: online.size, seconds, each: people.size ? seconds / people.size : 0,
    lands: [...lands.values()].map((l) => ({ ...l, people: l.people.size, online: l.online.size })).sort((a, b) => b.views - a.views),
    pages: [...pages.values()].sort((a, b) => b.views - a.views), sources: most(sources), devices: most(devices),
  };
}

/** Every visitor's pages in the order they were opened, the latest visitor first. */
export function visits(rows, code) {
  const all = new Map();
  for (const row of [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (code && place(row) !== code) continue;
    const visit = all.get(row.visitor) ?? { first: row.created_at, last: row.created_at, code: place(row), device: row.device, source: row.referrer, pages: [], seconds: 0 };
    visit.last = row.created_at; visit.source ??= row.referrer; visit.seconds += row.seconds; visit.pages.push(row);
    all.set(row.visitor, visit);
  }
  return [...all.values()].sort((a, b) => b.last.localeCompare(a.last));
}

export function time(total) {
  const s = Math.max(0, Math.round(total)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h) return `${h} h ${m} min`;
  return m ? `${m} min ${s % 60} s` : `${s} s`;
}
