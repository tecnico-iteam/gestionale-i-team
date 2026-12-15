// Prova: Nuovo intervento con cliente non in rubrica → scheda cliente creata + appuntamento; poi con cliente della rubrica
const {chromium} = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const root = process.cwd();
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8772);
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1280, height: 900}})).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid:'u1', email:'carone.t46@gmail.com', emailVerified:true, displayName:'Tommaso Carone'};
    Object.assign(window.__store, {config: {impostazioni: {tecnici: [{nome: 'Andrea', codice: 'T01'}]}}, clienti: {c1: {nome: 'Condominio Le Rose', citta: 'Torino', recente: true, email: 'a@b.it', telefono: '1'}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType:'text/javascript'}));
  await p.goto('http://localhost:8772/index.html'); await p.waitForTimeout(600);
  await p.click('#gGoogle'); await p.waitForTimeout(900);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(400);
  await p.click('[data-tab="interventi"]'); await p.waitForTimeout(300); await p.click('[data-a="newint"] >> nth=-1'); await p.waitForTimeout(400);
  // senza nome → bloccato
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(400);
  console.log('bloccato senza nome:', await p.locator('.dlg').count() === 1);
  await p.fill('.dlg [data-k="nuovoNome"]', 'Giulia'); await p.fill('.dlg [data-k="nuovoCognome"]', 'Bianchi');
  await p.fill('.dlg [data-k="nuovoTel"]', '3401112233'); await p.fill('.dlg [data-k="nuovoEmail"]', 'giulia@esempio.it');
  await p.fill('.dlg [data-k="nuovoInd"]', 'Via Torino 5'); await p.fill('.dlg [data-k="nuovoCitta"]', 'Vinovo');
  await p.selectOption('.dlg select[data-k="impiantoId"]', '__nuovo'); await p.waitForTimeout(300);
  await p.fill('.dlg [data-k="nImpMarca"]', 'General');
  await p.fill('.dlg input[data-k="data"]', '2026-12-17'); await p.fill('.dlg input[data-k="ora"]', '10:00');
  await p.selectOption('.dlg select[data-k="tecnico"]', 'Andrea');
  await p.screenshot({path: '/tmp/int-cliente-nuovo.png'});
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(900);
  const st = await p.evaluate(() => ({cli: Object.entries(window.__store.clienti).map(([id, c]) => id + ':' + c.nome + '|' + (c.telefono||'') + '|' + (c.email||'') + '|' + (c.indirizzo||'') + '|' + (c.citta||'')),
    imp: Object.values(window.__store.impianti || {}).map(i => i.clienteId + ' ' + i.marca), int: Object.values(window.__store.interventi || {}).map(x => x.clienteId + ' ' + x.data + ' ' + x.ora + ' ' + x.tecnico + ' imp:' + (x.impiantoId ? 'si' : 'no') + ' chiavi-tmp:' + Object.keys(x).filter(k => k.startsWith('nuovo')).length)}));
  console.log(JSON.stringify(st, null, 1));
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  // cliente della rubrica: i campi del cliente nuovo spariscono
  await p.click('[data-tab="interventi"]'); await p.waitForTimeout(300); await p.click('[data-a="newint"] >> nth=-1'); await p.waitForTimeout(400);
  await p.selectOption('.dlg select[data-k="clienteId"]', 'c1'); await p.waitForTimeout(300);
  console.log('campi nuovo nascosti:', await p.locator('.dlg [data-k="nuovoNome"]').count() === 0);
  await p.fill('.dlg input[data-k="data"]', '2026-12-19'); await p.click('.dlg button[type=submit]'); await p.waitForTimeout(700);
  console.log('interventi:', await p.evaluate(() => Object.values(window.__store.interventi).length), 'clienti:', await p.evaluate(() => Object.keys(window.__store.clienti).length));
  console.log('errori', errs); await b.close(); srv.close();
})();
