// Prova: fattura d'acquisto da 9.000 € scaduta → 💶 Acconto 3.000 € dallo scadenziario (resto 6.000 con nuova scadenza),
// totali "da pagare", colonna Da pagare nella Tabella, poi ✓ Pagato registra il saldo. Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8795);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1400, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    Object.assign(window.__store, {contabilita: {a1: {tipo: 'Fattura fornitore', fornitore: 'Fornitore Prova', numero: '55', data: new Date().toISOString().slice(0, 10), importo: 9000, scadenza: '2026-11-30', metodo: 'Bonifico', termini: 'Rimessa diretta', carico: '12'}},
      utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8795/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-tab="altro"]'); await p.waitForTimeout(300); await p.click('[data-altro="contab"]'); await p.waitForTimeout(500);
  await p.click('[data-consez="scad"]'); await p.waitForTimeout(400);
  const riga = async () => (await p.innerText('tr:has([data-scadok="contabilita|a1"])').catch(() => '(nessuna riga)')).replace(/\s+/g, ' ');
  console.log('prima:', await riga());
  await p.click('[data-scadacc="contabilita|a1"]'); await p.waitForTimeout(400);
  await p.fill('.dlg [data-k="importo"]', '3000'); await p.press('.dlg [data-k="importo"]', 'Tab'); await p.waitForTimeout(300);
  await p.fill('.dlg [data-k="nuovaScad"]', '2026-12-31');
  console.log('anteprima:', (await p.innerText('.dlg .info')).trim());
  await p.screenshot({path: '/tmp/acconto.png'});
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(600);
  console.log('salvato:', JSON.stringify(await p.evaluate(() => { const d = window.__store.contabilita.a1; return [d.pagamenti, d.pagata, d.scadenza, d.scadenzaOriginale]; })));
  console.log('dopo:', await riga());
  await p.click('[data-consez="acquisti"]'); await p.waitForTimeout(400);
  console.log('acquisti:', (await p.innerText('#app')).replace(/\s+/g, ' ').match(/Acconti[^·]*· da pagare [^ ]+ €|[\d.,]+ € Da pagare/g));
  await p.click('[data-consez="tabella"]'); await p.waitForTimeout(400); await p.click('[data-ttab="acquisti"]').catch(() => {}); await p.waitForTimeout(400);
  console.log('tabella:', await p.$$eval('table.xls thead th', l => l.map(x => x.innerText).filter(t => /Acconti|Da pagare/.test(t))), (await p.innerText('table.xls tbody tr')).replace(/\s+/g, ' ').slice(0, 220));
  await p.click('[data-consez="scad"]'); await p.waitForTimeout(400); await p.click('[data-scadok="contabilita|a1"]'); await p.waitForTimeout(500);
  console.log('saldata:', JSON.stringify(await p.evaluate(() => { const d = window.__store.contabilita.a1; return [d.pagata, d.pagamenti.map(x => x.importo + ' ' + x.nota)]; })));
  console.log('errori', errs); await b.close(); srv.close();
})();
