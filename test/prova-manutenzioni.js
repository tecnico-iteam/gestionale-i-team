// Prova: Gestione → 🛠️ Manutenzioni (cliente, data, ore → calendario). Dati finti.
const {chromium} = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); })).listen(8779);
  const add = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, 0) + '-' + String(d.getDate()).padStart(2, 0); };
  let ko = 0; const ok = (n, c, x = '') => { if (!c) ko++; console.log(c ? 'OK ' : 'KO ', n, c ? '' : x); };
  const b = await chromium.launch(), errs = [], p = await (await b.newContext({viewport: {width: 1300, height: 850}})).newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'})); await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(d => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'}; Object.assign(window.__store, d); }, {
    config: {impostazioni: {tecnici: [{nome: 'Andrea', codice: 'T01'}]}}, clienti: {c1: {nome: 'Condominio Rose', indirizzo: 'Via Test 1', citta: 'Torino', telefono: '3330000000', recente: true}},
    interventi: {x1: {clienteId: 'c1', tipo: 'Manutenzione', data: add(-40), tecnico: 'Andrea', stato: 'Completato', verificato: true}, x2: {clienteId: 'c1', tipo: 'Riparazione', data: add(3), tecnico: 'Andrea', stato: 'Programmato'}}});
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8779/index.html'); await p.waitForTimeout(600); await p.click('#gGoogle'); await p.waitForTimeout(900); await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  const ints = () => p.evaluate(() => window.__store.interventi), salva = async () => { await p.click('.dlg button[type=submit]'); await p.waitForTimeout(500); };
  await p.click('[data-tab="altro"]'); await p.click('main [data-altro="manut"]'); await p.waitForTimeout(300);
  await p.click('[data-mannew]'); await p.waitForTimeout(200); await p.selectOption('.dlg select[data-k="clienteId"]', 'c1'); await p.waitForTimeout(200); await p.screenshot({path: '/tmp/man1.png'});
  await p.fill('.dlg [data-k="data"]', add(1)); await salva(); ok('senza ore non salva', await p.isVisible('.dlg'));
  await p.fill('.dlg [data-k="ore"]', '2.5'); await salva();
  let m = Object.entries(await ints()).find(([, x]) => x.orePreviste); ok('salvata come intervento', m && m[1].data === add(1) && m[1].orePreviste === 2.5 && m[1].tipo === 'Manutenzione' && m[1].stato === 'Programmato' && m[1].promemoria === false, JSON.stringify(m));
  await p.click('[data-mannew]'); await p.waitForTimeout(200); await p.fill('.dlg [data-k="nuovoNome"]', 'Mario'); await p.fill('.dlg [data-k="nuovoCognome"]', 'Rossi'); await p.fill('.dlg [data-k="data"]', add(2)); await p.fill('.dlg [data-k="ore"]', '3'); await salva();
  ok('cliente nuovo creato', Object.values(await p.evaluate(() => window.__store.clienti)).some(c => c.nome === 'Mario Rossi')); ok('due da fare', await p.locator('.xls tbody tr').count() === 2); await p.waitForTimeout(3000); await p.screenshot({path: '/tmp/man2.png'});
  await p.fill(`[data-mancell="${m[0]}|data"]`, add(0)); await p.waitForTimeout(400); const o = p.locator(`[data-mancell="${m[0]}|orePreviste"]`); await o.fill('4'); await o.blur(); await p.waitForTimeout(400);
  { const x = (await ints())[m[0]]; ok('data e ore cambiate dalla tabella', x.data === add(0) && x.orePreviste === 4 && x.clienteId === 'c1', JSON.stringify(x)); }
  await p.click('[data-manf="fatte"]'); ok('una fatta', await p.locator('.xls tbody tr').count() === 1);
  await p.click('[data-tab="calendario"]'); await p.waitForTimeout(300); const g = p.locator(`.cal [data-cald="${add(0)}"]`); ok('nel calendario oggi', (await g.innerText()).includes('Condominio'), await g.innerText()); await g.click(); await p.waitForTimeout(300);
  ok('ore nel giorno', (await p.innerText('.ov')).includes('4 h previste'), await p.innerText('.ov')); await p.screenshot({path: '/tmp/man3.png'});
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(x => x.remove())); await p.click('main button[data-altro="manut"]'); await p.waitForTimeout(200); await p.click('[data-manf="dafare"]'); await p.click(`.xls [data-int="${m[0]}"]`); await p.waitForTimeout(300); ok('si apre l\'appuntamento', (await p.innerText('.ov')).includes('Tempo previsto'));
  await p.click('.ov [data-a="edit"]'); await p.waitForTimeout(300); ok('ore nel modulo', await p.inputValue('.dlg [data-k="orePreviste"]') === '4'); await p.selectOption('.dlg select[data-k="tecnico"]', 'Andrea'); await p.waitForTimeout(200); await salva();
  { const x = (await ints())[m[0]]; ok('tecnico messo, ore restano', x.tecnico === 'Andrea' && x.orePreviste === 4, JSON.stringify(x)); }
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(x => x.remove())); await p.setViewportSize({width: 390, height: 800}); await p.waitForTimeout(200); await p.screenshot({path: '/tmp/man4.png'}); ok('telefono senza sbordare', await p.evaluate(() => document.documentElement.scrollWidth <= 392));
  console.log(ko ? 'FALLITE ' + ko : 'TUTTO OK', 'errori', errs); await b.close(); srv.close();
})();
