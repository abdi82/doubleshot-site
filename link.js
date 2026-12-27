// doubleshot.pro/name: an influencer's own page. Every other address that does not exist goes to the front page.
(async () => {
  const id = location.pathname.replace(/^\/|\/$/g, '').toLowerCase(), home = () => location.replace(navigator.language.startsWith('sv') ? '/' : '/en/');
  if (!/^[a-z0-9]{2,20}$/.test(id)) return home();
  let who = null;
  try {
    const answer = await fetch('https://rxyweclqzothzyaddtqt.supabase.co/rest/v1/rpc/influencer', { method: 'POST', headers: { apikey: 'sb_publishable_ygaTMh09xnO2kefkdPTIWA_O0I9pHnO', 'content-type': 'application/json' }, body: JSON.stringify({ link: id }) });
    who = await answer.json();
  } catch {}
  if (!who?.id) return home();
  const lang = { sv: 'sv', fr: 'fr', ar: 'ar' }[navigator.language.slice(0, 2)] ?? 'en', agent = navigator.userAgent;
  const t = {
    sv: { title: 'Filma en gång. Få båda formaten.', month: 'Med # får du en månad gratis', percent: 'Med # får du @ % rabatt första året', get: 'Ladda ner för', offer: 'Erbjudandet läggs på automatiskt när du prenumererar i appen.', take: 'Hämta erbjudandet', year: '12 månader', mon: 'Månad', apple: 'Välj en plan. App Store öppnas med erbjudandet ifyllt.', or: 'Vill du testa gratisversionen först?', fine: 'För dig som inte har prenumererat på DoubleShot förut. Sedan gäller ordinarie pris, och du kan säga upp när du vill.', ad: 'Reklam. # får en del av intäkterna när du köper via den här sidan.' },
    en: { title: 'Film once. Get both formats.', month: '# gives you one month free', percent: '# gives you @% off the first year', get: 'Download for', offer: 'The offer is applied automatically when you subscribe in the app.', take: 'Get the offer', year: '12 months', mon: 'Monthly', apple: 'Pick a plan. The App Store opens with the offer filled in.', or: 'Want to try the free version first?', fine: 'For people who haven’t subscribed to DoubleShot before. The regular price applies afterwards, and you can cancel whenever you like.', ad: 'Advertising. # gets part of the income when you buy through this page.' },
    fr: { title: 'Filmez une fois. Obtenez les deux formats.', month: '# vous offre un mois gratuit', percent: '# vous offre @ % de réduction la première année', get: 'Télécharger pour', offer: 'L’offre s’applique automatiquement quand vous vous abonnez dans l’app.', take: 'Profiter de l’offre', year: '12 mois', mon: 'Mensuel', apple: 'Choisissez une formule. L’App Store s’ouvre avec l’offre déjà remplie.', or: 'Envie d’essayer d’abord la version gratuite ?', fine: 'Pour les personnes qui ne se sont jamais abonnées à DoubleShot. Le prix normal s’applique ensuite, et vous résiliez quand vous voulez.', ad: 'Publicité. # reçoit une part des revenus quand vous achetez via cette page.' },
    ar: { title: 'صوّر مرة واحدة واحصل على الشكلين.', month: 'مع # تحصل على شهر مجاني', percent: 'مع # تحصل على خصم @٪ في السنة الأولى', get: 'التنزيل على', offer: 'يُطبَّق العرض تلقائيًا عند الاشتراك في التطبيق.', take: 'احصل على العرض', year: '12 شهرًا', mon: 'شهري', apple: 'اختر خطة. يفتح App Store والعرض مُدخَل مسبقًا.', or: 'هل تريد تجربة النسخة المجانية أولًا؟', fine: 'لمن لم يشترك في DoubleShot من قبل. بعد ذلك يُطبَّق السعر العادي، ويمكنك الإلغاء متى شئت.', ad: 'إعلان. يحصل # على جزء من الإيرادات عند الشراء عبر هذه الصفحة.' },
  }[lang];
  const el = (tag, props, ...kids) => { const node = Object.assign(document.createElement(tag), props); node.append(...kids); return node; };
  const go = (text, href, more) => el('a', { className: more ? 'go more' : 'go', href }, text), say = (text) => text.replace('#', who.name).replace('@', who.percent);
  const play = `https://play.google.com/store/apps/details?id=pro.doubleshot.app&referrer=${encodeURIComponent(`utm_source=influencer&utm_medium=link&utm_campaign=${id}`)}`, store = 'https://apps.apple.com/app/id6851908887';
  const redeem = (code) => `https://apps.apple.com/redeem?ctx=offercodes&id=6851908887&code=${id.toUpperCase()}${code}`;
  // An iPad calls itself a Mac, but a Mac has no touch screen.
  const apple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1), android = /Android/.test(agent);
  const box = (...kids) => el('div', { className: 'box' }, ...kids), small = (text) => el('p', { className: 'small' }, text);
  const forAndroid = () => box(go(`${t.get} Android`, play), ...(who.android ? [small(t.offer)] : []));
  const forApple = () => (who.iphone ? box(small(t.apple), go(`${t.take}: ${t.year}`, redeem('')), go(`${t.take}: ${t.mon}`, redeem('MONTH'), true), small(t.or), go(`${t.get} iPhone`, store, true)) : box(go(`${t.get} iPhone`, store)));
  const here = apple ? who.iphone : android ? who.android : who.iphone && who.android;
  const root = document.documentElement;
  root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr'; root.dataset.link = id;
  document.title = `DoubleShot × ${who.name}`;
  const page = document.getElementById('page');
  // Nothing is promised that the store cannot give yet.
  page.append(el('img', { src: '/icon.png?v=2', alt: '' }), el('h1', {}, t.title), ...(here ? [el('p', { className: 'gift' }, say(t[who.gift]))] : []),
    ...(apple ? [forApple()] : android ? [forAndroid()] : [forAndroid(), forApple()]), ...(here ? [small(t.fine)] : []), small(say(t.ad)));
  page.hidden = false;
  document.body.append(el('script', { src: '/visit.js' }));
})();
