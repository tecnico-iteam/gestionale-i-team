// Prova: Gestione → ✉️ Lettere: nuova lettera da cliente + modello, salva, scarica il PDF su carta intestata
const {chromium} = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const root = process.cwd();
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8766);
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true}); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({path: '/tmp/node_modules/jspdf/dist/jspdf.umd.min.js', contentType: 'text/javascript'}));
  await p.route(/^https:\/\/(?!cdnjs)/, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid:'u1', email:'carone.t46@gmail.com', emailVerified:true, displayName:'Tommaso Carone'};
    Object.assign(window.__store, {config: {impostazioni: {tecnici: [{nome: 'Andrea', codice: 'T01'}], iban: 'IT60X0542811101000000123456'}},
      clienti: {c1: {nome: 'Condominio Le Rose', indirizzo: 'Via Roma 10', citta: 'Torino', cap: '10100', email: 'amm@lerose.it'}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType:'text/javascript'}));
  await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(600);
  await p.click('#gGoogle'); await p.waitForTimeout(900);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(400);
  await p.click('[data-tab="altro"]'); await p.waitForTimeout(300);
  await p.click('[data-altro="lettere"]'); await p.waitForTimeout(300);
  await p.click('[data-lett="new"]'); await p.waitForTimeout(300);
  await p.selectOption('.dlg select[data-k="modello"]', 'Sollecito di pagamento'); await p.waitForTimeout(300);
  await p.selectOption('.dlg select[data-k="clienteId"]', 'c1'); await p.waitForTimeout(300);
  const dest = await p.inputValue('.dlg textarea[data-k="destinatario"]'); console.log('destinatario:', JSON.stringify(dest));
  console.log('oggetto:', await p.inputValue('.dlg [data-k="oggetto"]'));
  await p.screenshot({path: '/tmp/lettera-modulo.png', fullPage: false});
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(600);
  console.log('salvate:', await p.evaluate(() => Object.values(window.__store.comunicazioni || {}).map(x => x.numero + " " + x.oggetto)));
  const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 60000}), p.click('.dlg [data-a="pdf"]')]);
  await dl.saveAs('/tmp/lettera-esempio.pdf'); console.log('file:', dl.suggestedFilename());
  await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove())); await p.waitForTimeout(300);
  await p.screenshot({path: '/tmp/lettere-elenco.png'});
  console.log('errori', errs); await b.close(); srv.close();
})();
