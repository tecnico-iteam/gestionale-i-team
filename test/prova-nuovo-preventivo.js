// Prova di scripts/nuovo-preventivo.js con finto Firestore e dati inventati.
const assert = require("assert"), {nuoviPreventivi} = require("../scripts/nuovo-preventivo.js");
let n = 0; const dati = {clienti: {k1: {nome: "Alfa S.R.L."}}, preventivi: {a: {numero: "8 bis/2026"}, b: {numero: "12/2026", righe: []}, c: {numero: "40/2025"}}};
const db = {collection: c => ({get: async () => ({docs: Object.entries(dati[c] || {}).map(([id, v]) => ({id, data: () => v}))}), add: async b => { (dati[c] = dati[c] || {})["r" + ++n] = b; },
  doc: id => { id = id || "x" + ++n; return {id, set: async (b, o) => { dati[c] = dati[c] || {}; dati[c][id] = o && o.merge ? {...dati[c][id], ...b} : b; }}; }})};
const voce = (id, nome, x) => ({id, data: "2026-12-20", cliente: {nome, tipo: "Azienda"}, oggetto: "Prova", righe: [{descrizione: "A", qta: 2, prezzo: 10.5}, {descrizione: "B", qta: .3, prezzo: 100}], docs: [{media: "m1", nome: "a.pdf"}], ...x});
const media = {m1: {id: "a.pdf", url: "https://x/a"}}, log = () => {};
(async () => {
  const prima = JSON.stringify(dati);
  assert.equal((await nuoviPreventivi({db, voci: [voce("p", "Beta")], prova: true, log}))[0].numero, "13/2026"); assert.equal(JSON.stringify(dati), prima);
  await assert.rejects(nuoviPreventivi({db, voci: [voce("p", "Beta", {numeroAtteso: "99/2026"})], media, log})); assert.equal(JSON.stringify(dati), prima);
  await assert.rejects(nuoviPreventivi({db, voci: [voce("p", "Beta")], log})); assert.equal(JSON.stringify(dati), prima);
  await nuoviPreventivi({db, voci: [voce("p", "Beta", {numeroAtteso: "13/2026"}), voce("q", "ALFA srl".replace("srl", "S.R.L."))], media, log});
  const P = dati.preventivi; assert.equal(P["nuovo-p"].numero, "13/2026"); assert.equal(P["nuovo-p"].stato, "Bozza"); assert.equal(P["nuovo-p"].righe.length, 2); assert.equal(P["nuovo-p"].documenti[0].url, "https://x/a");
  assert.equal(P["nuovo-q"].numero, "14/2026"); assert.equal(P["nuovo-q"].clienteId, "k1"); assert.equal(Object.keys(dati.clienti).length, 2); assert.deepEqual(P.b, {numero: "12/2026", righe: []});
  P["nuovo-p"].note = "modificato a mano"; await nuoviPreventivi({db, voci: [voce("p", "Beta")], media, log}); assert.equal(P["nuovo-p"].note, "modificato a mano"); assert.equal(Object.keys(P).length, 5);
  // sostituzione di una bozza
  dati.clienti.k1.piva = "IT01"; const sost = x => voce("q", "Alfa", {sostituisci: true, cliente: {piva: "01"}, righe: [{descrizione: "Z", qta: 1, prezzo: 5}], ...x});
  await nuoviPreventivi({db, voci: [sost()], media, log}); assert.equal(P["nuovo-q"] .righe.length, 1); assert.equal(P["nuovo-q"].numero, "14/2026"); assert.equal(P["nuovo-q"].stato, "Bozza"); assert.equal(P["nuovo-q"].id, undefined);
  await assert.rejects(nuoviPreventivi({db, voci: [sost({cliente: {piva: "99"}})], media, log}));
  await nuoviPreventivi({db, voci: [sost({cliente: {nome: "Altro nome"}, righe: [{descrizione: "Y", qta: 2, prezzo: 1}]})], media, log}); assert.equal(P["nuovo-q"].clienteId, "k1"); assert.equal(P["nuovo-q"].righe[0].descrizione, "Y");
  P["nuovo-q"].modificatoDa = "Ufficio"; await assert.rejects(nuoviPreventivi({db, voci: [sost({righe: []})], media, log})); assert.equal(P["nuovo-q"].righe.length, 1);
  console.log("OK prova-nuovo-preventivo");
})().catch(e => { console.error(e); process.exit(1); });
