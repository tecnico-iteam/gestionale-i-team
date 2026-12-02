// Prova: impegni personali dei dipendenti nel calendario (ufficio e tecnico). Dati finti.
const {chromium} = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const T = new Date(), iso = d => d.toISOString().slice(0, 10), add = n => { const d = new Date(T); d.setDate(d.getDate() + n); return iso(d); };
  const oggi = iso(T), domani = add(1);
  const dati = {
    utenti: {u1:{email:'carone.t46@gmail.com', nome:'Tommy', ruolo:'admin', attivo:true},
      u2:{email:'mario@utenti.iteamservice.it', nome:'Mario Rossi', ruolo:'tecnico', attivo:true, tecnico:'Mario Rossi'},
      u3:{email:'irene@utenti.iteamservice.it', nome:'Irene', ruolo:'ufficio', attivo:true, contabilita:true},
      u4:{email:'ale@utenti.iteamservice.it', nome:'Alessandro', ruolo:'tecnico_preventivatore', attivo:true, tecnico:'Mario Rossi'}},
    config: {impostazioni: {tecnici:[{nome:'Mario Rossi', codice:'T01'}], costoOra:45, costoInterno:25, postazioni:['Tommy','Irene','Alessandro'], fornitori:[{nome:'Erredi', telefono:'3331112222', email:'ordini@erredi.test', referente:'Luca'}]}},
    clienti: {c1:{nome:'Cliente Prova', telefono:'3330000000', email:'cliente@prova.test', indirizzo:'Via Test 1', citta:'Vinovo'}},
    impianti: {i1:{clienteId:'c1', tipo:'Canalizzato', marca:'General', modello:'ARXCO', gas:'R410A', caricaKg:3, dataInstallazione:'2024-01-10', ultimoControlloPerdite:'2025-06-01', potenza:'14 kW'}, i2:{clienteId:'c1', tipo:'Split', marca:'Fujitsu', gas:'R32', caricaKg:1, potenza:'9000 BTU'}},
    magazzino: {m1:{descrizione:'Tubo rame 3/8 isolato', codice:'RAME38', quantita:2, scortaMinima:5, unita:'m', prezzoAcquisto:4, prezzoVendita:9, fornitore:'Sacchi'},
      m2:{descrizione:'Staffa unità esterna', codice:'STAFFA45', quantita:10, scortaMinima:2, unita:'pz', prezzoAcquisto:12, prezzoVendita:25, fornitore:'Erredi', furgoni:{'Mario Rossi':3}}},
    listino: {lx:{items:[{marca:'Erredi', codice:'ER-RAME38', descrizione:'Tubo rame 3/8 isolato 9 mm', prezzo:6, costo:3.2},
      {marca:'Sacchi', codice:'SA-RAME38X', descrizione:'Rame 3/8 isolato rotolo', prezzo:7, costo:3.9}]}},
    interventi: {x1:{clienteId:'c1', impiantoId:'i1', data:oggi, tipo:'Manutenzione', tecnico:'Mario Rossi', stato:'Completato', inizioPos:{lat:44.95,lng:7.63,acc:12,il:T.toISOString()},
        rapportino:{inizio:'09:00', fine:'11:00', minutiLavoro:120, lavori:['Pulizia filtri unità interna'], materiali:[{articoloId:'m2', descrizione:'Staffa unità esterna', qta:1, prezzo:25, costo:12, unita:'pz'}], esito:'Risolto', inviatoIl:T.toISOString(), finePos:{lat:44.95,lng:7.63,acc:8,il:T.toISOString()}}},
      x2:{clienteId:'c1', impiantoId:'i1', data:domani, ora:'09:00', tipo:'Manutenzione', tecnico:'Mario Rossi', stato:'Programmato', materialiPrevisti:[{articoloId:'m2', qta:5}, {articoloId:'m1', qta:2}]},
      x3:{clienteId:'c1', impiantoId:'i1', data:oggi, ora:'15:00', tipo:'Riparazione', tecnico:'Mario Rossi', stato:'Programmato'}},
    fatture: {f1:{clienteId:'c1', numero:'12/2026', data:add(-60), scadenza:add(-30), imponibile:500, iva:'22', interventoId:'x1'}},
    preventivi: {p1:{clienteId:'c1', numero:'3/2026', data:oggi, stato:'Accettato', iva:'22', righe:[{descrizione:'ER-RAME38 - Tubo rame 3/8 isolato 9 mm', codice:'ER-RAME38', qta:10, prezzo:6, costo:3.2}, {descrizione:'Manodopera tecnico (a ore) (4 h × € 45,00)', qta:4, prezzo:45, unita:'ore'}]}},
    fgasOps: {o1:{impiantoId:'i1', clienteId:'c1', data:add(-26), operazione:'Controllo perdite', gas:'R410A', perdite:'no', tecnico:'Mario Rossi', comunicato:false}},
    calendariFeed: {impostazioni: {icloudUrl:'webcal://p01-caldav.icloud.com/published/2/prova', importato: T.toISOString()}},
    eventiCal: {e1:{titolo:'Manutenzione Cliente Prova', luogo:'Via Test 1', data:domani, ora:'10:30', oraFine:'11:30', fonte:'iPhone'},
      e2:{titolo:'Dentista', data:domani, ora:'18:00', fonte:'iPhone'}, e3:{titolo:'Cantiere Bianchi', data:add(5), dataFine:add(7), ora:'', fonte:'iPhone'}},
    impegni: {g1:{tecnico:'Mario Rossi', tipo:'Visita medica', data:domani, ora:'14:00', oraFine:'15:30', descrizione:'Dentista', uid:'u2', permesso:false},
      g2:{tecnico:'Irene', tipo:'Appuntamento', data:oggi, giornata:true, uid:'u3'}},
    contratti: {k1:{clienteId:'c1', canone:150, scadenza:add(10), durataMesi:12, rinnovoAuto:true, stato:'Attivo', inizio:add(-355)}}
  };
  const apri = async (utente, qs = '') => {
    const ctx = await b.newContext({viewport:{width:400,height:860}, deviceScaleFactor:2, permissions:['geolocation'], geolocation:{latitude:44.95, longitude:7.63}});
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.route(/^https:\/\//, r => r.fulfill({body: '', contentType: 'text/javascript'}));
    await p.addInitScript({path: 'test/fbmock.js'});
    await p.addInitScript(([u, pr]) => { window.__nextUser = u;
      const t = setInterval(() => { if (window.firebase && window.firebase.firestore && !window.firebase.firestore.FieldValue) window.firebase.firestore.FieldValue = {delete: () => undefined}; if (window.__store && !window.__fatto) { window.__fatto = 1; Object.assign(window.__store, JSON.parse(pr)); } }, 1); setTimeout(() => clearInterval(t), 3000); }, [utente, JSON.stringify(dati)]);
    await p.route('**/firebase-config.js', r => r.fulfill({body: 'window.FIREBASE_CONFIG={apiKey:"x",projectId:"p",storageBucket:"b"};', contentType:'text/javascript'}));
    await p.goto('file://' + process.cwd() + '/index.html' + qs); await p.waitForTimeout(500);
    await p.click('#gGoogle'); await p.waitForTimeout(900);
    return p;
  };
  const txt = async (p, s) => (await p.innerText(s)).replace(/\s+/g, ' ');
  const p = await apri({uid:'u1', email:'carone.t46@gmail.com', emailVerified:true, displayName:'Tommaso Carone', providerData:[{providerId:'google.com'}]});
  await p.click('[data-mode="ufficio"] >> nth=0').catch(()=>{}); await p.waitForTimeout(500);
  await p.click('[data-tab="calendario"]'); await p.waitForTimeout(300);
  await p.click(`[data-cald="${domani}"]`); await p.waitForTimeout(300);
  console.log('Finestra domani (ufficio):', (await txt(p, '.ov')).slice(0, 300));
  await p.click('.ov [data-a="imp"]'); await p.waitForTimeout(300);
  await p.selectOption('.ov [data-k="tecnico"]', 'Mario Rossi'); await p.waitForTimeout(200);
  await p.fill('.ov [data-k="ora"]', '09:00'); await p.fill('.ov [data-k="oraFine"]', '10:00');
  await p.check('.ov [data-k="permesso"]');
  console.log('Avviso lavori:', (await txt(p, '.ov')).match(/⚠️[^.]*/)?.[0]);
  await p.screenshot({path:'/tmp/imp-form.png'});
  await p.click('.ov .btn.pri'); await p.waitForTimeout(600);
  const st = await p.evaluate(() => ({imp: Object.entries(window.__store.impegni || {}).map(([k, v]) => k + ':' + v.tecnico + ' ' + v.ora + '-' + v.oraFine + ' perm=' + v.permesso), ore: Object.entries(window.__store.oreLibere || {}).map(([k, v]) => k + ':' + v.tipo + ' ' + v.minuti)}));
  console.log('Salvati:', JSON.stringify(st));
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  await p.click(`[data-cald="${domani}"]`); await p.waitForTimeout(300); await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  console.log('Calendario mese:', (await txt(p, '.cal')).slice(0, 200));
  await p.screenshot({path:'/tmp/imp-cal.png', fullPage:true});
  await p.click('.ov [data-a="x"]').catch(()=>{});
  await p.click('[data-tab="interventi"]').catch(()=>{}); await p.waitForTimeout(200);
  await p.click('[data-tab="calendario"]'); await p.waitForTimeout(200); await p.click(`[data-cald="${domani}"]`); await p.waitForTimeout(300); await p.click('.ov [data-a="nuovo"]'); await p.waitForTimeout(300);
  await p.selectOption('.ov [data-k="tecnico"]', 'Mario Rossi'); await p.waitForTimeout(200);
  console.log('Avviso nell\'intervento:', (await txt(p, '.ov')).match(/⚠️.*?\)/g));
  await p.evaluate(() => document.querySelectorAll('.ov').forEach(o => o.remove()));
  const t = await apri({uid:'u2', email:'mario@utenti.iteamservice.it', emailVerified:true, displayName:'Mario Rossi', providerData:[{providerId:'password'}]});
  await t.waitForTimeout(300);
  console.log('Settimana tecnico:', (await txt(t, '.sett')).slice(0, 200));
  await t.click(`[data-tecg="${domani}"]`); await t.waitForTimeout(300);
  console.log('Giorno tecnico:', (await txt(t, '.tecpage')).slice(0, 500));
  await t.screenshot({path:'/tmp/imp-tec.png', fullPage:true});
  await t.click('[data-impnew]'); await t.waitForTimeout(300);
  console.log('Campo chi per tecnico:', await t.$('.ov [data-k="tecnico"]') ? 'SI (errore)' : 'no (giusto)');
  await t.selectOption('.ov [data-k="tipo"]', 'Permesso'); await t.waitForTimeout(200); await t.fill('.ov [data-k="ora"]', '16:00'); await t.fill('.ov [data-k="oraFine"]', '17:00'); console.log('Spunta permesso automatica:', await t.isChecked('.ov [data-k="permesso"]'));
  await t.click('.ov .btn.pri'); await t.waitForTimeout(600);
  console.log('Ore permesso tecnico:', await t.evaluate(() => (window.__S.oreLibere || []).map(o => o.id + ' ' + o.tipo + ' ' + o.minuti).join(' | ')));
  console.log('Impegni tecnico:', await t.evaluate(() => (window.__S.impegni || []).map(e => e.tecnico + ' ' + e.tipo + ' ' + (e.ora || 'giorno')).join(' | ')));
  console.log('Errori:', errs.length ? errs : 'nessuno');
  await b.close();
})();
