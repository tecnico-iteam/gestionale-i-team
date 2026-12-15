// Prova: Gestione → 📋 Lavori da eseguire: aggiungo un lavoro (cliente a mano), lo metto in calendario; giorno di oggi contornato di verde
const {chromium} = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const root = process.cwd();
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8771);
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1280, height: 900}})).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid:'u1', email:'carone.t46@gmail.com', emailVerified:true, displayName:'Tommaso Carone'};
    Object.assign(window.__store, {config: {impostazioni: {tecnici: [{nome: 'Andrea', codice: 'T01'}, {nome: 'Maurizio', codice: 'T02'}]}},
      clienti: {c1: {nome: 'Condominio Le Rose', citta: 'Torino', recente: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType:'text/javascript'}));
  await p.goto('http://localhost:8771/index.html'); await p.waitForTimeout(600);
  await p.click('#gGoogle'); await p.waitForTimeout(900);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(400);
  await p.click('[data-tab="altro"]'); await p.waitForTimeout(300);
  await p.click('[data-altro="dafare"]'); await p.waitForTimeout(300);
  // 1) cliente della rubrica
  await p.click('[data-dfnew]'); await p.waitForTimeout(300);
  await p.selectOption('.dlg select[data-k="clienteId"]', 'c1'); await p.waitForTimeout(200);
  await p.fill('.dlg textarea[data-k="descrizione"]', 'Pulizia filtri 4 split'); await p.selectOption('.dlg select[data-k="priorita"]', 'Quando possibile');
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(500);
  // 2) cliente scritto a mano, urgente
  await p.click('[data-dfnew]'); await p.waitForTimeout(300);
  await p.fill('.dlg [data-k="nuovoNome"]', 'Mario'); await p.fill('.dlg [data-k="nuovoCognome"]', 'Rossi'); await p.fill('.dlg [data-k="nuovoTel"]', '3331234567');
  await p.selectOption('.dlg select[data-k="tipo"]', 'Riparazione'); await p.selectOption('.dlg select[data-k="priorita"]', 'Urgente');
  await p.fill('.dlg textarea[data-k="descrizione"]', 'Split non raffredda, controllare gas'); await p.fill('.dlg [data-k="durata"]', '2');
  await p.selectOption('.dlg select[data-k="tecnico"]', 'Andrea');
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(500);
  console.log('elenco:', (await p.innerText('#main, main, body')).split('Da mettere in calendario')[1]?.slice(0, 300).replace(/\n+/g, ' | '));
  await p.screenshot({path: '/tmp/dafare-elenco.png'});
  // calendario: riquadro verde con il numero di lavori + oggi contornato
  await p.click('[data-tab="calendario"]').catch(() => {}); await p.waitForTimeout(400);
  console.log('riquadro calendario:', await p.locator('[data-altro="dafare"]').first().innerText().catch(() => 'MANCA'));
  console.log('bordo oggi:', await p.evaluate(() => { const d = document.querySelector('.cal .d.today, .list-date.oggi'); return d ? getComputedStyle(d).borderTopColor + ' ' + getComputedStyle(d).borderTopWidth : 'MANCA'; }));
  await p.screenshot({path: '/tmp/dafare-calendario.png'});
  await p.click('[data-altro="dafare"]'); await p.waitForTimeout(300);
  // metti in calendario il primo (urgente = Mario Rossi)
  await p.click('[data-dfcal] >> nth=0'); await p.waitForTimeout(600);
  const cli = await p.evaluate(() => Object.values(window.__store.clienti).map(c => c.nome)); console.log('clienti:', cli);
  console.log('descrizione precompilata:', JSON.stringify(await p.inputValue('.dlg textarea[data-k="descrizione"]').catch(() => '?')), 'tecnico:', await p.inputValue('.dlg select[data-k="tecnico"]').catch(() => '?'));
  await p.fill('.dlg input[data-k="data"]', '2026-12-18'); await p.fill('.dlg input[data-k="ora"]', '09:00').catch(() => {});
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(800); await p.screenshot({path: '/tmp/dafare-form.png'});
  console.log('interventi:', await p.evaluate(() => Object.values(window.__store.interventi || {}).map(x => x.data + ' ' + x.tecnico + ' ' + x.tipo)));
  console.log('lavori:', await p.evaluate(() => Object.values(window.__store.lavoriDaFare || {}).map(x => x.stato + ' ' + (x.programmatoPer || '') + ' ' + (x.interventoId ? 'collegato' : 'NO'))));
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  await p.screenshot({path: '/tmp/dafare-dopo.png', fullPage: true});
  console.log('errori', errs); await b.close(); srv.close();
})();
