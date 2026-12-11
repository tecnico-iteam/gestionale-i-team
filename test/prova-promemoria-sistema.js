// Prova: riquadro promemoria di domani con 🔔 Attiva promemoria e ✏️ Aggiungi email; nel modulo appuntamento email e cellulare mancanti salvati nel cliente. Dati finti.
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 430, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { const d = new Date(); d.setDate(d.getDate() + 1); const dom = d.toISOString().slice(0, 10);
    window.__nextUser = {uid:'u1', email:'carone.t46@gmail.com', emailVerified:true, displayName:'Tommaso Carone'};
    Object.assign(window.__store, {clienti: {c1: {nome: 'Rossi Mario'}, c2: {nome: 'Bianchi Anna', telefono: '333 4445555'}},
      interventi: {i1: {clienteId: 'c1', data: dom, ora: '09:00', stato: 'Programmato', promemoria: false}, i2: {clienteId: 'c2', data: dom, ora: '14:30', stato: 'Programmato'}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType:'text/javascript'}));
  await p.goto('file://' + process.cwd() + '/index.html'); await p.waitForTimeout(500);
  await p.click('#gGoogle'); await p.waitForTimeout(800); await p.click('[data-mode="ufficio"]'); await p.waitForTimeout(500);
  const card = async () => p.$$eval('h3:has-text("Promemoria ai clienti") ~ .card', l => l.map(x => x.innerText.replace(/\s+/g, ' ')));
  console.log('prima:', await card());
  await p.click('[data-promon="i1"]'); await p.waitForTimeout(400);
  console.log('acceso:', await p.evaluate(() => window.__store.interventi.i1.promemoria), '|', await card());
  await p.click('[data-intedit="i1"]'); await p.waitForTimeout(400);
  console.log('caselle:', await p.$$eval('.dlg [data-k="cliEmail"], .dlg [data-k="cliTel"]', l => l.map(x => x.dataset.k)));
  await p.fill('.dlg [data-k="cliEmail"]', 'mario@esempio.it'); await p.fill('.dlg [data-k="cliTel"]', '333 9998888');
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(600);
  console.log('cliente:', JSON.stringify(await p.evaluate(() => window.__store.clienti.c1)), '| intervento senza campi d\'appoggio:', await p.evaluate(() => !('cliEmail' in window.__store.interventi.i1)));
  console.log('dopo:', await card());
  console.log('errors', errs); await b.close();
})();
