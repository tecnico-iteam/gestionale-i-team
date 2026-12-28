// Manutenzioni preparate da Claude (pacchetto cifrato di importa-sicuro.js): `manutenzioni: [{id, nome, piva?, data, ore, descrizione}]`.
// Sono interventi di tipo Manutenzione (stesso formato di formManut() in index.html): Programmato, senza tecnico, promemoria al cliente spento.
// id fisso: rifare il caricamento non crea doppioni e non tocca quelle già presenti. Cliente trovato per nome, poi per P.IVA; se manca o è dubbio NON si crea.
// Nel registro dell'esecuzione (pubblico) solo numeri e id, mai nomi.
"use strict";
const norm = v => String(v || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const pi = v => String(v || "").replace(/^IT/i, "").replace(/\s/g, "").toUpperCase();
async function caricaManutenzioni({db, voci, prova = false, log = console.log, ora = new Date()}){
  const tutti = async c => (await db.collection(c).get()).docs.map(d => ({id: d.id, ...d.data()}));
  const clienti = await tutti("clienti"), impianti = await tutti("impianti"), int = await tutti("interventi");
  const st = {trovate: 0, create: 0, giaPresenti: 0, clienteMancante: [], clienteDubbio: [], datiErrati: []};
  for (const v of voci) {
    if (!/^[a-z0-9-]+$/.test(v.id || "") || !/^\d{4}-\d{2}-\d{2}$/.test(v.data || "") || !(v.ore > 0 && v.ore <= 24)) { st.datiErrati.push(v.id); continue; }
    if (int.some(x => x.id === v.id)) { st.giaPresenti++; continue; }
    let l = clienti.filter(c => norm(c.nome) === norm(v.nome));
    if (l.length > 1 && v.piva) { const p = l.filter(c => pi(c.piva) === pi(v.piva)); if (p.length) l = p; }
    if (l.length > 1) { const r = l.filter(c => c.recente); if (r.length) l = r; }
    if (!l.length && v.piva) l = clienti.filter(c => pi(c.piva) === pi(v.piva));
    if (l.length !== 1) { (l.length ? st.clienteDubbio : st.clienteMancante).push(v.id); continue; }
    st.trovate++; if (prova) continue;
    const suoi = impianti.filter(i => i.clienteId === l[0].id), il = ora.toISOString();
    const doc = {clienteId: l[0].id, impiantoId: v.conImpianto !== false && suoi.length === 1 ? suoi[0].id : "", tipo: "Manutenzione", data: v.data, ora: "", orePreviste: v.ore, tecnico: "", descrizione: v.descrizione || "",
      stato: "Programmato", promemoria: false, creatoDa: "Claude (installazioni 2026)", aggiornato: il, modificatoDa: "Claude"};
    await db.collection("interventi").doc(v.id).set(doc);
    await db.collection("registro").add({col: "interventi", docId: v.id, azione: "crea", titolo: "Manutenzione", campi: Object.keys(doc), chi: "Claude (installazioni 2026)", il});
    st.create++;
  }
  log("Manutenzioni: " + JSON.stringify(st)); return st;
}
module.exports = {caricaManutenzioni};
