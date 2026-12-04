// Prova: festività italiane nel calendario (mese di dicembre: 8, 25, 26) e nella settimana del tecnico. Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8792);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1300, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    Object.assign(window.__store, {config: {impostazioni: {tecnici: [{nome: 'Maurizio Prova', codice: 'T01'}]}}, interventi: {i1: {tecnico: 'Maurizio Prova', data: '2026-12-09', ora: '09:00', stato: 'Programmato', descrizione: 'Prova'}},
      utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8792/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-tab="calendario"]'); await p.waitForTimeout(400);
  console.log('feste in pagina:', await p.$$eval('.cal .d.festa', l => l.map(x => x.dataset.cald + ' ' + x.querySelector('.fest-lb').textContent)));
  await p.screenshot({path: '/tmp/feste-mese.png'});
  await p.click('[data-cald="2026-12-08"]'); await p.waitForTimeout(400); console.log('popup:', (await p.innerText('.ov h2')) + ' | ' + (await p.innerText('.ov .banner')));
  console.log('errori', errs); await b.close(); srv.close();
})();
