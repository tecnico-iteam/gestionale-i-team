// Carica l'archivio dei preventivi (preparato da Claude, arrivato cifrato con importa-sicuro.js) come preventivi del gestionale.
// dati.preventivi = {voci: [{numero: "8 bis/2026", data, dataStimata, cliente: {nome, ...}, oggetto, imponibile, iva, note, testo, docs: [{media, nome}]}],
//                    esistenti: {"5/2026": "109/2026" | "rinumera"}}  (cosa fare dei preventivi già fatti col gestionale con lo stesso numero)
// prova = true: non scrive nulla, scrive nel registro solo numeri (preventivi già presenti, doppioni, clienti da creare).
// Cliente: trovato per P.IVA o nome (anche senza "S.R.L." ecc. o parole invertite), altrimenti creato. Id fisso "arch26-<numero>": rifarlo non crea doppioni.
"use strict";
const normPiva = v => String(v || "").replace(/^IT/i, "").replace(/\s/g, "").toUpperCase();
const sa = v => String(v || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const normNome = v => sa(v).replace(/[^a-z0-9]/g, "");
const parole = v => sa(v).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).sort().join(" ");
const SUFF = /\b(s\s*\.?\s*r\s*\.?\s*l\s*\.?\s*s?|s\s*\.?\s*p\s*\.?\s*a|s\s*\.?\s*a\s*\.?\s*s|s\s*\.?\s*n\s*\.?\s*c|societa\s+benefit|srls?|spa|sas|snc)\b\.?/g;
const base = v => sa(v).replace(/[–-].*$/, "").replace(SUFF, " ").replace(/[^a-z0-9]/g, "");
const slug = v => String(v).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const numInt = v => { const m = String(v || "").match(/^(\d+)/); return m ? +m[1] : 0; };

