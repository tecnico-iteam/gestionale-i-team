// Prova: Gestione → Registro F-gas → nuovo intervento: scelta del cliente (anche con impianto senza gas), nuovo impianto al volo. Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8797);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1300, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    Object.assign(window.__store, {clienti: {c1: {nome: 'Rossi Mario', recente: true}, c2: {nome: 'Bianchi Anna', recente: true}}, impianti: {i1: {clienteId: 'c1', tipo: 'Split', marca: 'Gree'}},
      config: {impostazioni: {tecnici: [{nome: 'Maurizio'}]}}, utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8797/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-tab="altro"]'); await p.waitForTimeout(300); await p.click('[data-altro="fgas"]'); await p.waitForTimeout(400);
  const nuovo = await p.$('[data-fgop="new"]'); console.log('pulsante nuovo:', !!nuovo);
  await nuovo.click(); await p.waitForTimeout(400);
  console.log('clienti nel modulo:', await p.$$eval('.dlg select[data-k="clienteId"] option', l => l.map(o => o.textContent).slice(0, 4)));
  // 1) cliente con impianto senza gas
  await p.selectOption('.dlg select[data-k="clienteId"]', 'c1'); await p.waitForTimeout(300);
  console.log('impianti di Rossi:', await p.$$eval('.dlg select[data-k="impiantoId"] option', l => l.map(o => o.textContent)), 'scelto:', await p.inputValue('.dlg select[data-k="impiantoId"]'));
  await p.selectOption('.dlg select[data-k="gasImp"]', 'R32'); await p.fill('.dlg [data-k="caricaKg"]', '1.2');
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(600);
  console.log('salvato 1:', JSON.stringify(await p.evaluate(() => [Object.values(window.__store.fgasOps || {}).map(o => [o.clienteId, o.impiantoId, o.gas]), window.__store.impianti.i1.gas, window.__store.impianti.i1.caricaKg])));
  // 2) cliente senza impianti → nuovo impianto
  await (await p.$('[data-fgop="new"]')).click(); await p.waitForTimeout(400);
  await p.selectOption('.dlg select[data-k="clienteId"]', 'c2'); await p.waitForTimeout(300);
  console.log('scelto per Bianchi:', await p.inputValue('.dlg select[data-k="impiantoId"]'));
  await p.fill('.dlg [data-k="nImpMarca"]', 'Daikin'); await p.selectOption('.dlg select[data-k="gasImp"]', 'R410A');
  await p.screenshot({path: '/tmp/fgas-form.png'});
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(700);
  console.log('salvato 2:', JSON.stringify(await p.evaluate(() => [Object.values(window.__store.impianti).filter(i => i.clienteId === 'c2').map(i => [i.marca, i.gas]), Object.values(window.__store.fgasOps).filter(o => o.clienteId === 'c2').map(o => [o.gas, !!o.impiantoId])])));
  console.log('elenco:', (await p.innerText('#app')).replace(/\s+/g, ' ').match(/(Rossi Mario|Bianchi Anna)[^·]*·[^·]*/g));
  console.log('errori', errs); await b.close(); srv.close();
})();
