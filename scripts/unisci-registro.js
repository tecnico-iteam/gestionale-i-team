// Unisce il "registro fatture" (clienti + lavori fatturati, preparato da Claude e arrivato cifrato con importa-sicuro.js) ai dati del gestionale.
// - clienti: trovati per P.IVA, codice fiscale o nome (anche "Cognome Nome"); ai clienti già presenti si AGGIUNGONO solo i dati mancanti, i nuovi si creano;
//   ogni cliente riceve `lavori` = [{numero, data, tipo, descrizione}] (storico dei lavori fatturati) e torna "recente".
// - fatture: quelle già nel gestionale (stesso numero e anno) vengono collegate al cliente giusto se non lo sono; quelle mancanti NON si creano
//   (il registro non ha gli importi): restano nello storico lavori del cliente.
// - impianti: per le installazioni si crea la scheda impianto (marca/modello se indicati), se il cliente non ne ha già una uguale.
// Nel registro dell'esecuzione (pubblico) si scrivono solo numeri, mai nomi o dati dei clienti.
"use strict";
const normPiva = v => String(v || "").replace(/^IT/i, "").replace(/\s/g, "").toUpperCase();
const normNome = v => String(v || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
const parole = v => String(v || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).sort().join(" ");
const normNum = v => { const m = String(v || "").match(/(\d+)\s*\/\s*(\d{2,4})/); return m ? `${+m[1]}/${m[2].slice(-2)}` : String(v || "").replace(/^\D+/, "").trim(); };
const vuoto = v => v === undefined || v === null || String(v).trim() === "";

async function unisciRegistro({db, registro, log = console.log, ora = new Date()}){
  const tutti = async col => (await db.collection(col).get()).docs.map(d => ({id: d.id, ...d.data()}));
  const clienti = await tutti("clienti"), fatture = await tutti("fatture"), impianti = await tutti("impianti");
  const st = {clientiTrovati: 0, clientiNuovi: 0, campiAggiunti: 0, fattureCollegate: 0, fattureGiaOk: 0, fattureNonNelGestionale: 0, impiantiNuovi: 0, impiantiGiaPresenti: 0};
  const reg = async (col, docId, azione, campi) => db.collection("registro").add({col, docId, azione, titolo: "Registro fatture", campi, chi: "Claude (registro fatture)", il: ora.toISOString()});
  const trova = c => clienti.find(x => c.piva && [x.piva, x.cf].some(v => normPiva(v) && normPiva(v) === normPiva(c.piva)))
    || clienti.find(x => c.cf && [x.piva, x.cf].some(v => normPiva(v) && normPiva(v) === normPiva(c.cf)))
    || clienti.find(x => c.nome && [x.nome, x.ragioneSociale].some(v => v && (normNome(v) === normNome(c.nome) || parole(v) === parole(c.nome))));
  // 1) clienti (una volta per cliente, con tutti i suoi lavori)
  const perCli = new Map();
  for (const r of registro.righe || []) { const k = normPiva(r.cliente.piva) || normPiva(r.cliente.cf) || normNome(r.cliente.nome); if (!k) continue;
    const g = perCli.get(k) || {cliente: {}, righe: []}; for (const [f, v] of Object.entries(r.cliente)) if (vuoto(g.cliente[f]) && !vuoto(v)) g.cliente[f] = v; g.righe.push(r); perCli.set(k, g); }
  const idDi = new Map();
  for (const [k, g] of perCli) {
    const c = g.cliente, lavori = g.righe.filter(r => r.numero).map(r => ({numero: r.numero, data: r.data || "", tipo: r.tipo || "Fattura", descrizione: r.descrizione || ""}))
      .sort((a, b) => (a.data || "").localeCompare(b.data || ""));
    const ultimo = lavori.reduce((m, l) => (l.data > m ? l.data : m), "");
    const ex = trova(c);
    if (ex) {
      st.clientiTrovati++;
      const agg = {};
      const proponi = {piva: c.piva ? normPiva(c.piva) : (c.cf || ""), cf: c.cf, indirizzo: c.indirizzo, cap: c.cap, citta: c.citta, provincia: c.provincia, telefono: c.telefono, referente: c.referente, tipo: c.tipo};
      for (const [f, v] of Object.entries(proponi)) if (vuoto(ex[f]) && !vuoto(v)) agg[f] = v;
      if (c.contatti && !String(ex.note || "").includes(c.contatti)) agg.note = [ex.note, "Contatti: " + c.contatti].filter(Boolean).join(" · ");
      const vecchi = Array.isArray(ex.lavori) ? ex.lavori : [], nuoviL = lavori.filter(l => !vecchi.some(v => normNum(v.numero) === normNum(l.numero) && (v.tipo || "") === (l.tipo || "")));
      if (nuoviL.length) agg.lavori = [...vecchi, ...nuoviL].sort((a, b) => (a.data || "").localeCompare(b.data || ""));
      agg.recente = true; const ms = ultimo ? Date.parse(ultimo + "T12:00:00Z") : 0; if (ms > (ex.ultimoMs || 0)) agg.ultimoMs = ms;
      st.campiAggiunti += Object.keys(agg).filter(f => !["lavori", "recente", "ultimoMs"].includes(f)).length;
      await db.collection("clienti").doc(ex.id).set(agg, {merge: true}); Object.assign(ex, agg); await reg("clienti", ex.id, "modifica", Object.keys(agg));
      idDi.set(k, ex.id);
    } else {
      st.clientiNuovi++;
      const nuovo = Object.fromEntries(Object.entries({nome: c.nome, ragioneSociale: c.piva ? c.nome : "", tipo: c.tipo || (c.piva ? "Azienda" : "Privato"), piva: c.piva ? normPiva(c.piva) : (c.cf || ""), cf: c.cf,
        indirizzo: c.indirizzo, cap: c.cap, citta: c.citta, provincia: c.provincia, telefono: c.telefono, referente: c.referente, note: c.contatti ? "Contatti: " + c.contatti : ""}).filter(([, v]) => !vuoto(v)));
      Object.assign(nuovo, {lavori, recente: true, ultimoMs: ultimo ? Date.parse(ultimo + "T12:00:00Z") : Date.now(), creatoDa: "Registro fatture", creatoIl: ora.toISOString()});
      const ref = db.collection("clienti").doc(); await ref.set(nuovo); clienti.push({id: ref.id, ...nuovo}); await reg("clienti", ref.id, "crea", Object.keys(nuovo));
      idDi.set(k, ref.id);
    }
  }
  // 2) fatture già nel gestionale → cliente giusto
  const cliDi = r => idDi.get(normPiva(r.cliente.piva) || normPiva(r.cliente.cf) || normNome(r.cliente.nome));
  for (const r of registro.righe || []) {
    if (!r.numero) continue;
    const nc = r.tipo === "Nota di credito", anno = (r.data || "").slice(0, 4);
    const f = fatture.find(x => normNum(x.numero) === normNum(r.numero) && (!anno || !x.data || x.data.slice(0, 4) === anno) && ((x.tipo === "Nota di credito") === nc));
    if (!f) { st.fattureNonNelGestionale++; continue; }
    const cid = cliDi(r); const agg = {};
    if (cid && f.clienteId !== cid) { const att = clienti.find(x => x.id === f.clienteId); if (!att || trova(r.cliente)?.id !== att.id) agg.clienteId = cid; }
    if (vuoto(f.descrizione) && r.descrizione) agg.descrizione = r.descrizione;
    if (Object.keys(agg).length) { await db.collection("fatture").doc(f.id).set(agg, {merge: true}); await reg("fatture", f.id, "modifica", Object.keys(agg)); if (agg.clienteId) st.fattureCollegate++; else st.fattureGiaOk++; }
    else st.fattureGiaOk++;
  }
  // 3) impianti delle installazioni
  const fatti = new Set();
  for (const r of (registro.righe || []).filter(r => r.impianto)) {
    const cid = cliDi(r); if (!cid) continue; const im = r.impianto, chiave = cid + "|" + normNome(im.modello || im.tipo || "");
    if (fatti.has(chiave)) continue; fatti.add(chiave);
    const suoi = impianti.filter(i => i.clienteId === cid);
    const uguale = suoi.some(i => (im.modello && normNome(i.modello) && (normNome(i.modello).includes(normNome(im.modello)) || normNome(im.modello).includes(normNome(i.modello)))) || (!im.modello && suoi.length));
    if (uguale) { st.impiantiGiaPresenti++; continue; }
    const date = (registro.righe || []).filter(x => x.impianto && cliDi(x) === cid && normNome((x.impianto.modello || x.impianto.tipo || "")) === normNome(im.modello || im.tipo || "")).map(x => x.data).filter(Boolean).sort();
    const body = Object.fromEntries(Object.entries({clienteId: cid, tipo: im.tipo || "Split", marca: im.marca, modello: im.modello, gas: im.gas, potenza: im.potenza, quantita: im.quantita,
      dataInstallazione: date[date.length - 1] || "", note: im.note, creatoDa: "Registro fatture"}).filter(([, v]) => !vuoto(v)));
    const ref = db.collection("impianti").doc(); await ref.set(body); impianti.push({id: ref.id, ...body}); await reg("impianti", ref.id, "crea", Object.keys(body)); st.impiantiNuovi++;
  }
  log("Registro fatture unito: " + JSON.stringify(st));
  return st;
}
module.exports = {unisciRegistro, normNum};
