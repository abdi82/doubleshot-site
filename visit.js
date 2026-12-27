// Counts visits without cookies and without keeping any address. Off for those who ask not to be tracked, and for the admin.
(() => {
  const nav = navigator;
  let admin = false;
  try { admin = localStorage.getItem('ds-admin') === '1'; } catch {}
  if (location.hostname !== 'doubleshot.pro' || admin || nav.webdriver || nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
  const send = (name, body) => fetch('https://rxyweclqzothzyaddtqt.supabase.co/rest/v1/rpc/' + name, {
    method: 'POST', keepalive: true, headers: { apikey: 'sb_publishable_ygaTMh09xnO2kefkdPTIWA_O0I9pHnO', 'content-type': 'application/json' }, body: JSON.stringify(body),
  });
  let from = null;
  try { const host = new URL(document.referrer).hostname; if (host !== location.hostname) from = host.replace(/^www\./, ''); } catch {}
  // An influencer's page says itself whose it is.
  const link = document.documentElement.dataset.link ?? new URLSearchParams(location.search).get('k');
  let view = null, shown = 0, since = document.hidden ? 0 : Date.now(), sent = 0;
  const report = () => {
    const spent = Math.round((shown + (since ? Date.now() - since : 0)) / 1000);
    if (view && spent > sent) { sent = spent; send('track_time', { view, spent }).catch(() => {}); }
  };
  send('track_view', { page: location.pathname.toLowerCase(), came_from: from, ...(link && { link }) }).then((r) => r.json()).then((id) => { view = typeof id === 'string' ? id : null; }).catch(() => {});
  setInterval(() => { if (!document.hidden) report(); }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { shown += since ? Date.now() - since : 0; since = 0; report(); } else since = Date.now();
  });
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]');
    if (!link) return;
    const what = link.href.includes('apps.apple.com') ? 'iphone' : link.href.includes('play.google.com') ? 'android' : link.href.startsWith('mailto:') ? 'mail' : null;
    if (what) send('track_click', { what }).catch(() => {});
  });
})();
