// Prova: nome cliente scritto a mano nella Tabella vendite e nel modulo fattura (ragione sociale diversa dalla rubrica). Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8794);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1400, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    Object.assign(window.__store, {clienti: {c1: {nome: 'Mario Rossi'}, c2: {nome: 'Bar Centrale'}}, fatture: {f1: {numero: '1/2026', data: '2026-12-01', clienteId: 'c1', imponibile: 100, iva: '22', carico: 'X1', preventivoId: 'pp'}},
      utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8794/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-tab="altro"]'); await p.waitForTimeout(300); await p.click('[data-altro="contab"]'); await p.waitForTimeout(500);
  await p.click('[data-consez="tabella"]'); await p.waitForTimeout(400);
  const cel = '[data-tcell="fatture|f1|clienteNome"]';
  console.log('prima:', await p.inputValue(cel), '| suggerimenti:', await p.$$eval('#dl-clienti option', l => l.map(o => o.value)));
  await p.fill(cel, 'ROSSI IMPIANTI S.R.L.'); await p.press(cel, 'Tab'); await p.waitForTimeout(500);
  console.log('scritto a mano:', JSON.stringify(await p.evaluate(() => { const f = window.__store.fatture.f1; return [f.clienteId, f.clienteNome]; })), '| cella:', await p.inputValue(cel));
  await p.fill(cel, 'Bar Centrale'); await p.press(cel, 'Tab'); await p.waitForTimeout(500);
  console.log('dalla rubrica:', JSON.stringify(await p.evaluate(() => { const f = window.__store.fatture.f1; return [f.clienteId, f.clienteNome]; })));
  // modulo fattura: solo nome scritto
  await p.click('[data-consez="vendite"]'); await p.waitForTimeout(300);
  await p.click('[data-fat="f1"]'); await p.waitForTimeout(400);
  await p.screenshot({path: '/tmp/fat-form.png'});
  await p.selectOption('.dlg select[data-k="clienteId"]', ''); await p.fill('.dlg [data-k="clienteNome"]', 'Condominio Le Rose (amm. Bianchi)');
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(600);
  console.log('dal modulo:', JSON.stringify(await p.evaluate(() => { const f = window.__store.fatture.f1; return [f.clienteId || '', f.clienteNome, f.carico, f.preventivoId]; })));
  console.log('elenco:', (await p.innerText('[data-fat="f1"]')).split('\n')[0]);
  console.log('errori', errs); await b.close(); srv.close();
})();
