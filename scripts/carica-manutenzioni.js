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
// Mette in calendario manutenzioni già caricate: `calendario: [{id, data, ora, tecnico (parola del nome), nota?, descrizione?, forza?}]` (descrizione = testo nuovo; forza = anche se già modificata a mano). Tocca solo quelle ancora Programmate, senza rapportino
// e non modificate a mano. Segna `avvisi/{id}` come già avvisato: niente raffica di "Nuovo appuntamento" al tecnico (il promemoria del giorno parte lo stesso).
async function calendarizza({db, voci, prova = false, log = console.log, ora = new Date()}){
  const cfg = await db.collection("config").doc("impostazioni").get(), tec = ((cfg.exists && cfg.data().tecnici) || []).map(t => t.nome).filter(Boolean);
  const st = {spostate: 0, giaCosi: 0, mancanti: [], modificateAMano: [], datiErrati: [], tecnicoNonTrovato: []};
  for (const v of voci) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.data || "") || !/^\d{2}:\d{2}$/.test(v.ora || "")) { st.datiErrati.push(v.id); continue; }
    const t = tec.filter(n => n.toLowerCase().split(/\s+/).includes(String(v.tecnico || "").toLowerCase())); if (t.length !== 1) { st.tecnicoNonTrovato.push(v.id); continue; }
    const ref = db.collection("interventi").doc(v.id), d = await ref.get(), x = d.exists ? d.data() : null; if (!x) { st.mancanti.push(v.id); continue; }
    if (x.data === v.data && x.ora === v.ora && x.tecnico === t[0] && (!v.descrizione || v.descrizione === x.descrizione)) { st.giaCosi++; continue; }
    if (x.tipo !== "Manutenzione" || x.stato !== "Programmato" || x.rapportino || (!v.forza && (x.modificatoDa !== "Claude" || (x.tecnico && x.tecnico !== t[0])))) { st.modificateAMano.push(v.id); continue; }
    st.spostate++; if (prova) continue;
    const il = ora.toISOString(), p = {data: v.data, ora: v.ora, tecnico: t[0], tecKey: require("./tec-key.js").tecKey({...x, tecnico: t[0]}), dataPrima: x.data, aggiornato: il, modificatoDa: "Claude", ...(v.descrizione ? {descrizione: v.descrizione} : v.nota ? {descrizione: v.nota + ". " + (x.descrizione || "")} : {})};
    await db.collection("avvisi").doc(v.id).set({sig: [t[0].trim().toLowerCase(), v.data, v.ora].join("|"), tecnico: t[0].trim().toLowerCase(), aggiornato: il}, {merge: true});
    await ref.set(p, {merge: true});
    await db.collection("registro").add({col: "interventi", docId: v.id, azione: "modifica", titolo: "Manutenzione", campi: Object.keys(p), chi: "Claude (calendario manutenzioni)", il});
  }
  log("Calendario: " + JSON.stringify(st)); return st;
}
module.exports = {caricaManutenzioni, calendarizza};
