// Prova di scripts/unisci-registro.js con un finto Firestore e dati inventati: cliente già presente (trovato per CF e nome al contrario),
// fattura già caricata senza cliente, impianto già presente, cliente nuovo, nota di credito. Va lanciata due volte: la seconda non deve cambiare nulla.
const {unisciRegistro} = require("../scripts/unisci-registro.js");
function finto(dati){ let n = 0;
  const col = c => ({get: async () => ({docs: Object.entries(dati[c] || {}).map(([id, v]) => ({id, data: () => v}))}),
    add: async b => { (dati[c] = dati[c] || {})["r" + (++n)] = b; },
    doc: id => { id = id || c.slice(0, 3) + (++n); return {id, set: async (b, o) => { dati[c] = dati[c] || {}; dati[c][id] = o && o.merge ? {...(dati[c][id] || {}), ...b} : b; }}; }});
  return {collection: col}; }
const dati = {
  clienti: {k1: {nome: "Rossi Mario", cf: "RSSMRA80A01L219X", telefono: "011 111", note: "citofono 3"}, k2: {nome: "ALFA S.R.L.", piva: "01234567890"}},
  fatture: {f1: {numero: "FPR 1/26", data: "2026-01-07", imponibile: 100}, f2: {numero: "2/26", data: "2026-01-08", clienteId: "k2", imponibile: 200}, f3: {numero: "FPR 1/26", data: "2025-01-07"}},
  impianti: {i1: {clienteId: "k2", modello: "ABC123"}}
};
const registro = {righe: [
  {tipo: "Fattura", numero: "FPR 1/26", data: "2026-01-07", cliente: {nome: "Mario Rossi", cf: "RSSMRA80A01L219X", indirizzo: "Via Prova 1", citta: "Torino", telefono: "333000", contatti: "Mario 333000 · Anna 333111"}, descrizione: "Installazione split", impianto: {tipo: "Split", marca: "Gree", modello: "18.000 BTU"}},
  {tipo: "Fattura", numero: "FPR 2/26", data: "2026-01-08", cliente: {nome: "ALFA S.R.L.", piva: "IT01234567890", citta: "Vinovo"}, descrizione: "Manutenzione", impianto: {tipo: "Split", modello: "ABC123"}},
  {tipo: "Nota di credito", numero: "FPR 3/26", data: "2026-01-09", cliente: {nome: "ALFA S.R.L.", piva: "IT01234567890"}, descrizione: "Storno"},
  {tipo: "Fattura", numero: "FPR 9/26", data: "2026-02-01", cliente: {nome: "Bianchi Luca", cf: "BNCLCU90A01L219Y", tipo: "Privato"}, descrizione: "Riparazione", impianto: {tipo: "Canalizzato"}}
]};
(async () => {
  const log = m => console.log("LOG:", m);
  await unisciRegistro({db: finto(dati), registro, log});
  const c = dati.clienti;
  console.log("Rossi:", JSON.stringify({tel: c.k1.telefono, ind: c.k1.indirizzo, note: c.k1.note, lavori: c.k1.lavori.length, recente: c.k1.recente}));
  console.log("Alfa:", JSON.stringify({citta: c.k2.citta, piva: c.k2.piva, lavori: c.k2.lavori.map(l => l.numero + " " + l.tipo)}));
  const nuovo = Object.values(c).find(x => x.cf === "BNCLCU90A01L219Y"); console.log("Nuovo:", JSON.stringify(nuovo && {nome: nuovo.nome, lavori: nuovo.lavori.length}));
  console.log("Fatture:", JSON.stringify(Object.entries(dati.fatture).map(([id, f]) => id + "→" + (f.clienteId || "-") + " " + (f.descrizione || ""))));
  console.log("Impianti:", Object.values(dati.impianti).map(i => i.clienteId + " " + (i.marca || "") + " " + (i.modello || i.tipo)).join(" | "));
  const prima = JSON.stringify({c: dati.clienti, f: dati.fatture, i: dati.impianti});
  await unisciRegistro({db: finto(dati), registro, log});
  console.log("Seconda volta uguale:", prima === JSON.stringify({c: dati.clienti, f: dati.fatture, i: dati.impianti}));
})();
