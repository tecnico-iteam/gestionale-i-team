// Prova: scripts/carica-manutenzioni.js con un finto Firestore (dati finti)
const {caricaManutenzioni} = require("../scripts/carica-manutenzioni.js");
const dati = {clienti: {a: {nome: "Bar Sole", piva: "IT01"}, b: {nome: "Rossi"}, c: {nome: "Rossi"}, d: {nome: "ALFA S.R.L.", piva: "02"}}, impianti: {i: {clienteId: "a"}}, interventi: {}, registro: {}};
const db = {collection: c => ({get: async () => ({docs: Object.entries(dati[c]).map(([id, x]) => ({id, data: () => x}))}), doc: id => ({set: async x => { dati[c][id] = x; }}), add: async x => { dati[c][Math.random()] = x; }})};
const v = [{id: "m1", nome: "bar sole", data: "2027-02-08", ore: 2}, {id: "m2", nome: "Rossi", data: "2027-02-08", ore: 2}, {id: "m3", nome: "Alfa", piva: "IT02", data: "2027-02-08", ore: 3}, {id: "m4", nome: "Nessuno", data: "2027-02-08", ore: 2}, {id: "m5", nome: "Bar Sole", data: "x", ore: 2}];
(async () => { const log = () => {}; const p = await caricaManutenzioni({db, voci: v, prova: true, log}), niente = !Object.keys(dati.interventi).length;
  const r = await caricaManutenzioni({db, voci: v, log}), r2 = await caricaManutenzioni({db, voci: v, log}), m = dati.interventi;
  const ok = niente && p.trovate === 2 && r.create === 2 && r.clienteDubbio[0] === "m2" && r.clienteMancante[0] === "m4" && r.datiErrati[0] === "m5" && r2.create === 0 && r2.giaPresenti === 2 && m.m1.impiantoId === "i" && m.m3.clienteId === "d" && m.m1.promemoria === false;
  console.log(ok ? "TUTTO OK" : "FALLITA", ok ? "" : JSON.stringify({p, r, r2, m})); process.exit(ok ? 0 : 1); })();
