// Prova: fattura di vendita da 9.000 € (imponibile 7.377,05 + IVA) → 💶 Acconto 3.000 € dallo scadenziario, residuo, Da incassare,
// modulo fattura con gli acconti, ✓ Arrivato registra il saldo. Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8796);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1400, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    Object.assign(window.__store, {clienti: {c1: {nome: 'Cliente Prova'}}, fatture: {f1: {numero: '70/26', data: new Date().toISOString().slice(0, 10), clienteId: 'c1', imponibile: 7377.05, iva: '22', scadenza: '2026-11-30', metodo: 'Bonifico', carico: '7'}},
      utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8796/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-tab="altro"]'); await p.waitForTimeout(300); await p.click('[data-altro="contab"]'); await p.waitForTimeout(500);
  await p.click('[data-consez="scad"]'); await p.waitForTimeout(400);
  const riga = async () => (await p.innerText('tr:has([data-scadok="fatture|f1"])').catch(() => '(nessuna riga)')).replace(/\s+/g, ' ');
  console.log('prima:', await riga());
  await p.click('[data-scadacc="fatture|f1"]'); await p.waitForTimeout(400);
  await p.fill('.dlg [data-k="importo"]', '3000'); await p.press('.dlg [data-k="importo"]', 'Tab'); await p.waitForTimeout(300);
  await p.fill('.dlg [data-k="nuovaScad"]', '2026-12-31');
  console.log('anteprima:', (await p.innerText('.dlg .info')).trim());
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(600);
  console.log('salvato:', JSON.stringify(await p.evaluate(() => { const f = window.__store.fatture.f1; return [f.pagamenti.map(x => x.importo), f.incassato, f.pagata, f.scadenza]; })));
  console.log('dopo:', await riga());
  await p.click('[data-consez="crediti"]').catch(() => {}); await p.waitForTimeout(400);
  console.log('da incassare:', ((await p.innerText('#app')).replace(/\s+/g, ' ').match(/6000,00 €/g) || []).length > 0);
  await p.click('[data-consez="vendite"]'); await p.waitForTimeout(400);
  console.log('vendite:', (await p.innerText('[data-fat="f1"]')).replace(/\s+/g, ' '));
  await p.click('[data-fat="f1"]'); await p.waitForTimeout(400);
  console.log('modulo:', await p.$$eval('.dlg [data-k="pagamenti"] [data-row], .dlg .rw', l => l.length), (await p.innerText('.dlg')).replace(/\s+/g, ' ').match(/Incassato finora[^·]*· da incassare [\d.,]+ €/));
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  await p.click('[data-consez="tabella"]'); await p.waitForTimeout(400);
  console.log('tabella:', await p.$$eval('table.xls thead th', l => l.map(x => x.innerText).filter(t => /Acconti|Da incassare/.test(t))));
  await p.click('[data-consez="scad"]'); await p.waitForTimeout(400); await p.click('[data-scadok="fatture|f1"]'); await p.waitForTimeout(500);
  console.log('saldata:', JSON.stringify(await p.evaluate(() => { const f = window.__store.fatture.f1; return [f.pagata, f.incassato, f.pagamenti.map(x => x.importo + ' ' + x.nota)]; })));
  console.log('errori', errs); await b.close(); srv.close();
})();
