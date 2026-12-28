// Prova: ✉️ Invia preventivo a più destinatari + copia (Cc), indirizzo sbagliato bloccato, destinatari ricordati nel cliente. Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8791);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const ctx = await b.newContext({viewport: {width: 1300, height: 900}, acceptDownloads: true}); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({path: '/tmp/node_modules/jspdf/dist/jspdf.umd.min.js', contentType: 'text/javascript'}));
  await p.route(/^https:\/\/(?!cdnjs)/, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    window.__condiviso = null; navigator.canShare = d => !!(d && d.files); navigator.share = async d => { window.__condiviso = {n: d.files.length, nome: d.files[0].name, tipo: d.files[0].type, kb: Math.round(d.files[0].size / 1024), titolo: d.title}; };
    Object.assign(window.__store, {clienti: {c1: {nome: 'Mario Rossi', recente: true}}, preventivi: {p1: {clienteId: 'c1', numero: '7/2026', data: '2026-12-03', oggetto: 'Climatizzatore', stato: 'Bozza', iva: '22', righe: [{descrizione: 'Split 9000', qta: 1, prezzo: 900}]}},
      utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8791/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  await p.click('[data-tab="documenti"]'); await p.waitForTimeout(300); await p.click('[data-doc="preventivi"]'); await p.waitForTimeout(300);
  await p.click('[data-prev="p1"]'); await p.waitForTimeout(400);
  await p.click('.ov [data-a="mail"]'); await p.waitForTimeout(500);
  await p.fill('.dlg [data-k="email"]', 'mario.rossi@esempio.it');
  await p.fill('.dlg [data-k="altri"]', 'amministrazione@cliente.it, geometra@studio'); await p.fill('.dlg [data-k="cc"]', 'ufficio@iteamservice.it'); await p.waitForTimeout(300);
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(800);
  console.log('indirizzo sbagliato bloccato:', await p.locator('.dlg').count() === 1, '·', (await p.innerText('body')).match(/Controlla questi indirizzi[^\n]*/)?.[0]);
  await p.fill('.dlg [data-k="altri"]', 'amministrazione@cliente.it; geometra@studio.it'); await p.waitForTimeout(300);
  await p.screenshot({path: '/tmp/prev-mail-piu.png'});
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(1500);
  console.log('condiviso:', JSON.stringify(await p.evaluate(() => window.__condiviso)));
  console.log('preventivo:', JSON.stringify(await p.evaluate(() => [window.__store.preventivi.p1.inviatoA, window.__store.preventivi.p1.inviatoCc, window.__store.preventivi.p1.stato])));
  console.log('cliente:', JSON.stringify(await p.evaluate(() => { const c = window.__store.clienti.c1; return [c.email, c.emailAltri, c.emailCc]; })));
  console.log('scheda:', (await p.innerText('.ov')).match(/Inviato per email[^\n]*/)?.[0]);
  // seconda volta: i destinatari in più sono già scritti
  await p.click('.ov [data-a="mail"]'); await p.waitForTimeout(500);
  console.log('precompilati:', await p.inputValue('.dlg [data-k="altri"]'), '|', await p.inputValue('.dlg [data-k="cc"]'));
  console.log('errori', errs); await b.close(); srv.close();
})();
