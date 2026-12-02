// Prova: rate con importi diversi nel modulo della fattura di vendita (come gli acquisti), Tabella e scadenziario. Dati finti.
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1300, height: 900}, deviceScaleFactor: 1})).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(d => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    const t = setInterval(() => { if (window.firebase && window.firebase.firestore && !window.firebase.firestore.FieldValue) window.firebase.firestore.FieldValue = {delete: () => undefined}; if (window.__store && !window.__fatto) { window.__fatto = 1; Object.assign(window.__store, d); } }, 1); setTimeout(() => clearInterval(t), 3000); },
    {utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}, clienti: {c1: {nome: 'Cliente Prova'}},
     fatture: {f1: {clienteId: 'c1', numero: '50/2026', data: '2026-11-30', imponibile: 1000, iva: '22', termini: '30/60/90 gg FM', metodo: 'Bonifico'}}});
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p",storageBucket:"b"};', contentType: 'text/javascript'}));
  await p.goto('file://' + process.cwd() + '/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(900);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.evaluate(() => { ui.tab = "altro"; ui.altro = "contab"; ui.conSez = "tabella"; render(); }).catch(() => {});
  await p.click('[data-tab="altro"]').catch(() => {}); await p.waitForTimeout(200);
  await p.click('[data-altro="contab"]').catch(() => {}); await p.waitForTimeout(200);
  await p.click('[data-consez="tabella"]').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-topen="fatture|f1"]'); await p.waitForTimeout(300);
  console.log('Rate proposte dai termini:', await p.inputValue('.ov [data-k="rateN"]').catch(() => '?'));
  await p.selectOption('.ov [data-k="termini"]', '30/60/90 gg FM'); await p.waitForTimeout(200);
  console.log('Dopo aver scelto 30/60/90:', await p.inputValue('.ov [data-k="rateN"]'));
  console.log('Piano proposto:', await p.$$eval('.ov input[type=date], .ov input[type=number]', l => l.filter(x => x.offsetParent).map(x => x.value).join(' ')));
  await p.fill('.ov [data-k="rataI0"]', '600'); await p.fill('.ov [data-k="rataI1"]', '400'); await p.fill('.ov [data-k="rataI2"]', '220'); await p.waitForTimeout(100);
  await p.click('.ov [data-k="rataS0"]'); await p.waitForTimeout(200);

  await p.screenshot({path: '/tmp/rate-form.png'});
  await p.click('.ov .btn.pri'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  console.log('Salvata:', await p.evaluate(() => JSON.stringify(window.__store.fatture.f1.rate.map(r => r.scadenza + ' ' + r.importo)) + ' scad=' + window.__store.fatture.f1.scadenza));
  console.log('Riga tabella:', (await p.innerText('.xls tbody tr >> nth=0')).replace(/\s+/g, ' ').match(/\d\/\d incassate/)?.[0]);
  require('fs').writeFileSync('/tmp/fattura-prova.pdf', '%PDF-1.4 prova');
  await p.click('[data-tnew="vendite"]'); await p.waitForTimeout(300);
  await p.selectOption('.ov [data-k="clienteId"]', 'c1'); await p.fill('.ov [data-k="imponibile"]', '500');
  const [fc0] = await Promise.all([p.waitForEvent('filechooser'), p.click('.ov [data-fatfileform]')]); await fc0.setFiles('/tmp/fattura-prova.pdf'); await p.waitForTimeout(800); await p.waitForTimeout(800);
  console.log('Nel modulo:', await p.innerText('#fatFileLab'));
  await p.screenshot({path: '/tmp/fat-form.png'});
  await p.click('.ov .btn.pri'); await p.waitForTimeout(500); await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  console.log('Nuova fattura con file:', await p.evaluate(() => Object.entries(window.__store.fatture).filter(([k]) => k !== 'f1').map(([k, f]) => f.numero + ' ' + f.imponibile + ' ' + (f.file && f.file.nome) + ' allegato=' + ('allegato' in f)).join(' | ')));
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-fatfile="f1"]')]); await fc.setFiles('/tmp/fattura-prova.pdf'); await p.waitForTimeout(800);
  console.log('Allegato:', await p.evaluate(() => JSON.stringify(window.__store.fatture.f1.file)), '| cella:', (await p.innerText('.xls tbody tr >> nth=0')).includes('Apri'));
  await p.click('[data-consez="scad"]'); await p.waitForTimeout(400);
  const tx = (await p.innerText('main, body')).replace(/\s+/g, ' ');
  console.log('Scadenziario:', tx.match(/Fatt\. 50\/2026 · rata \d\/3/g), tx.match(/Da incassare [\d.,]+ €/)?.[0]);
  await p.click('[data-scadok="fatture|f1#0"]'); await p.waitForTimeout(500);
  console.log('Dopo incasso rata 1:', await p.evaluate(() => { const f = window.__store.fatture.f1; return JSON.stringify({pagata: f.pagata, incassato: f.incassato, scad: f.scadenza, rate: f.rate.map(r => r.pagata)}); }));
  console.log('Errori:', errs.length ? errs : 'nessuno'); await b.close();
})();