async function unisciPreventivi({db, preventivi, media = {}, prova = false, log = console.log, ora = new Date()}){
  const tutti = async col => (await db.collection(col).get()).docs.map(d => ({id: d.id, ...d.data()}));
  const clienti = await tutti("clienti"), prev = await tutti("preventivi");
  const anno = "2026";
  // preventivi del gestionale già sistemati in un caricamento precedente (hanno numeroPrima): l'archivio non li tocca né li duplica
  const fatti = prev.filter(p => !p.archivio && p.numeroPrima);
  const voci = (preventivi.voci || []).filter(v => !fatti.some(p => p.numero === v.numero));
  const trova = c => clienti.find(x => c.piva && [x.piva, x.cf].some(v => normPiva(v) && normPiva(v) === normPiva(c.piva)))
    || clienti.find(x => [x.nome, x.ragioneSociale].some(v => v && (normNome(v) === normNome(c.nome) || parole(v) === parole(c.nome))))
    || clienti.find(x => [x.nome, x.ragioneSociale].some(v => v && base(v).length >= 4 && base(v) === base(c.nome)));
  // preventivi già fatti col gestionale nel 2026 (non dell'archivio)
  const gest = prev.filter(p => !p.archivio && String(p.numero || "").endsWith("/" + anno));
  const occupati = new Set(voci.map(v => v.numero));
  const conflitti = gest.filter(p => !p.numeroPrima && occupati.has(String(p.numero)));
  const nuoviCli = new Set(voci.filter(v => !trova(v.cliente)).map(v => normNome(v.cliente.nome)));
  log("Preventivi del gestionale 2026: " + JSON.stringify(gest.map(p => [p.numero, p.data || "", Math.round(((p.righe || []).reduce((s, r) => s + (+r.qta || 0) * (+r.prezzo || 0), 0)) * (1 - (+p.sconto || 0) / 100))]).sort((a, b) => numInt(a[0]) - numInt(b[0]))));
  log(`Archivio: ${voci.length} preventivi · stesso numero di uno del gestionale: ${conflitti.length} · clienti da creare: ${nuoviCli.size} · già presenti nell'archivio: ${prev.filter(p => p.archivio).length}`);
  if (prova) return {prova: true, gest: gest.length, conflitti: conflitti.length, nuoviCli: nuoviCli.size};
  const reg = async (col, docId, azione, campi, titolo) => db.collection("registro").add({col, docId, azione, titolo: titolo || "Archivio preventivi", campi, chi: "Claude (archivio preventivi)", il: ora.toISOString()});
  // 1) preventivi del gestionale con lo stesso numero: rinominati come deciso (es. 5/2026 → 109/2026) o messi in coda dopo l'archivio
  const regole = preventivi.esistenti || {};
  let coda = Math.max(...voci.map(v => numInt(v.numero)), ...Object.values(regole).map(numInt), ...gest.map(p => numInt(p.numero)).filter(n => n > 0 && fatti.length), 0), rinumerati = 0;
  for (const p of gest.filter(p => !p.numeroPrima).sort((a, b) => (a.data || "").localeCompare(b.data || "") || numInt(a.numero) - numInt(b.numero))) {
    const r = regole[p.numero]; let nuovo = null;
    if (r === "cestino") { // nel cestino del gestionale (ripristinabile da Gestione → Cestino), poi tolto
      const {id, ...dati} = p; await db.collection("cestino").doc("prev-" + id).set({col: "preventivi", docId: id, dati, titolo: "Preventivo n. " + p.numero, chi: "Claude (archivio preventivi)", il: ora.toISOString()});
      await db.collection("preventivi").doc(id).delete(); await reg("preventivi", id, "elimina", [], "Preventivo n. " + p.numero + " nel cestino"); rinumerati++; continue; }
    if (r && r !== "rinumera") nuovo = r; else if (occupati.has(String(p.numero)) || r === "rinumera") nuovo = (++coda) + "/" + anno;
    if (!nuovo || nuovo === p.numero) continue;
    if (regole[p.numero] && regole[p.numero] !== "rinumera") { // è lo stesso preventivo dell'archivio: tengo quello del gestionale e tolgo il doppione dall'archivio
      const i = voci.findIndex(v => v.numero === nuovo), v = i >= 0 ? voci.splice(i, 1)[0] : null;
      const docs = ((v && v.docs) || []).map(d => media[d.media] ? {id: media[d.media].id, url: media[d.media].url, nome: d.nome, tipo: d.tipo || "application/pdf"} : null).filter(Boolean);
      await db.collection("preventivi").doc(p.id).set({numero: nuovo, numeroPrima: p.numero, ...(docs.length ? {documenti: [...(p.documenti || []), ...docs]} : {})}, {merge: true});
    } else await db.collection("preventivi").doc(p.id).set({numero: nuovo, numeroPrima: p.numero}, {merge: true});
    await reg("preventivi", p.id, "modifica", ["numero"], "Rinumerato " + p.numero + " → " + nuovo); rinumerati++;
  }
  // 2) clienti e preventivi dell'archivio
  let creati = 0, nuoviClienti = 0, scritti = 0;
  for (const v of voci) {
    let c = trova(v.cliente);
    if (!c) { const d = v.cliente; const body = Object.fromEntries(Object.entries({nome: d.nome, ragioneSociale: d.tipo === "Azienda" ? d.nome : "", tipo: d.tipo || "Privato", piva: normPiva(d.piva) || "",
        indirizzo: d.indirizzo, cap: d.cap, citta: d.citta, provincia: d.provincia, telefono: d.telefono, referente: d.referente}).filter(([, x]) => x !== undefined && x !== null && String(x).trim() !== ""));
      Object.assign(body, {recente: true, ultimoMs: Date.parse((v.data || ora.toISOString().slice(0, 10)) + "T12:00:00Z"), creatoDa: "Archivio preventivi 2026", creatoIl: ora.toISOString(), note: "Creato dal preventivo n. " + v.numero});
      const ref = db.collection("clienti").doc(); await ref.set(body); c = {id: ref.id, ...body}; clienti.push(c); nuoviClienti++; await reg("clienti", ref.id, "crea", Object.keys(body)); }
    else { const agg = {recente: true}; for (const f of ["indirizzo", "cap", "citta", "provincia", "telefono", "referente"]) if (!c[f] && v.cliente[f]) agg[f] = v.cliente[f];
      const ms = Date.parse((v.data || "") + "T12:00:00Z"); if (ms > (c.ultimoMs || 0)) agg.ultimoMs = ms;
      await db.collection("clienti").doc(c.id).set(agg, {merge: true}); Object.assign(c, agg); }
    const id = "arch26-" + slug(v.numero), ref = db.collection("preventivi").doc(id), ex = prev.find(p => p.id === id);
    const docs = (v.docs || []).map(d => media[d.media] ? {id: media[d.media].id, url: media[d.media].url, nome: d.nome, tipo: d.tipo || "application/pdf"} : null).filter(Boolean);
    const body = {numero: v.numero, data: v.data || "", dataStimata: !!v.dataStimata, clienteId: c.id, oggetto: v.oggetto || "", iva: String(v.iva || "22"),
      righe: [{descrizione: v.oggetto || "Lavori come da preventivo originale", qta: 1, prezzo: Math.round((+v.imponibile || 0) * 100) / 100}],
      note: v.note || "", testoOriginale: v.testo || "", archivio: true, creatoDa: "Archivio 2026", importatoIl: ora.toISOString(), aggiornato: ora.toISOString()};
    if (ex) { if (docs.length && !(ex.documenti || []).length) body.documenti = docs; delete body.righe; if (ex.stato) delete body.stato; await ref.set(body, {merge: true}); }
    else { body.stato = v.stato || "Inviato"; body.documenti = docs; await ref.set(body); creati++; await reg("preventivi", id, "crea", Object.keys(body), "Preventivo n. " + v.numero); }
    scritti++;
  }
  log(`Archivio preventivi caricato: ${scritti} (nuovi ${creati}), clienti nuovi ${nuoviClienti}, preventivi del gestionale rinumerati ${rinumerati}.`);
  return {scritti, creati, nuoviClienti, rinumerati};
}
module.exports = {unisciPreventivi};
