// Prova: colore del tecnico scelto dalla legenda del calendario (tavolozza) → salvato in config e usato nel calendario. Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8791);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1300, height: 900}})).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    const oggi = new Date().toISOString().slice(0, 10);
    Object.assign(window.__store, {config: {impostazioni: {tecnici: [{nome: 'Maurizio Prova', codice: 'T01'}, {nome: 'Andrea Prova', codice: 'T02'}]}},
      interventi: {i1: {tecnico: 'Maurizio Prova', data: oggi, ora: '09:00', stato: 'Programmato', descrizione: 'Prova'}},
      utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8791/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-tab="calendario"]'); await p.waitForTimeout(400);
  const prima = await p.evaluate(() => getComputedStyle(document.querySelector('[data-tecol="Maurizio Prova"] i')).backgroundColor);
  await p.click('[data-tecol="Maurizio Prova"]'); await p.waitForTimeout(400);
  await p.click('.dlg [data-colsw="#ff6b4a"]'); await p.waitForTimeout(300);
  await p.screenshot({path: '/tmp/colore-tec.png'});
  console.log('valore campo:', await p.inputValue('.dlg [data-k="colore"]'));
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  await p.click('[data-tab="oggi"]'); await p.waitForTimeout(200); await p.click('[data-tab="calendario"]'); await p.waitForTimeout(400);
  const dopo = await p.evaluate(() => getComputedStyle(document.querySelector('[data-tecol="Maurizio Prova"] i')).backgroundColor);
  console.log('legenda prima/dopo:', prima, '→', dopo, '| salvato:', JSON.stringify(await p.evaluate(() => window.__store.config.impostazioni.tecnici.map(t => [t.nome, t.colore]))));
  console.log('errori', errs); await b.close(); srv.close();
})();
