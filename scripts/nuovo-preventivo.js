// Carica preventivi NUOVI preparati da Claude (arrivati cifrati con importa-sicuro.js) come quelli fatti nel gestionale: tutte le voci, stato Bozza.
// dati.nuoviPreventivi = [{id, data, cliente: {nome, tipo, piva, indirizzo, citta…}, oggetto, righe: [{descrizione, qta, prezzo}], iva, validita, note, docs: [{media, nome}]}]
// Con sostituisci: true rifà una bozza già caricata da Claude (stesso id e numero), solo se nessuno l'ha modificata o inviata.
// Numero = ultimo dell'anno + 1, come nell'app (oppure v.numeroAtteso: se nel frattempo è stato preso, si ferma senza scrivere). Id fisso: rifarlo non crea doppioni
// e non tocca quello già presente. Gli altri preventivi non si toccano mai. Cliente trovato per P.IVA o nome, altrimenti creato. Nel log solo numeri.
"use strict";
const normPiva = v => String(v || "").replace(/^IT/i, "").replace(/\s/g, "").toUpperCase();
const normNome = v => String(v || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

async function nuoviPreventivi({db, voci, media = {}, prova = false, log = console.log, ora = new Date()}){
  const tutti = async col => (await db.collection(col).get()).docs.map(d => ({id: d.id, ...d.data()}));
  const clienti = await tutti("clienti"), prev = await tutti("preventivi"), esiti = [];
  const reg = (col, docId, campi, titolo) => db.collection("registro").add({col, docId, azione: "crea", titolo, campi, chi: "Claude (importazione)", il: ora.toISOString()});
  for (const v of voci) {
    const anno = String(v.data).slice(0, 4), id = "nuovo-" + v.id;
    const gia = prev.find(p => p.id === id);
    if (gia && v.sostituisci) { // rifare una bozza preparata da Claude: solo se è ancora bozza, mai toccata a mano, mai firmata o inviata; il numero resta quello
      if (gia.stato !== "Bozza" || gia.modificatoDa || gia.firmaCliente || gia.inviatoIl || !/^Claude/.test(gia.creatoDa || "")) throw new Error("Bozza già modificata o inviata: non la tocco.");
      if (v.numeroAtteso && v.numeroAtteso !== gia.numero) throw new Error("Numero diverso dal previsto: non scrivo niente.");
      const c = clienti.find(x => normPiva(v.cliente.piva) && [x.piva, x.cf].some(p => normPiva(p) === normPiva(v.cliente.piva)))
        || (!normPiva(v.cliente.piva) && clienti.find(x => x.id === gia.clienteId)); // cliente senza P.IVA: resta quello della bozza
      if (!c) throw new Error("Cliente non trovato in rubrica: non scrivo niente.");
      log(`Bozza da sostituire: ${gia.numero} · voci ${(gia.righe || []).length} → ${v.righe.length} · cliente già in rubrica`);
      if (prova) { esiti.push({id, numero: gia.numero, prova: true}); continue; }
      if ((v.docs || []).some(d => !media[d.media])) throw new Error("Manca un allegato: non scrivo niente.");
      const {id: _, ...base} = gia;
      const body = {...base, data: v.data, clienteId: c.id, oggetto: v.oggetto || "", righe: v.righe, iva: String(v.iva || "22"), validita: v.validita || 30, note: v.note || "",
        documenti: (v.docs || []).map(d => ({id: media[d.media].id, url: media[d.media].url, nome: d.nome, tipo: "application/pdf"})), aggiornato: ora.toISOString()};
      await db.collection("clienti").doc(c.id).set({recente: true, ultimoMs: Math.max(c.ultimoMs || 0, ora.getTime())}, {merge: true});
      await db.collection("preventivi").doc(id).set(body);
      await db.collection("registro").add({col: "preventivi", docId: id, azione: "modifica", titolo: "Preventivo n. " + gia.numero, campi: ["clienteId", "oggetto", "righe", "note", "documenti"], chi: "Claude (importazione)", il: ora.toISOString()});
      log(`Preventivo ${gia.numero} sostituito: ${v.righe.length} voci, imponibile ${(Math.round(v.righe.reduce((s, r) => s + r.qta * r.prezzo, 0) * 100) / 100).toFixed(2)}.`);
      esiti.push({id, numero: gia.numero, sostituito: true}); continue;
    }
    if (gia) { log("Preventivo già presente: non lo tocco."); esiti.push({id, gia: true}); continue; }
    const ns = prev.map(p => String(p.numero || "")).filter(n => n.endsWith("/" + anno)).map(n => parseInt(n)).filter(n => n > 0);
    const numero = (ns.length ? Math.max(...ns) + 1 : 1) + "/" + anno;
    let c = clienti.find(x => normPiva(v.cliente.piva) && [x.piva, x.cf].some(p => normPiva(p) === normPiva(v.cliente.piva)))
      || clienti.find(x => [x.nome, x.ragioneSociale].some(n => n && normNome(n) === normNome(v.cliente.nome)));
    log(`Prossimo numero: ${numero} · voci ${v.righe.length} · cliente ${c ? "già in rubrica" : "da creare"}`);
    if (prova) { esiti.push({id, numero, prova: true}); continue; }
    if (v.numeroAtteso && v.numeroAtteso !== numero) throw new Error("Numero cambiato nel frattempo: non scrivo niente.");
    if ((v.docs || []).some(d => !media[d.media])) throw new Error("Manca un allegato: non scrivo niente.");
    if (!c) {
      const body = Object.fromEntries(Object.entries({...v.cliente, piva: normPiva(v.cliente.piva)}).filter(([, x]) => x !== undefined && x !== null && String(x).trim() !== ""));
      Object.assign(body, {recente: true, ultimoMs: ora.getTime(), creatoDa: "Claude (importazione)", creatoIl: ora.toISOString()});
      if (body.tipo === "Azienda") body.ragioneSociale = body.nome;
      const ref = db.collection("clienti").doc(); await ref.set(body); c = {id: ref.id, ...body}; clienti.push(c); await reg("clienti", ref.id, Object.keys(body), body.nome);
    } else await db.collection("clienti").doc(c.id).set({recente: true, ultimoMs: Math.max(c.ultimoMs || 0, ora.getTime())}, {merge: true});
    const body = {numero, data: v.data, clienteId: c.id, oggetto: v.oggetto || "", righe: v.righe, iva: String(v.iva || "22"), stato: "Bozza", validita: v.validita || 30, note: v.note || "",
      documenti: (v.docs || []).map(d => ({id: media[d.media].id, url: media[d.media].url, nome: d.nome, tipo: "application/pdf"})), creatoDa: "Claude (importazione)", aggiornato: ora.toISOString()};
    await db.collection("preventivi").doc(id).set(body); prev.push({id, ...body}); await reg("preventivi", id, Object.keys(body), "Preventivo n. " + numero);
    const tot = body.righe.reduce((s, r) => s + r.qta * r.prezzo, 0);
    log(`Preventivo ${numero} caricato come bozza: ${body.righe.length} voci, ${body.documenti.length} allegati, imponibile ${(Math.round(tot * 100) / 100).toFixed(2)}.`);
    esiti.push({id, numero});
  }
  return esiti;
}
module.exports = {nuoviPreventivi};
