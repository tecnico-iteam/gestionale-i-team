// I tecnici (ruolo "tecnico") leggono SOLO i lavori a loro assegnati: ogni intervento tiene tecKey = nomi dei tecnici in minuscolo
// (tecnico, tecnico2, altriTecnici e le squadre dei singoli giorni di cantiere). Questo script lo ricalcola su tutti gli interventi e
// completa utenti.tecnico dei tecnici che non ce l'hanno (preso dal nome, come fa l'app). Gira prima di pubblicare le regole e ogni notte.
// Nel log solo numeri.
"use strict";
const norm = s => String(s || "").trim().toLowerCase();
function tecKey(x){
  const nomi = [x.tecnico, x.tecnico2, ...(Array.isArray(x.altriTecnici) ? x.altriTecnici : [])];
  if (x.cantiere && x.squadre && typeof x.squadre === "object") Object.values(x.squadre).forEach(q => { if (q) nomi.push(q.tecnico, q.tecnico2, ...(Array.isArray(q.altri) ? q.altri : [])); });
  return [...new Set(nomi.map(norm).filter(Boolean))].sort();
}
const primo = s => norm(s).split(/\s+/)[0] || "";
async function allinea({db, log = console.log}){
  const snap = await db.collection("interventi").get(); let n = 0, b = db.batch(), inLotto = 0;
  for (const d of snap.docs) { const k = tecKey(d.data()); if (JSON.stringify(k) === JSON.stringify(d.data().tecKey || null)) continue;
    b.update(d.ref, {tecKey: k}); n++; if (++inLotto >= 400) { await b.commit(); b = db.batch(); inLotto = 0; } }
  if (inLotto) await b.commit();
  const cfg = await db.collection("config").doc("impostazioni").get(), T = ((cfg.exists && cfg.data().tecnici) || []).map(t => t && t.nome).filter(Boolean);
  const ut = await db.collection("utenti").get(); let u = 0, senza = 0;
  for (const d of ut.docs) { const x = d.data(); if (x.ruolo !== "tecnico" || norm(x.tecnico)) continue;
    const m = T.find(t => norm(t) === norm(x.nome)) || T.find(t => primo(t) && primo(t) === primo(x.nome));
    if (m) { await d.ref.update({tecnico: m}); u++; } else senza++; }
  log(`Lavori aggiornati con l'elenco dei tecnici: ${n} su ${snap.size}. Account tecnico collegati al nome: ${u}${senza ? `, da collegare a mano: ${senza}` : ""}.`);
  return {n, u, senza};
}
module.exports = {tecKey, allinea};
if (require.main === module) {
  const chiave = process.env.FIREBASE_SERVICE_ACCOUNT; if (!chiave) { console.log("Manca il segreto FIREBASE_SERVICE_ACCOUNT."); process.exit(0); }
  const admin = require("firebase-admin"); admin.initializeApp({credential: admin.credential.cert(JSON.parse(chiave))});
  allinea({db: admin.firestore()}).then(() => process.exit(0)).catch(e => { console.error("Errore:", e.message || e); process.exit(1); });
}
