// Prova: preventivi con cliente non in rubrica, dati completi (azienda con P.IVA, condominio). Dati finti.
const {chromium} = require('playwright'); const fs = require('fs'), http = require('http'), path = require('path');
const srv = http.createServer((q, r) => { const f = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200); r.end(e ? '' : d); }); }).listen(8790);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext({viewport: {width: 1300, height: 900}})).newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route('https://cdnjs.cloudflare.com/**', r => r.fulfill({path: '/tmp/node_modules/jspdf/dist/jspdf.umd.min.js', contentType: 'text/javascript'}));
  await p.route(/^https:\/\/(?!cdnjs)/, r => r.fulfill({body: '', contentType: 'text/javascript'}));
  await p.addInitScript({path: 'test/fbmock.js'});
  await p.addInitScript(() => { window.__nextUser = {uid: 'u1', email: 'carone.t46@gmail.com', emailVerified: true, displayName: 'Tommaso Carone'};
    Object.assign(window.__store, {clienti: {c1: {nome: 'Cliente Esistente', recente: true}}, utenti: {u1: {email: 'carone.t46@gmail.com', nome: 'Tommaso Carone', ruolo: 'admin', attivo: true}}}); });
  await p.addInitScript(() => { if (!localStorage.getItem('qt')) localStorage.setItem('qt', JSON.stringify({clienteId: '', oggetto: '', iva: '22', note: '', righe: [{tipo: 'prod', descrizione: 'Prodotto prova', qta: 1, prezzo: 500, sconto: 0}]})); });
  await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p"};', contentType: 'text/javascript'}));
  await p.goto('http://localhost:8790/index.html'); await p.waitForTimeout(500); await p.click('#gGoogle'); await p.waitForTimeout(1000);
  await p.click('[data-mode="ufficio"] >> nth=0').catch(() => {}); await p.waitForTimeout(300);
  // 1) modulo del preventivo
  await p.click('[data-tab="documenti"]'); await p.waitForTimeout(300); await p.click('[data-doc="preventivi"]').catch(e => console.log('tab', e.message)); await p.waitForTimeout(300); await p.click('[data-a="newprev"]'); await p.waitForTimeout(300);
  await p.selectOption('.dlg select[data-k="nuovoTipo"]', 'Azienda'); await p.waitForTimeout(300);
  console.log('cognome nascosto per azienda:', await p.locator('.dlg [data-k="nuovoCognome"]').count() === 0);
  await p.fill('.dlg [data-k="nuovoNome"]', 'Rossi Impianti Srl'); await p.fill('.dlg [data-k="nuovoTel"]', '011 1234567'); await p.fill('.dlg [data-k="nuovoPiva"]', '01234567890');
  await p.fill('.dlg [data-k="nuovoCap"]', '10024'); await p.fill('.dlg [data-k="nuovoCitta"]', 'Moncalieri'); await p.fill('.dlg [data-k="nuovoRef"]', 'Sig. Verdi');
  await p.fill('.dlg [data-k="oggetto"]', 'Climatizzatore camera');
  await p.fill('.dlg [data-k="righe"] input >> nth=0', 'Split 9000').catch(async () => { await p.locator('.dlg input').filter({hasNot: p.locator('[data-k]')}).first().fill('Split 9000'); });
  await p.screenshot({path: '/tmp/prev-mano.png'});
  await p.click('.dlg button[type=submit]'); await p.waitForTimeout(700);
  const st = await p.evaluate(() => ({cli: Object.values(window.__store.clienti).map(c => [c.tipo, c.nome, c.telefono, c.piva, c.cap, c.citta, c.referente]), prev: Object.values(window.__store.preventivi || {}).map(x => [x.numero, x.clienteId, Object.keys(x).filter(k => k.startsWith('nuovo')).length])}));
  console.log('dopo modulo:', JSON.stringify(st));
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  // 2) preventivatore col listino
  await p.click('[data-doc="calc"]').catch(e => console.log('tab', e.message)); await p.waitForTimeout(400);
  const sel = await p.$('[data-qcli]'); console.log('trovato preventivatore:', !!sel);
  if (sel) { await p.selectOption('[data-qcli]', '__mano'); await p.waitForTimeout(300);
    await p.selectOption('[data-qnuovo="tipo"]', 'Condominio'); await p.waitForTimeout(300);
    await p.fill('[data-qnuovo="nome"]', 'Condominio Le Rose'); await p.fill('[data-qnuovo="piva"]', '97000000000'); await p.fill('[data-qnuovo="citta"]', 'Vinovo');
    await p.screenshot({path: '/tmp/quote-mano.png'});
    await p.click('[data-a="qprev"]').catch(e => console.log('crea', e.message)); await p.waitForTimeout(500); await p.click('.ov [data-a="qok"]').catch(() => {}); await p.waitForTimeout(800);
    console.log('dopo preventivatore:', JSON.stringify(await p.evaluate(() => ({cli: Object.values(window.__store.clienti).map(c => [c.tipo, c.nome, c.cognome, c.piva, c.citta]), prev: Object.values(window.__store.preventivi || {}).map(x => [x.numero, window.__store.clienti[x.clienteId]?.nome])}))));
  }
  console.log('errori', errs); await b.close(); srv.close();
})();
