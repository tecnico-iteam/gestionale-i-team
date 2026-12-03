// Prova: Contabilità → 🏗️ Costi cantiere: nuovo cantiere con azienda partner, viaggio, materiale (pagato da iTeam e dal partner), ore, riepilogo ed Excel. Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8788);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1300, height: 900}, acceptDownloads: true})).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({path: /xlsx/.test(r.request().url()) ? '/tmp/node_modules/xlsx/dist/xlsx.full.min.js' : '/tmp/node_modules/jspdf/dist/jspdf.umd.min.js', contentType: 'text/javascript'}));
  await p.route(/^https:\/\/(?!cdnjs)/, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    Object.assign(window.__store, {config: {impostazioni: {tecnici: [{nome: 'Tommaso'}, {nome: 'Maurizio'}, {nome: 'Andrea'}], costoInterno: 25}}, utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8788/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-tab="altro"]'); await p.waitForTimeout(300); await p.click('[data-altro="contab"]'); await p.waitForTimeout(400);
  await p.click('[data-consez="cantieri"]'); await p.waitForTimeout(300);
  await p.click('[data-cantnew]'); await p.waitForTimeout(300);
  await p.fill('.dlg [data-k="nome"]', 'Cantiere Prova'); await p.fill('.dlg [data-k="ricavo"]', '12000'); await p.fill('.dlg [data-k="partner"]', 'Ditta Partner');
  await p.fill('.dlg [data-k="quotaIteam"]', '50'); await p.fill('.dlg [data-k="kmAR"]', '140');
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(500);
  const sub = () => p.click('.dlg button[type=submit]').then(() => p.waitForTimeout(400));
  // viaggio in due
  await p.click('[data-cantadd="viaggio"]'); await p.waitForTimeout(300);
  await p.click('.dlg [data-ck="persone"][value="Tommaso"]', {force: true}); await p.waitForTimeout(150); await p.click('.dlg [data-ck="persone"][value="Maurizio"]', {force: true}); await p.waitForTimeout(150);
  await p.fill('.dlg [data-k="pedaggi"]', '12'); await p.press('.dlg [data-k="pedaggi"]', 'Tab'); await p.waitForTimeout(200);
  console.log('calcolo viaggio:', (await p.innerText('.dlg .info')).trim()); await sub();
  // materiale iTeam e partner
  await p.click('[data-cantadd="materiale"]'); await p.waitForTimeout(300); await p.fill('.dlg [data-k="descrizione"]', 'Tubo rame e staffe'); await p.fill('.dlg [data-k="importo"]', '850'); await sub();
  await p.click('[data-cantadd="materiale"]'); await p.waitForTimeout(300); await p.fill('.dlg [data-k="descrizione"]', 'Canaline e cavi'); await p.fill('.dlg [data-k="importo"]', '430'); await p.selectOption('.dlg [data-k="pagatoDa"]', 'Ditta Partner'); await sub();
  // ore
  await p.click('[data-cantadd="ore"]'); await p.waitForTimeout(300);
  await p.click('.dlg [data-ck="persone"][value="Tommaso"]', {force: true}); await p.waitForTimeout(150); await p.click('.dlg [data-ck="persone"][value="Maurizio"]', {force: true}); await p.waitForTimeout(150);
  await p.fill('.dlg [data-k="altri"]', '2'); await p.press('.dlg [data-k="altri"]', 'Tab'); await p.waitForTimeout(200);
  console.log('calcolo ore:', (await p.innerText('.dlg .info')).trim()); await sub();
  console.log('voci:', JSON.stringify(await p.evaluate(() => Object.values(window.__store.costiCantiere || {}).map(v => [v.tipo, v.pagatoDa, v.importo]))));
  console.log('PAGINA:', (await p.innerText('#app')).replace(/\s+/g, ' ').slice(0, 1400));
  await p.screenshot({path: '/tmp/cantiere.png', fullPage: true});
  const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 30000}), p.click('[data-cantxls]')]); await dl.saveAs('/tmp/cantiere.xlsx'); console.log('excel:', dl.suggestedFilename());
  await p.click('[data-cantsel=""]'); await p.waitForTimeout(300); console.log('ELENCO:', (await p.innerText('#app')).replace(/\s+/g, ' ').slice(-300));
  console.log('errori', errs); await b.close(); srv.close();
})();
