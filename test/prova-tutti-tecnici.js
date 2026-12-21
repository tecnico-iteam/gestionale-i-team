// Prova: più di due tecnici sullo stesso lavoro (altriTecnici) dal modulo e nella squadra di un giorno. Dati finti.
const {chromium} = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8774);
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1280, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid:'u1', email:'carone.t46@gmail.com', emailVerified:true, displayName:'Tommaso Carone'};
    Object.assign(window.__store, {config: {impostazioni: {tecnici: ['Tommaso', 'Maurizio', 'Alessandro', 'Andrea', 'Alessio'].map((nome, i) => ({nome, codice: 'T0' + i}))}},
      clienti: {c1: {nome: 'Cantiere Prova', recente: true}},
      interventi: {i1: {clienteId: 'c1', tipo: 'Installazione', cantiere: true, data: '2026-12-21', dataFine: '2026-12-23', ora: '08:00', oraDa: '08:00', oraFine: '17:00', giorniLav: '5', tecnico: 'Andrea', tecnico2: 'Maurizio', stato: 'Programmato'}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType:'text/javascript'}));
  await p.goto('http://localhost:8774/index.html'); await p.waitForTimeout(600);
  await p.click('#gGoogle'); await p.waitForTimeout(900);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(400);
  await p.click('[data-tab="calendario"]'); await p.waitForTimeout(400);
  await p.click('[data-cald="2026-12-21"]'); await p.waitForTimeout(400);
  await p.click('.ov [data-int="i1"]'); await p.waitForTimeout(500);
  await p.click('.ov [data-a="edit"]'); await p.waitForTimeout(500);
  const opz = await p.evaluate(() => [...document.querySelectorAll('.dlg [data-ck="altriTecnici"]')].map(i => i.value)); console.log('altri tecnici proposti:', opz.join(', '));
  for (const n of ['Alessio', 'Alessandro', 'Tommaso']) { await p.click(`.dlg [data-ck="altriTecnici"][value="${n}"]`); await p.waitForTimeout(150); }
  await p.screenshot({path: '/tmp/tutti-form.png'});
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(800);
  console.log('salvato:', JSON.stringify(await p.evaluate(() => { const x = window.__store.interventi.i1; return [x.tecnico, x.tecnico2, x.altriTecnici]; })));
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  // squadra del 22: solo Andrea, Alessio e Tommaso
  await p.click('[data-cald="2026-12-22"]'); await p.waitForTimeout(400); await p.click('.ov [data-int="i1"]'); await p.waitForTimeout(500);
  console.log('scheda:', (await p.locator('.ov .sq-g').first().innerText()).replace(/\n/g, ' '));
  await p.click('.ov [data-sqd="2026-12-22"]'); await p.waitForTimeout(400);
  await p.selectOption('.dlg select[data-k="tecnico2"]', 'Alessio'); await p.waitForTimeout(300);
  for (const n of ['Alessandro', 'Maurizio']) { const c = p.locator(`.dlg [data-ck="altri"][value="${n}"]`); if (await c.isChecked()) { await c.click(); await p.waitForTimeout(150); } }
  const cTom = p.locator('.dlg [data-ck="altri"][value="Tommaso"]'); if (!(await cTom.isChecked())) await cTom.click();
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(800);
  console.log('squadre:', JSON.stringify(await p.evaluate(() => window.__store.interventi.i1.squadre)));
  await p.screenshot({path: '/tmp/tutti-scheda.png'});
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  for (const t of ['Tommaso', 'Alessandro', 'Maurizio']) { await p.selectOption('[data-caltec]', t); await p.waitForTimeout(300);
    console.log('calendario di', t + ':', (await p.evaluate(() => [...document.querySelectorAll('.cal .d[data-cald]')].filter(c => c.innerText.includes('Cantiere')).map(c => c.dataset.cald.slice(8)))).join(' ')); }
  console.log('errori', errs); await b.close(); srv.close();
})();
