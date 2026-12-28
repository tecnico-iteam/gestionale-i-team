// Prova: ↩ note di credito sulle vendite. Nota da 1.000 € che annulla la fattura; nota parziale; fattura già pagata (cliente a credito);
// fattura a rate (scala dall'ultima); nota eliminata = la fattura torna da incassare. Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8797);
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? 'ok ' : 'KO ', n, x === undefined ? '' : JSON.stringify(x)); };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1400, height: 1000}})).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    const y = new Date().getFullYear(), d = y + '-01-0', F = (n, x) => ({numero: n + '/' + y, data: d + n, clienteId: 'c1', imponibile: 1000, iva: '0', scadenza: y + '-02-0' + n, metodo: 'Bonifico', ...x});
    Object.assign(window.__store, {clienti: {c1: {nome: 'Cliente Prova'}, c2: {nome: 'Altro Cliente'}}, fatture: {f1: F(1), f2: F(2), f3: F(3, {pagata: true, dataPagamento: d + '5'}),
      f4: F(4, {rate: [{scadenza: y + '-02-01', importo: 500, pagata: false}, {scadenza: y + '-03-01', importo: 500, pagata: false}]}), f5: F(5, {clienteId: 'c2', pagamenti: [{data: d + '6', importo: 400}], incassato: 400})},
      utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8797/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-tab="altro"]'); await p.waitForTimeout(300); await p.click('[data-altro="contab"]'); await p.waitForTimeout(500);
  const sez = async s => { await p.click(`[data-consez="${s}"]`); await p.waitForTimeout(400); };
  const st = () => p.evaluate(() => window.__store.fatture), txt = async s => (await p.innerText(s)).replace(/\s+/g, ' ');
  const daInc = async () => { await sez('vendite'); return txt('.tile[data-convf="dainc"] >> nth=0'); };
  const nota = async (id, imp) => { await sez('vendite'); await p.click(`[data-ncda="${id}"]`); await p.waitForTimeout(300);
    if (imp) { await p.fill('.dlg [data-k="imponibile"]', String(imp)); await p.waitForTimeout(150); } };
  const salva = async () => { await p.click('.dlg button[type=submit]'); await p.waitForTimeout(600); };
  const notaDi = async id => Object.entries(await st()).find(([, x]) => x.ncFatturaId === id);
  ok('prima da incassare 3.600', /3\.?600,00/.test(await daInc()), await daInc());
  // 1) annulla tutta la fattura
  await nota('f1'); const pre = await txt('.dlg'); ok('anteprima annulla', /annulla la fattura/.test(pre)); await p.screenshot({path: '/tmp/nc-form.png'}); await salva();
  let [, n1] = await notaDi('f1'); ok('nota salvata', n1.imponibile === -1000 && n1.tipo === 'Nota di credito' && n1.pagata && n1.clienteId === 'c1', [n1.numero, n1.imponibile, n1.descrizione]);
  ok('fattura f1 stornata', /Stornata/.test(await txt('[data-fat="f1"]'))); ok('da incassare 2.600', /2\.?600,00/.test(await daInc()), await daInc());
  // 2) parziale, poi saldata
  await nota('f2', 200); ok('restano 800', /800,00/.test(await txt('.dlg'))); await salva();
  ok('card f2', /da incassare 800,00/.test(await txt('[data-fat="f2"]')), await txt('[data-fat="f2"]'));
  await sez('scad'); ok('scadenziario f2 = 800', /800,00/.test(await txt('tr:has([data-scadok="fatture|f2"])')), await txt('tr:has([data-scadok="fatture|f2"])'));
  ok('f1 fuori dallo scadenziario', !await p.$('[data-scadok="fatture|f1"]'));
  await p.click('[data-scadok="fatture|f2"]'); await p.waitForTimeout(500); let f2 = (await st()).f2; ok('f2 saldata con 800', f2.pagata && f2.incassato === 800, [f2.pagata, f2.incassato]);
  // 3) già pagata
  await nota('f3'); ok('avviso credito', /a credito di 1\.?000,00/.test(await txt('.dlg'))); await salva(); ok('card f3 credito', /a credito di 1\.?000,00/.test(await txt('[data-fat="f3"]')));
  // 4) rate: 700 → la seconda sparisce, la prima diventa 300
  await nota('f4', 700); await salva(); await sez('scad');
  ok('rate nette', /300,00/.test(await txt('tr:has([data-scadok="fatture|f4#0"])')) && !await p.$('[data-scadok="fatture|f4#1"]'));
  await p.click('[data-scadok="fatture|f4#0"]'); await p.waitForTimeout(500); let f4 = (await st()).f4; ok('f4 saldata', f4.pagata && f4.incassato === 300, [f4.pagata, f4.incassato]);
  await sez('vendite'); await p.click('[data-fat="f4"]'); await p.waitForTimeout(300); await salva(); f4 = (await st()).f4; ok('f4 riaperta e salvata non cambia', f4.pagata && f4.incassato === 300, [f4.pagata, f4.incassato, f4.rate.map(r => r.importo)]);
  // 5) con acconto 400: nota 600 → saldata; poi elimino la nota → torna 600
  await nota('f5', 600); await salva(); ok('f5 saldata', /Saldata/.test(await txt('[data-fat="f5"]')), await txt('[data-fat="f5"]')); ok('niente da incassare', /^0,00/.test(await daInc()), await daInc());
  await p.screenshot({path: '/tmp/nc-vendite.png', fullPage: true});
  let [idn] = await notaDi('f5'); await p.click(`[data-fat="${idn}"]`); await p.waitForTimeout(300); ok('modulo nota in positivo', await p.inputValue('.dlg [data-k="imponibile"]') === '600');
  await p.click('.dlg [data-a="del"]'); await p.waitForTimeout(500); const si = p.locator('.ov button.bad, .ov [data-a="y"], .ov [data-a="ok"]').last(); if (await notaDi('f5')) { await si.click().catch(() => {}); await p.waitForTimeout(600); }
  ok('nota eliminata', !await notaDi('f5')); await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove())); ok('f5 torna 600', /600,00/.test(await daInc()), await daInc());
  let [idn2] = await notaDi('f2'); await p.click(`[data-fat="${idn2}"]`); await p.waitForTimeout(300); await p.selectOption('.dlg [data-k="ncFatturaId"]', ''); await p.waitForTimeout(200); await salva();
  f2 = (await st()).f2; ok('nota scollegata: f2 riaperta', f2.pagata === false); ok('da incassare 600 + 200', /800,00/.test(await daInc()), await daInc());
  // nota nuova dal pulsante, senza fattura
  await p.click('[data-contab="newnc"]'); await p.waitForTimeout(300); await p.selectOption('.dlg [data-k="clienteId"]', 'c2'); await p.waitForTimeout(200); await p.fill('.dlg [data-k="imponibile"]', '50'); await salva();
  ok('nota libera', Object.values(await st()).some(x => x.imponibile === -50 && !x.ncFatturaId));
  await sez('tabella'); ok('tabella', /Note di credito/.test(await txt('table.xls thead')) && await p.$('[data-tnew="nota"]')); await p.screenshot({path: '/tmp/nc-tab.png'});
  for (const s of ['riepilogo', 'crediti', 'prev', 'scad']) await sez(s);
  ok('nessun errore', !errs.length, errs); console.log(ko ? ko + ' KO' : 'TUTTO OK'); await b.close(); srv.close();
})().catch(e => { console.log('ERRORE', e.message.slice(0, 600)); process.exit(1); });
