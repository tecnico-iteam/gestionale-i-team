// Prova: 🧾 Scadenze dell'azienda (date 2027 spostate ai giorni lavorativi, spesa fissa a mano, fatto, calendario, pagina Oggi). Dati finti.
const {chromium} = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(d); }); }).listen(8776);
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1280, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid:'u1', email:'carone.t46@gmail.com', emailVerified:true, displayName:'Tommaso Carone'}; Object.assign(window.__store, {utenti: {u1: {email:'carone.t46@gmail.com', nome:'Tommy', ruolo:'admin', attivo:true}}, mezzi: {mz1: {nome: 'Doblò', targa: 'AB123CD', assicScad: '2027-03-12', bolloScad: '2027-04-30', immatricolazione: '2020-05-10'}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType:'text/javascript'}));
  await p.goto('http://localhost:8776/index.html'); await p.waitForTimeout(600); await p.click('#gGoogle'); await p.waitForTimeout(900);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(400);
 await p.click('[data-tab="altro"]'); await p.waitForTimeout(300); await p.click('[data-altro="scadaz"]'); await p.waitForTimeout(400);
  await p.click('[data-scady="2027"]').catch(() => {}); await p.waitForTimeout(300);
  const txt = (await p.innerText('#app')).replace(/\s+/g, ' ');
  for (const m of ['gennaio 2027', 'marzo 2027', 'agosto 2027', 'dicembre 2027']) console.log(m + ':', txt.match(new RegExp(m + '.{0,260}', 'i'))?.[0]);
  // spesa fissa: affitto il 5 di ogni mese
  await p.click('[data-scadnew]'); await p.waitForTimeout(500); console.log('dlg?', await p.locator('.dlg').count(), errs);
  await p.fill('.dlg [data-k="titolo"]', 'Affitto della sede'); await p.fill('.dlg [data-k="importo"]', '800'); await p.fill('.dlg [data-k="giorno"]', '5');
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(600);
  console.log('affitto febbraio 2027:', (await p.innerText('#app')).replace(/\s+/g, ' ').match(/febbraio 2027.{0,120}/i)?.[0]);
  console.log('furgone:', (await p.innerText('#app')).replace(/\s+/g, ' ').match(/(Assicurazione|Bollo): Doblò[^·]*/g));
  // fatto
  await p.click('[data-azok] >> nth=0'); await p.waitForTimeout(500);
  console.log('fatti salvati:', await p.evaluate(() => Object.keys(window.__store.scadenzeAzienda || {}).filter(k => k.startsWith('fatto-'))));
  await p.selectOption('[data-scadiva]', 'trimestrale'); await p.waitForTimeout(500);
  console.log('IVA trimestrale maggio:', (await p.innerText('#app')).replace(/\s+/g, ' ').match(/maggio 2027.{0,400}/i)?.[0].includes('IVA del trimestre'));
  await p.screenshot({path: '/tmp/scadaz.png'});
  // calendario
  await p.click('[data-tab="calendario"]'); await p.waitForTimeout(400);
  console.log('nel calendario (dicembre 2026):', await p.evaluate(() => [...document.querySelectorAll('.cal .d')].filter(c => c.querySelector('.scad-chip')).map(c => c.dataset.cald.slice(8) + ':' + c.querySelectorAll('.scad-chip').length).join(' ')));
  await p.screenshot({path: '/tmp/scadaz-cal.png'});
  await p.click('[data-tab="oggi"]'); await p.waitForTimeout(400);
  console.log('Oggi:', (await p.innerText('#app')).replace(/\s+/g, ' ').match(/🧾 \d+ scadenz.{0,200}/)?.[0]);
  console.log('errori', errs); await b.close(); srv.close();
})();
