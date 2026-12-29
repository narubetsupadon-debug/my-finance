const CACHE='my-finance-direct-payment-v1.2.6-lagoon';
const SHELL=['./home-lagoon.css?v=126','./lagoon.svg?v=126','./car-link.js?v=124a','./quick-expense.css?v=122','./quick-expense.js?v=125','./ledger-check.js?v=125','./finance-review.js?v=20261023-quality02&review=120','./expense-analysis.js?v=20261023-quality02&review=120','./app-dashboard.js?v=20261023-quality02&budget=21&billfix=24&home=26&credit=26&gift=30&review=120','./smart.css?v=20261023-quality02&smart=121','./smart.js?v=20261023-quality02&smart=121','./summary-proportion.css?v=20261023-quality02','./summary-proportion.js?v=20261023-quality02','./summary-highest.js?v=20261023-quality02','./','./index.html','./style.css?v=20261023-quality02','./minimal-dark.css?v=20261023-quality02','./theme.js?v=20261023-quality02','./app.js?v=20261023-quality02','./app-data.js?v=20261023-quality02','./app-summary.js?v=20261023-quality02','./app-dashboard.js?v=20261023-quality02','./app-transactions.js?v=20261023-quality02','./app-planning.js?v=20261023-quality02','./app-safety.js?v=20261023-quality02','./finance-core.js?v=20261023-quality02','./finance-backup.js?v=20261023-quality02','./app-nav.js?v=20261023-quality02','./rent.html','./rent.css?v=20261023-quality02&navfix=03','./rent.js?v=20261023-quality02','./rent-core.js?v=20261023-quality02','./car.html','./car.css?v=20261023-quality02','./car.js?v=20261023-quality02','./salary.html','./salary.js?v=20261023-quality02','./salary-payslip.js?v=20261023-quality02','./summary.html','./manifest.webmanifest','./app-icon.svg','./app-icon.svg?v=20261023-quality02','./app-icon-192.png','./app-icon-512.png','./app-icon-maskable-512.png','./apple-touch-icon.png','./favicon-32.png'];
SHELL.push('./ui-polish.css?v=20261023-quality02','./dashboard-design.css?v=20261023-quality02','./push-settings.css?v=20261023-quality02');
SHELL.push('./app-storage.js?v=20261023-quality02');
SHELL.push('./expense-analysis.js?v=20261023-quality02');
SHELL.push('./total-details.js?v=20261023-quality02');
SHELL.push('./slip-reader.js?v=20261023-quality02');
SHELL.push('./summary-pdf.js?v=20261023-quality02','./fonts/Sarabun-Regular.ttf?v=20261023-release101','./vendor/jspdf-4.2.1.umd.min.js?v=20261023-quality02','./vendor/chart-4.4.7.umd.js?v=20261023-quality02');
SHELL.push('./preview/logos/grab.png','./preview/logos/lazada.ico','./preview/logos/shopee.png','./preview/logos/kbank.png','./preview/logos/ttb.svg','./preview/logos/firstchoice.svg');
SHELL.push('./mobile-compact.css?v=20261023-quality02');
SHELL.push('./nav-unified.css?v=20261023-quality02&navux=01','./mobile-polish.css?v=20261023-quality02&navux=01','./rent-refresh.css?v=20261023-quality02&navux=01','./nav-scroll.js?v=20261023-quality02&navux=01');
SHELL.push('./settings-mobile-fix.css?v=20261023-quality02&settingsfix=03');
SHELL.push('./ui-polish.css?v=20261023-quality02&loans=06');
SHELL.push('./entity-dialog.css?v=20261023-quality02&dialog=07');
SHELL.push('./app-nav.js?v=20261023-quality02&menus=08');
SHELL.push('./dashboard-mobile.css?v=20261023-quality02&overview=09');
SHELL.push('./finance-core.js?v=20261023-quality02&payment=10','./payment-picker.css?v=20261023-quality02&payment=10');
SHELL.push('./wallet-clarity.css?v=20261023-quality02&wallet=26');
SHELL.push('./app.js?v=20261023-quality02&payments=14&splash=02','./app-planning.js?v=20261023-quality02&payments=14');
SHELL.push('./loading-screen.css?v=20261023-quality02&loading=01');
SHELL.push('./summary-layout.css?v=20261023-quality02&summary=05','./summary-layout.js?v=20261023-quality02&summary=02','./summary-highest.js?v=20261023-quality02&summary=02','./app-summary.js?v=20261023-quality02&summary=02','./app.js?v=20261023-quality02&payments=14&splash=02&summary=02');
SHELL.push('./page-spacing.css?v=20261023-quality02&spacing=05');
SHELL.push('./theme.js?v=20261023-quality02&status=02');
SHELL.push('./refined-ui.css?v=20261023-quality02&refined=01','./app-nav.js?v=20261023-quality02&menus=08&refined=01');
SHELL.push('./app.js?v=20261023-quality02&payments=14&splash=02&summary=02&period=17','./summary-highest.js?v=20261023-quality02&period=17','./app-summary.js?v=20261023-quality02&period=17','./summary-layout.js?v=20261023-quality02&summary=02&period=17','./summary-periods.css?v=20261023-quality02&period=17');
SHELL.push('./navigation-modern.css?v=20261023-quality02&menus=22','./app-nav.js?v=20261023-quality02&menus=22');
SHELL.push('./app.js?v=20261023-quality02&payments=14&splash=02&summary=02&period=17&stability=22','./finance-backup.js?v=20261023-quality02&backup=20');

