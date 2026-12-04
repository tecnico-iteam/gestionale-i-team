// Prova di scripts/unisci-preventivi.js con finto Firestore e dati inventati: prova (niente scritto), poi caricamento con rinumerazione dei
// preventivi già fatti col gestionale, cliente trovato senza "S.R.L.", cliente nuovo, allegato; seconda volta = nessun doppione.
const {unisciPreventivi} = require("../scripts/unisci-preventivi.js");
function finto(dati){ let n = 0;
  const col = c => ({get: async () => ({docs: Object.entries(dati[c] || {}).map(([id, v]) => ({id, data: () => v}))}),
    add: async b => { (dati[c] = dati[c] || {})["r" + (++n)] = b; },
    doc: id => { id = id || c.slice(0, 3) + (++n); return {id, set: async (b, o) => { dati[c] = dati[c] || {}; dati[c][id] = o && o.merge ? {...(dati[c][id] || {}), ...b} : b; }, delete: async () => { delete dati[c][id]; }}; }});
  return {collection: col}; }
const dati = {
  clienti: {k1: {nome: "ALFA S.R.L.", piva: "01234567890"}, k2: {nome: "Rossi Mario"}},
  preventivi: {g0: {numero: "9/2026", data: "2026-11-18", righe: []}, g1: {numero: "1/2026", data: "2026-11-20", righe: [{qta: 1, prezzo: 100}]}, g2: {numero: "2/2026", data: "2026-11-30", righe: [{qta: 1, prezzo: 3680}], clienteId: "k1"}}
};
const preventivi = {voci: [
  {numero: "1/2026", data: "2026-01-05", cliente: {nome: "Alfa srl"}, oggetto: "Manutenzione", imponibile: 500, iva: "22", testo: "…", docs: [{media: "m1", nome: "1.pdf"}]},
  {numero: "1 bis/2026", data: "2026-01-06", cliente: {nome: "Mario Rossi"}, oggetto: "Split", imponibile: 1200, iva: "22", docs: []},
  {numero: "2/2026", data: "2026-01-07", dataStimata: true, cliente: {nome: "Bianchi Luca", citta: "Vinovo"}, oggetto: "Caldaia", imponibile: 900, iva: "10", docs: []},
  {numero: "3/2026", data: "2026-11-30", cliente: {nome: "ALFA S.R.L."}, oggetto: "Spostamento", imponibile: 3680, iva: "22", docs: [{media: "m2", nome: "3.pdf"}]}
], esistenti: {"2/2026": "3/2026", "9/2026": "cestino", "1/2026": "4/2026"}};
(async () => {
  const log = m => console.log("LOG:", m);
  await unisciPreventivi({db: finto(dati), preventivi: JSON.parse(JSON.stringify(preventivi)), prova: true, log});
  console.log("dopo prova, preventivi:", Object.keys(dati.preventivi).length, "(deve essere 2)");
  const media = {m1: {id: "a.pdf", url: "https://x/a"}, m2: {id: "b.pdf", url: "https://x/b"}};
  await unisciPreventivi({db: finto(dati), preventivi: JSON.parse(JSON.stringify(preventivi)), media, log});
  const P = dati.preventivi, cli = id => (dati.clienti[id] || {}).nome;
  console.log(Object.entries(P).map(([id, p]) => `${id}: ${p.numero} ${p.data} ${cli(p.clienteId)} ${p.righe ? p.righe[0].prezzo : ""} doc:${(p.documenti || []).length}${p.dataStimata ? " (stimata)" : ""}`).join("\n"));
  const prima = JSON.stringify(P);
  await unisciPreventivi({db: finto(dati), preventivi: JSON.parse(JSON.stringify(preventivi)), media, log});
  console.log("cestino:", Object.values(dati.cestino || {}).map(x => x.titolo));
  console.log("Seconda volta: preventivi", Object.keys(P).length, "clienti", Object.keys(dati.clienti).length);
})();
