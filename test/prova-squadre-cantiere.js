// Prova: cantiere lungo → sabato, domenica e festivi esclusi; tecnici diversi in un giorno (x.squadre). Dati finti.
const {chromium} = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8773);
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1280, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid:'u1', email:'carone.t46@gmail.com', emailVerified:true, displayName:'Tommaso Carone'};
    Object.assign(window.__store, {config: {impostazioni: {tecnici: [{nome: 'Andrea', codice: 'T01'}, {nome: 'Maurizio', codice: 'T02'}, {nome: 'Alessio', codice: 'T03'}]}},
      clienti: {c1: {nome: 'Cantiere Prova', recente: true}},
      interventi: {i1: {clienteId: 'c1', tipo: 'Installazione', cantiere: true, data: '2026-12-21', dataFine: '2026-12-29', ora: '08:00', oraDa: '08:00', oraFine: '17:00', giorniLav: '5', tecnico: 'Andrea', tecnico2: 'Maurizio', stato: 'Programmato'}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType:'text/javascript'}));
  await p.goto('http://localhost:8773/index.html'); await p.waitForTimeout(600);
  await p.click('#gGoogle'); await p.waitForTimeout(900);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(400);
  await p.click('[data-tab="calendario"]'); await p.waitForTimeout(400);
  const giorni = await p.evaluate(() => [...document.querySelectorAll('.cal .d[data-cald]')].filter(c => c.innerText.includes('Cantiere')).map(c => c.dataset.cald));
  console.log('giorni con il cantiere (mese):', giorni.join(' '));
  // apro il cantiere e cambio i tecnici di martedì 22
  await p.click('[data-cald="2026-12-22"]'); await p.waitForTimeout(400);
  await p.click('.ov [data-int="i1"]').catch(async () => { await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove())); await p.click('[data-int="i1"] >> nth=0'); }); await p.waitForTimeout(500);
  console.log('righe squadra:', await p.locator('.ov [data-sqd]').count());
  await p.screenshot({path: '/tmp/sq-scheda.png'});
  await p.click('.ov [data-sqd="2026-12-22"]'); await p.waitForTimeout(400);
  await p.selectOption('.dlg select[data-k="tecnico"]', 'Alessio'); await p.waitForTimeout(200); await p.selectOption('.dlg select[data-k="tecnico2"]', '');
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(800);
  console.log('squadre:', JSON.stringify(await p.evaluate(() => window.__store.interventi.i1.squadre)));
  await p.screenshot({path: '/tmp/sq-dopo.png'});
  // da mercoledì 23 fino alla fine: Andrea + Alessio
  await p.click('.ov [data-sqd="2026-12-23"]'); await p.waitForTimeout(400);
  await p.selectOption('.dlg select[data-k="tecnico2"]', 'Alessio'); await p.selectOption('.dlg select[data-k="fino"]', 'dopo');
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(800);
  console.log('squadre 2:', JSON.stringify(await p.evaluate(() => window.__store.interventi.i1.squadre)));
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  // filtro calendario per tecnico
  for (const t of ['Alessio', 'Maurizio', 'Andrea']) {
    await p.selectOption('[data-caltec]', t); await p.waitForTimeout(300);
    const g = await p.evaluate(() => [...document.querySelectorAll('.cal .d[data-cald]')].filter(c => c.innerText.includes('Cantiere')).map(c => c.dataset.cald.slice(8)));
    console.log('calendario di', t + ':', g.join(' '));
  }
  console.log('errori', errs); await b.close(); srv.close();
})();
