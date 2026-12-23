// Prova: caricaManuali (importa-sicuro.js) decifra i PDF, li carica in media/ e scrive manuali/{man-...} senza doppioni. Finto Firestore/Storage.
const crypto = require("crypto"), fs = require("fs"), os = require("os"), path = require("path");
const {caricaManuali} = require("../scripts/importa-sicuro.js");
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "man-")), aes = crypto.randomBytes(32);
  const cifra = buf => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", aes, iv); const d = Buffer.concat([c.update(buf), c.final()]); return Buffer.concat([iv, c.getAuthTag(), d]); };
  fs.writeFileSync(path.join(dir, "1.enc"), cifra(Buffer.from("%PDF-1.4 uno"))); fs.writeFileSync(path.join(dir, "2.enc"), cifra(Buffer.from("%PDF-1.4 due")));
  const docs = {}, files = {};
  const db = {collection: c => ({doc: id => ({get: async () => ({exists: !!docs[c + "/" + id], data: () => docs[c + "/" + id]}), set: async v => { docs[c + "/" + id] = v; }})})};
  const bucket = {name: "b", file: n => ({save: async buf => { files[n] = buf.toString(); }})};
  const manuali = {aes: aes.toString("base64"), voci: [{id: "clima-mitsu", file: "1.enc", titolo: "Uno", categoria: "Climatizzazione", marca: "Mitsubishi"}, {id: "cancelli-x", file: "2.enc", titolo: "Due", categoria: "Cancelli e automazioni"}, {id: "manca", file: "3.enc", titolo: "Tre"}]};
  const a = await caricaManuali({db, bucket, manuali, log: () => {}, cartella: dir});
  const b = await caricaManuali({db, bucket, manuali, log: () => {}, cartella: dir});
  const ok = a === 2 && b === 0 && Object.keys(docs).length === 2 && Object.values(files).sort().join("|") === "%PDF-1.4 due|%PDF-1.4 uno" && docs["manuali/man-clima-mitsu"].url.includes("token=");
  console.log(ok ? "OK: 2 caricati, al secondo giro 0 (niente doppioni), file decifrati giusti" : "ERRORE " + JSON.stringify({a, b, docs, files}));
})();
