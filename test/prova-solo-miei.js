// Prova: il tecnico (ruolo "tecnico") scarica e vede SOLO i lavori a lui assegnati; niente "Lavori da assegnare"; niente scadenze dell'azienda.
// L'ufficio salva tecKey su ogni lavoro. Più scripts/tec-key.js con un finto database. Dati finti.
const {chromium} = require('playwright');
const assert = (c, m) => { if (!c) { console.log('ERRORE:', m); process.exitCode = 1; } else console.log('ok -', m); };
(async () => {
  // 1) script
  const {tecKey, allinea} = require('../scripts/tec-key.js');
  assert(JSON.stringify(tecKey({tecnico:' Mario Rossi', tecnico2:'luca bianchi', altriTecnici:['Mario Rossi','Andrea']})) === '["andrea","luca bianchi","mario rossi"]', 'tecKey senza doppioni');
  assert(tecKey({cantiere:true, tecnico:'A', squadre:{'2026-01-05':{tecnico:'B', altri:['C']}}}).join() === 'a,b,c', 'tecKey con le squadre del cantiere');
  const mem = {interventi:{a:{tecnico:'Mario Rossi'}, b:{tecnico:'Luca', tecKey:['luca']}}, utenti:{u1:{ruolo:'tecnico', nome:'mario'}, u2:{ruolo:'tecnico', nome:'Zorro'}}, config:{impostazioni:{tecnici:[{nome:'Mario Rossi'}]}}};
  const ref = (c, id) => ({update: async p => Object.assign(mem[c][id], p)});
  const fdb = {collection: c => ({get: async () => ({size: Object.keys(mem[c]).length, docs: Object.entries(mem[c]).map(([id, x]) => ({id, ref: ref(c, id), data: () => x}))}),
      doc: id => ({get: async () => ({exists: !!mem[c][id], data: () => mem[c][id]})})}),
    batch: () => { const ops = []; return {update: (r, p) => ops.push([r, p]), commit: async () => { for (const [r, p] of ops) await r.update(p); }}; }};
  const log = []; const r = await allinea({db: fdb, log: m => log.push(m)});
  assert(r.n === 1 && mem.interventi.a.tecKey.join() === 'mario rossi', 'script: lavoro vecchio allineato, quello giusto non toccato');
  assert(mem.utenti.u1.tecnico === 'Mario Rossi' && r.senza === 1, 'script: account tecnico collegato al nome (uno da fare a mano)');
  assert(!/mario|zorro/i.test(log.join()), 'script: nel log niente nomi');

  // 2) app
  const b = await chromium.launch(); const errs = [];
  const oggi = new Date().toISOString().slice(0, 10);
  const dati = {
    utenti: {u1:{email:'carone.t46@gmail.com', nome:'Tommy', ruolo:'admin', attivo:true},
      u2:{email:'mario@utenti.iteamservice.it', nome:'Mario Rossi', ruolo:'tecnico', attivo:true, tecnico:'Mario Rossi'}},
    config: {impostazioni: {tecnici:[{nome:'Mario Rossi'}, {nome:'Luca Bianchi'}], postazioni:['Tommy']}},
    clienti: {c1:{nome:'Cliente Uno', recente:true}, c2:{nome:'Cliente Due', recente:true}},
    interventi: {
      x1:{clienteId:'c1', data:oggi, ora:'09:00', tipo:'Riparazione', tecnico:'Mario Rossi', stato:'Programmato', descrizione:'LAVORO-DI-MARIO'},
      x2:{clienteId:'c2', data:oggi, ora:'10:00', tipo:'Riparazione', tecnico:'Luca Bianchi', stato:'Programmato', descrizione:'LAVORO-DI-LUCA'},
      x3:{clienteId:'c2', data:oggi, ora:'11:00', tipo:'Riparazione', tecnico:'', stato:'Programmato', descrizione:'LAVORO-LIBERO'},
      x4:{clienteId:'c1', data:oggi, ora:'12:00', tipo:'Installazione', tecnico:'Luca Bianchi', altriTecnici:['Mario Rossi'], stato:'Programmato', descrizione:'LAVORO-INSIEME'}},
    scadenzeAzienda: {v1:{tipo:'voce', titolo:'SCADENZA-AZIENDA', cat:'Altro', giorno:15, mesi:[1,2,3,4,5,6,7,8,9,10,11,12], attiva:true}}
  };
  const apri = async utente => {
    const ctx = await b.newContext({viewport:{width:390,height:1100}});
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
    await p.addInitScript({path: 'test/fbmock.js'});
    await p.addInitScript(([u, pr]) => { window.__nextUser = u;
      const t = setInterval(() => { if (window.firebase && window.firebase.firestore && !window.firebase.firestore.FieldValue) window.firebase.firestore.FieldValue = {delete: () => undefined}; if (window.__store) { Object.assign(window.__store, JSON.parse(pr)); clearInterval(t); } }, 1); }, [utente, JSON.stringify(dati)]);
    await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p",storageBucket:"b"};', contentType:'text/javascript'}));
    await p.goto('file://' + process.cwd() + '/index.html'); await p.waitForTimeout(500);
    await p.click('#gGoogle'); await p.waitForTimeout(1200); return p;
  };
  const t = await apri({uid:'u2', email:'mario@utenti.iteamservice.it', emailVerified:true, displayName:'Mario Rossi', providerData:[{providerId:'password'}]});
  const ids = await t.evaluate(() => (window.__S ? window.__S.interventi.map(x => x.id).sort().join() : 'nessuno'));
  assert(ids === 'x1,x4', 'il tecnico ha in memoria solo i suoi lavori (anche quello dove è tra gli altri tecnici): ' + ids);
  const html = await t.content();
  assert(html.includes('LAVORO-DI-MARIO') && html.includes('LAVORO-INSIEME'), 'il tecnico vede i suoi lavori di oggi');
  assert(!html.includes('LAVORO-DI-LUCA') && !html.includes('LAVORO-LIBERO'), 'il tecnico non vede i lavori degli altri né quelli liberi');
  const menu = await t.$('[data-m="liberi"]'); assert(!menu, 'nel menu del tecnico non c\'è "Lavori da assegnare"');
  assert(!html.includes('SCADENZA-AZIENDA'), 'il tecnico non vede le scadenze dell\'azienda');

  const o = await apri({uid:'u1', email:'carone.t46@gmail.com', emailVerified:true, displayName:'Tommy', providerData:[{providerId:'google.com'}]});
  await o.waitForTimeout(3600);
  const st = await o.evaluate(() => Object.fromEntries(Object.entries(window.__store.interventi).map(([k, v]) => [k, (v.tecKey || null)])));
  assert(JSON.stringify(st.x4) === '["luca bianchi","mario rossi"]' && JSON.stringify(st.x3) === '[]', 'l\'ufficio allinea da solo l\'elenco dei tecnici sui lavori: ' + JSON.stringify(st));
  assert(!errs.length, 'nessun errore nelle pagine ' + errs.join(' | '));
  await b.close();
})();