SHELL.push('./app.js?v=20261023-quality02&payments=14&splash=02&summary=02&period=17&stability=22&billfix=24&home=26&credit=26&daily=27&review=29&gift=30&smart=121&quick=123&car=124&checks=125','./slip-reader.js?v=20261023-quality02&review=29','./app-safety.js?v=20261023-quality02&review=29','./summary-highest.js?v=20261023-quality02&period=17&review=29','./app-summary.js?v=20261023-quality02&period=17&review=29','./expense-analysis.js?v=20261023-quality02&review=29');
// Release QA: precache the exact updated finance assets and prevent stale offline modules.
SHELL.push('./app.js?v=20261023-quality02&payments=14&splash=02&summary=02&period=17&stability=22&billfix=24&home=26&credit=26&daily=27',
 './finance-core.js?v=20261023-quality02&payment=10&billfix=24',
 './app-planning.js?v=20261023-quality02&payments=14&billfix=24&credit=26&daily=27',
 './app-dashboard.js?v=20261023-quality02&budget=21&billfix=24&home=26&credit=26&gift=30',
 './interface-refresh.css?v=20261023-quality02&ui=23&billfix=24');
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('my-finance-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
 const versioned=new URL(e.request.url).searchParams.has('v')&&/\.(js|css|svg|ttf|woff2)$/.test(new URL(e.request.url).pathname);
 const network=()=>fetch(e.request,{cache:'no-cache'}).then(r=>{
  if(r.ok){const copy=r.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(e.request,copy)));}
  return r;
 }).catch(async()=>{
  const shell=await caches.open(CACHE);
  const cached=await shell.match(e.request);
  if(cached)return cached;
  if(e.request.mode==='navigate')return (await shell.match('./index.html'))||Response.error();
  return Response.error();
 });
 e.respondWith(versioned?caches.open(CACHE).then(c=>c.match(e.request)).then(cached=>cached||network()):network());
});


self.addEventListener('push',event=>event.waitUntil((async()=>{
 let data={title:'💙 My Finance',body:'มีรายการที่อยากเตือนมิว',url:'./',tag:'my-finance'};
 try{if(event.data)data={...data,...event.data.json()}}catch{}
 let displayed=false;
 try{
  await self.registration.showNotification(data.title,{body:data.body,icon:'./app-icon-192.png',badge:'./app-icon.svg',tag:data.tag||'my-finance',data:{url:data.url||'./'},renotify:false});
  displayed=true;
 }finally{
  try{
   const receipt={type:'push-received',at:Date.now(),displayRequested:displayed};
   const cache=await caches.open('finance-push-receipt-v1');
   await cache.put(new Request(new URL('last-receipt',self.registration.scope)),new Response(JSON.stringify(receipt),{headers:{'Content-Type':'application/json'}}));
   const windows=await self.clients.matchAll({type:'window'});for(const client of windows)client.postMessage(receipt);
  }catch{}
 }
})()));
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.url||'./',self.registration.scope).href;
 event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
  for(const c of list){if('focus' in c){c.navigate(target);return c.focus();}}
  return clients.openWindow?clients.openWindow(target):undefined;
 }));
});




SHELL.push('./budget-overview.js?v=20261023-quality02&budget=21','./budget-overview.css?v=20261023-quality02&budget=21','./app-dashboard.js?v=20261023-quality02&budget=21');

SHELL.push('./interface-refresh.css?v=20261023-quality02&ui=23');
