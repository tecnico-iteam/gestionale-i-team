# iTeam Gestionale – note per Claude

App web installabile (PWA) per iTeam S.R.L.S. (climatizzazione, Moncalieri/Vinovo). Il titolare chiede
le modifiche a Claude in chat: Claude modifica questo repository, fa commit e push su `main`;
GitHub Pages pubblica da solo in 1–2 minuti. Il titolare non tocca il codice: spiegagli le cose
in italiano semplice, senza gergo tecnico.

## Struttura
- `index.html` – tutta l'app (HTML + CSS + JS in un file). Usa `claude.use("db" | "assets" | "downloads" | "user")`.
  Tutti i testi dell'interfaccia sono in italiano.
- `firebase-app.js` – fornisce `window.claude.use(...)` sopra Firebase: Firestore (compat SDK, API
  `collection/doc/set/update/delete/onSnapshot`), Storage (cartella `media/`), download/condivisione file,
  schermata di accesso (Google o email+password), gestione utenti/ruoli, backup e importazione JSON.
- `firebase-config.js` – configurazione pubblica del progetto Firebase.
- `firestore.rules`, `storage.rules` – regole di sicurezza. NON si pubblicano da soli: se cambiano,
  il titolare deve incollarle nella console Firebase (dagli istruzioni passo passo).
- `sw.js` – service worker (offline). Rete prima per pagina/script, cache prima per `img/`, `icons/` e SDK.
- `manifest.json`, `icons/` – installazione come app.
- `listino-*.json`, `img/` – listini e foto prodotti caricati nel magazzino/preventivatore.
  `listino-tecnosystemi-2026-09.json` = offerta BM n. 2909 con prezzi NETTI d'acquisto (BUNDLES `costo: true`: al caricamento
  si chiede il ricarico; nel listino `prezzo` = costo + ricarico, `costo` = netto). Prefisso documenti "ts".
  Stessa logica (`costo: true`, prefisso `pre`) per `listino-erredi-2026.json` ("er", da preventivi/fatture Erredi 2026, prezzo = netto
  dopo sconti, con `listinoFornitore`/`scontoFornitore`/`fonte`) `listino-idrocentro-2026.json` ("ic") , `listino-doppler-2026.json` ("dp", listino General meno 52,75%) e `listino-sacchi-2026.json` ("sa", offerte Sacchi Orbassano, 130 articoli fino all'offerta 2008744731 del 23/12/2026). `listino-wurth-2026.json` ("wu"): 56 articoli dall'offerta Würth del 25/11/2026
  (prezzo netto) + elettroutensili/utensili dai cataloghi Power Tools 2026/2025 e Passione Utensili 2026 (prezzo = listino − 30,8%, sconto stimato
  dall'unico articolo in comune con l'offerta; `listinoFornitore`/`scontoFornitore`), foto in `img/fornitori/wurth/`. L'importazione in magazzino
  crea da sola una spunta + ricarico per ogni listino `costo: true` di BUNDLES.
  RICARICO: non si chiede più al caricamento (`loadBundle`: prezzo = costo); si decide in ogni preventivo: `QT.ric` (campo `data-qric` nel preventivatore,
  predefinito 30), `prezzoDaCosto(c)`, voci `daCosto: true` ricalcolate da `qtRicalcola()` (cambiare a mano il prezzo toglie `daCosto`); `prezzoLst(it)` mostra
  "costo …" nel listino; nell'importazione in magazzino il ricarico è facoltativo. Prova `test/prova-ricarico-preventivo.js`.
  `n` in BUNDLES = numero articoli del file: se nel listino ce ne sono meno compare "Aggiorna". Foto prese dai cataloghi
  dei fornitori in `img/fornitori/` (campo `img`); senza foto si usa un disegno di `ICONS`/`iconFor()` (regole `r0` per i fornitori).

- Avvisi appuntamenti: il tecnico attiva le notifiche (firebase-app.js → `ITEAM.notifiche`, chiave `vapidKey` in
  firebase-config.js); il codice del telefono va in `dispositivi/{token}` = {tecnico,…}. `.github/workflows/avvisi.yml`
  esegue `scripts/avvisi.js` ogni 10 min (segreto GitHub `FIREBASE_SERVICE_ACCOUNT`): "nuovo/spostato" e promemoria (entro 2 ore prima: GitHub di fatto lo fa girare circa ogni ora)
  ~1 ora prima; lo stato inviato sta in `avvisi/{idIntervento}`, `config/avvisi` segna il primo avvio. Il `push` lo mostra `sw.js`.
  Il tecnico può anche salvare gli appuntamenti nel calendario del telefono (.ics con avviso 1 ora prima).
- Promemoria ai clienti il giorno prima: `scripts/promemoria-clienti.js` (stesso workflow) manda dalle 17 un'email da
  ufficio@iteamservice.it (SMTP Hostinger, segreto GitHub `SMTP_PASSWORD`); il WhatsApp lo manda l'ufficio con un tocco dalla
  pagina Oggi (gratis, link wa.me). Stato in `promemoriaClienti/{idIntervento}` = {mail, wa} (firma data|ora); `clienti.noPromemoria` li disattiva.
  Appuntamento con `promemoria: false` = spento (spunta nel modulo). Se al cliente mancano email/telefono, il modulo appuntamento mostra `cliEmail`/`cliTel`
  e li salva nella scheda cliente; nel riquadro di Oggi (`promemoriaDomani`) pulsanti 🔔 `data-promon` e ✏️ `data-cliedit`. Avvio a mano del workflow avvisi
  = `DIAGNOSI` (conteggi senza nomi dei prossimi 7 giorni nel log). Prova `test/prova-promemoria-sistema.js`.
- Account: l'amministratore li crea da 👤 (nome utente → `nome@utenti.iteamservice.it`). Ruoli: admin, ufficio,
  ufficio_tecnico, tecnico, tecnico_preventivatore (Alessandro), preventivatore; ogni ruolo vede solo le sue aree (`modiConsentiti()` in index.html).
  Con l'account si entra come se stessi: `utenti.postazione` / `utenti.tecnico` (collegati da 👤 → Utenti, se vuoti
  ricavati dal nome); con una sola area si entra direttamente (`entraModo()`), niente PIN ufficio.
- Password: le cambia SOLO il titolare (pulsante 🔑 in alto, `openPasswords()` in firebase-app.js, visibile solo a OWNER);
  gli altri non possono cambiare la propria. La nuova password va in `utenti/{uid}.nuovaPassword` (scrivibile solo da admin) e
  `scripts/password.js` (stesso workflow degli avvisi) la applica con firebase-admin e la cancella; esito in `passwordCambiata`/`passwordErrore`.

- Foto da WhatsApp: `manifest.json` → `share_target` (POST `./condividi`, campo `media`): `sw.js` tiene i file nella cache
  `iteam-condivisi` e apre `?condividi=N`; `controllaCondivisi()` in index.html fa scegliere l'intervento e usa `caricaFile()`.
  Funziona solo su Android con l'app installata (iPhone non lo supporta: lì si salva in galleria e si usa 📷 Aggiungi).

- Pagina "Gestione" (tab `altro`, `vAltro()` e `ALTRO()` in index.html, solo ufficio): Margini (`margineInt`, `marginePrev`;
  costo ore = `CFG.costoInterno`, costo materiali = `costo` salvato nelle righe o `prezzoAcquisto`), Confronto prezzi (`fontiPrezzo`,
  `stessoArticolo`: codice o misura + parole, `hintPrezzo` nel preventivatore), Incassi e solleciti, Ordini ai fornitori (`ordini`,
  contatti in `CFG.fornitori`, "Ricevuto" carica il magazzino), Furgoni (`magazzino.furgoni = {tecnico: qta}`: il rapportino scarica
  prima dal furgone; il tecnico ha la scheda 🚐 Furgone con i `materialiPrevisti` del prossimo giorno), Contratti (`contratti`),
  Registro F-gas (`fgasMesi`: ≥5 t → 12 mesi, ≥50 → 6, ≥500 → 3, doppio con `rilevatorePerdite`; `ultimoControlloPerdite`
  si aggiorna dal rapportino), Contabilità divisa in 📊 Analisi (`vContabRiepilogo`: KPI, grafico SVG mensile, tipi di costo `CAT_COSTI`/`catCosto` o `contabilita.categoria`, modificabile anche nella Tabella acquisti con `TIPI_COSTO()`, primi clienti e fornitori), 🟢 Vendite (`fatture`; ⬆ `caricaVendite()`: XML FatturaPA letto da `leggiFatturaXml()` → salvata da sola, cliente trovato con `trovaCliente()` (P.IVA/CF/nome) o creato, doppioni saltati, PDF con lo stesso nome allegato; PDF/foto da soli aprono `formFattura({file})`; prova `test/prova-carica-vendite.js`), 🔴 Acquisti (`contabilita`), 📝 Preventivi (`vContabPrev`: accettati con fatture collegate da `fatture.preventivoId`, `statoPrevFat`, 🔗 `collegaFattura`, "+ Fattura di acconto/saldo"), 📋 Tabella (`vContabTabella`, colonne `TAB_COL` vendite/acquisti/spese → `TAB_COLL`, celle modificabili `data-tcell` col|id|campo → `salvaCella` = patch, ordinamento `ui.tabOrd`, ⬇ Excel vero con `scaricaExcelContab()` via SheetJS `loadXLSX()`; prova `test/prova-tabella.js`, serve `/tmp/node_modules/xlsx`), 📅 Scadenziario (`vContabScad`: `vociScad()` = fatture da incassare ⬇ + fatture fornitori e altre spese da pagare ⬆, diviso per mese di scadenza dal più recente al più vecchio (`meseBlocco`: totali ⬇/⬆/saldo del mese, poi tabella Incassi e tabella Pagamenti; mesi passati con voci aperte = ⚠️ scaduto), ✓ Arrivato/Pagato `segnaFattoScad()`; RiBa (`isRiba`: uscita con metodo RiBa) a parte in ogni mese (`parteRiba`), riquadro e filtro 🏦 RiBa (`ui.scadF = "riba"`), 🏦 Confermata alla banca `confermaRiba()` → `rate[i].confermata/confermataIl` o `ribaConfermata/ribaConfermataIl`, conservata da `doc0Rate`, ⬇ `scaricaExcelScad()`; prova `test/prova-scadenziario.js`; su fatture e contabilita: `carico` = N. carico interno (proposto da `nextCarico(col)`), `termini` (`TERMINI`: rimessa diretta, 30/60/90 gg, anche FM) → `scadenza` con `scadDaTermini(data, termini)`, `metodo` (`METODI_PAG`), anche nella Tabella e in `salvaCella`; RATE anche sulle fatture di VENDITA, come gli acquisti: nel modulo `formFattura` (`rateN`/`rataS{i}`/`rataI{i}`, `pianoF` su totale `fatTot`, termini a più scadenze → n rate), colonna Rate (testo) nella Tabella vendite, colonna 📎 Fattura PDF (`allegaFileFattura(id)`, `data-fatfile`: carica in Storage `contabilita/` → `fatture.file`) e nel modulo `formFattura` (riga "Fattura PDF", `window.__fatFileForm`, bottone con onmousedown preventDefault per non perdere il clic al rerender; salva `file` con la fattura) (`fatture.rate` = stesso formato, `incassato` = somma rate incassate; nello scadenziario una voce ⬇ per rata, `segnaFattoScad` aggiorna incassato/dataPagamento; prova `test/prova-rate-vendite.js`). RATE (RiBa o pagamento diviso) nel modulo solo sulle fatture fornitore: `contabilita.rate = [{scadenza, importo, pagata, pagataIl}]` (2–12), nel modulo `rateN` + campi d'appoggio `rataS{i}`/`rataI{i}` calcolati da `pianoRate(data, termini, n, importo)` (termini a più scadenze 30/60/90 → n rate) e ripuliti da `doc0Rate()` (somma = totale, se no blocca); `scadenza` = prima rata aperta, `pagata` = tutte pagate; nello scadenziario una voce per rata (id `docId#i`); acquisti ordinati per N. registro (`carico`, `ui.regCres`, `perMeseReg`), pulsante + Nuova fattura a mano (`data-contab="newa"`); prova `test/prova-riba.js`), 🟠 Altre spese (`vContabSpese`, `spese/{id}` = {data, categoria `CAT_SPESE`, descrizione, beneficiario, importo, pagata, ricorrente, documenti[]}, regole come contabilita: `contab()`; 🔁 `copiaRicorrenti(mese)` copia le ricorrenti del mese prima, da pagare; entrano nell'Analisi come "Risultato dopo le altre spese", nella Tabella e nel terzo foglio dell'Excel), ⏱ Ore dipendenti (`vContabOre`: `registroOre()` per dipendente da `righeOre`/`totaliOre` del mese `ui.oreM`, costo con `CFG.costoInterno`, `tabellaOre`; ⬇ `scaricaExcelOre()` fogli Riepilogo e Giorno per giorno in ore decimali; 🕘 presenze `presenze/{data}_{slug}` = {tecnico, data, inizio, fine, pausaMin, minuti, note} (regole `contab()`): `vPresenzeGiorno()` con celle `data-pres` tec|campo → `salvaPresenza()`, ↧ `propostaPres()` da apertura attività e rapportini, `vPresenzeMese()`, colonna "Ore presenza" nel registro e foglio Presenze nell'Excel; il dipendente segna il SUO orario dal telefono con `boxOrario()` sotto la settimana (`data-mypres`, ▶ Inizio adesso / ⏹ Ho finito adesso → `salvaPresenzaDi(tec, d, campo, val, daTec)`: `daTec` + `uid`; l'inizio apre l'attività e viceversa); l'ufficio inserisce a mano solo se manca (`daUff`, riga ⚠️ manca); regole presenze: contab()/office() tutto, tecnico solo le sue (`mieOre`, uid e tecnico non cambiano), `caricaPresenze()`; prova `test/prova-orario-tec.js`; prova `test/prova-registro-ore.js`), 💰 Da incassare (`vContabCrediti`: crediti a mano in `crediti/{id}` = {chi, descrizione, importo, acconto, scadenza, incassato} + fatture con `daIncassare`/`residuo`); in Vendite e Acquisti `periodoBar()` (anno + mesi, `ui.conAnno`/`ui.conMese`), `totBox()` con e senza IVA, elenco `perMese()` (`vContab()` → `ui.conSez`; file in Storage `contabilita/`; solo titolare e utenti con
  `utenti.contabilita` = spunta 📒 che vede solo il titolare in 👤 Utenti).
- 🏗️ Costi cantiere (Contabilità, `ui.conSez = "cantieri"`, `vContabCantieri()` / `vCantiere(c)`, `ui.cantSel`, regole `contab()`): `cantieri/{id}` =
  {nome, clienteId, indirizzo, inizio, fine, stato, ricavo (pattuito senza IVA), partner (altra azienda), quotaIteam (% del guadagno), kmAR, costoKm};
  `costiCantiere/{id}` = {cantiereId, data, tipo viaggio|materiale|ore|altro (`TIPI_CANT`), persone[], altri, km, costoKm, pedaggi, vitto, ore, costoOra,
  descrizione, fornitore, ndoc, categoria (`CAT_CANT_ALTRO`), pagatoDa (iTeam o partner), importo = `calcVoce()`}. `riepCant()`: totali per tipo,
  per chi ha pagato (con quota: spettanza = spese pagate + quota del guadagno), per dipendente (viaggio diviso tra chi era sul furgone), giorno per giorno;
  ⬇ `scaricaExcelCant()` fogli Riepilogo e Giorno per giorno. Prova `test/prova-cantieri.js`.
  ATTENZIONE: ogni nuova collezione riservata va aggiunta anche all'elenco di esclusione della regola generica in fondo a firestore.rules.
- Solo ufficio vero (Tommaso e Irene = titolare/admin e ruolo `ufficio`, NON `ufficio_tecnico` né tecnici): `uffVero()`.
  Registro F-gas (`fgasOps/{id}`: interventi sul gas da comunicare alla Banca Dati entro 30 gg; il tecnico li crea dal
  rapportino con `campiFgasRap`/`salvaFgasRap`, id = id intervento, ma non li legge), `formFgasOp()` dall'ufficio: prima il cliente (tutta la rubrica), poi i suoi impianti
  (anche senza gas) o "+ Nuovo impianto" (`__nuovo`, creato al salvataggio), gas e carica salvati anche sull'impianto (prova `test/prova-fgas-cliente.js`), Libretti e catasto (`vLibretti`,
  campi impianto `potenzaKw, codiceCatasto, statoCatasto, dataLibretto, ultimoREE, reeAnni, reeInviato`; REE da 12 kW,
  `stampaLibretto()`), Detrazioni (`detrazioni/{id}`, ENEA entro 90 gg da `fineLavori`). Avvisi in `extraOggiUff()`.
- 🚚 Mezzi e scadenze (tab Gestione `mezzi`, `vMezzi()`, solo `uffVero()`, regole `ufficio()`): `mezzi/{id}` (targa, revisione calcolata da
  `revisioneScad()` = 4 anni dall'immatricolazione poi 2, 1 se `oltre35`, fine mese; assicScad, bolloScad, tagliando per data e km,
  noleggio/leasing con rata e km compresi, `documenti[]` caricati con `caricaDocMezzo()`/`fotoDocMezzo()`), `attrezzature/{id}`
  (verifica/taratura ogni N mesi) e patentini F-gas dei tecnici (`patScad` in 👷). Avviso in `extraOggiUff()` con `scadenzeVicine()`. Prova: `test/prova-mezzi.js`.
- ⏱ Ore tecnici: rapportino `minutiLavoro` (fine − inizio − pausa) e, se due tecnici con orari diversi (spunta `stessoOrario` tolta),
  `minutiTec = {nome: minuti}`. `oreRap(x)`/`righeOre(mese, tec)`/`totaliOre()`: Interventi → Ore tecnici (`vOre`: totale mese per tecnico,
  `tabellaOre` giorni × tecnici con rosso oltre `ORE_GIORNO` = 8 h, dettaglio con `ui.oreTec`) e per il tecnico la scheda ⏱ Le mie ore (`vMieOre`). Prova: `test/prova-ore.js`.
  Ore libere `oreLibere/{id}` = {tecnico, uid, tipo (`TIPI_ORE`: Altro lavoro = ora lavorata; Ferie/Permesso/Malattia = assenze), data, dataFine
  (più giorni, `giorniTra()` salta sabato e domenica), minuti al giorno, descrizione, da}: `formOreLibere()`, `caricaOreLibere()` (ufficio tutte; tecnico solo
  `where uid` + `where tecnico` = `mioTecnico()`, le regole `mieOre()` lo impongono; cancella solo l'ufficio).
- ⏰ Allarmi ai tecnici (lun–ven): `scripts/allarmi.js` (workflow `allarmi.yml` poco prima, `--aspetta` l'ora esatta; riserva nel workflow avvisi):
  8:00 "hai aperto l'attività?" a chi non ha `giornate/{data}_{slug tecnico}` (= {tecnico, data, alle, uid, pos}: pulsante 🟢 Apri l'attività in `boxApertura()`
  o da ▶ Inizia in `startJob`) e non è assente tutto il giorno (oreLibere); 17:30 "hai compilato il rapportino?" a chi ha lavori di oggi o in corso
  senza rapportino. Una volta sola: `allarmi/{turno}-{data}_{tecnico}` con create(). Notifica "forte" (`data.forte` → `sw.js`: requireInteraction, vibrazione).
  ⏰ `mettiSveglia()` scarica un .ics con i due allarmi ricorrenti nel calendario del telefono. Ufficio: `boxAperture()` in `extraOggiUff()`.
  Prove: `test/prova-allarmi.js` (script, finto Firestore), `test/prova-apertura.js` (pagine).
- 📅 Pagina del tecnico: in alto `settimanaTec()` (lun–dom, frecce `ui.tecW`, giorno scelto `ui.tecG`, assenze da oreLibere); sotto, nella scheda "oggi", gli interventi del giorno scelto per esteso (`intCard` con `esteso` + `dettaglioTec()`: indirizzo con mappe, telefono, impianto, collega, descrizione intera). Sotto la settimana solo i lavori del giorno; le altre sezioni (prossimi, mese, clienti, inviati, furgone, ore, da assegnare `liberi`, + lavoro non programmato) sono nel ☰ Menu (`menuTecnico()`, `data-m`), aperte con `ui.tecF` e il pulsante ← I lavori del giorno. Prova: `test/prova-settimana.js`.
- ✉️ Lettere e comunicazioni (tab Gestione `lettere`, `vLettere()`, ufficio, regole `office()`): `comunicazioni/{id}` = {numero (N/anno, `numLettera()`), data, luogo,
  clienteId, destinatario (righe), oggetto, apertura, testo, saluti, firma, allegati}; `formLettera()` con modelli `MODELLI_LETTERA()`, `detLettera()`,
  `letteraPdf(l, anteprima)` con la stessa carta intestata dei preventivi (`cartaIntestata(doc, W, M, y)`, usata anche da `prevPdf`). Prova `test/prova-lettere.js`.
- 🩺 Impegni personali (`impegni/{id}` = {tecnico, uid, tipo `TIPI_IMPEGNO`, data, giornata, ora, oraFine, descrizione, permesso, da}): `formImpegno()`, `caricaImpegni()`,
  `impegniDi(d, tec)`, `impCard`/`impChip`, persone da `dipendenti()` (tecnici + postazioni). Nel Calendario, `giornoPopup`, `settimanaTec` e pagina del tecnico;
  avviso in `formIntervento` (`impInfoTec`). Con `permesso` crea `oreLibere/imp-{id}` (Permesso, ore = durata). Regole: ufficio tutto, il dipendente i suoi (`mieOre`),
  anche cancellare; in `NO_REGISTRO`. Prova `test/prova-impegni.js`.
- Cliente scritto a mano nei preventivi: in `formPreventivo` (clienteId vuoto = `CLI_A_MANO`, campi nuovoNome/nuovoCognome/…) e nel preventivatore
  (`data-qcli` = "__mano", campi `data-qnuovo` → `QT.nuovo`, `clienteTmp` per l'anteprima PDF): al salvataggio `creaClienteAMano()` lo crea in rubrica
  (nome = "Nome Cognome", `nomeProprio`, `cognome`, `recente: true`). Prova `test/prova-cliente-a-mano.js`.
- Scheda del cliente nuovo condivisa: `campiCliNuovo(vis, info)` (tipo Privato/Azienda/Condominio/Ente `nuovoTipo`, nome+cognome o ragione sociale, tel, email,
  indirizzo, CAP, città, P.IVA/CF `nuovoPiva`, referente `nuovoRef`), `datiCliNuovo(v)`, `nomeCliNuovo(v)`, `CAMPI_CLI_NUOVO` (da togliere prima di salvare);
  usata in `formPreventivo` e `formIntervento`; nel preventivatore gli stessi campi in `QT.nuovo` (tipo, cap, piva, referente). Prova `test/prova-prev-cliente-dati.js`.
- Cliente nuovo nel modulo Nuovo intervento (`formIntervento`, solo se nuovo, non in modifica): cliente vuoto = `CLI_NUOVO_INT`, campi nuovoNome/nuovoCognome/
  nuovoTel/nuovoEmail/nuovoInd/nuovoCitta → `creaClienteAMano(d, nota)` prima di salvare; anche l'impianto nuovo (`__nuovo`) si può aggiungere subito. Prova `test/prova-intervento-cliente-nuovo.js`.
- Scheda preventivo (`detPreventivo`): 👁 `anteprimaPrev(p)` (finestra aperta subito, poi blob del PDF) e ✉️ `inviaPrevMail(p)`: email (salvata nel cliente
  se cambia), oggetto, messaggio; PDF già pronto all'apertura; `navigator.share` con il file (indirizzo copiato negli appunti), altrimenti scarica il PDF
  + `mailLink`. Segna `inviatoA`/`inviatoIl` e stato Inviato. Prova `test/prova-prev-mail.js`.
  Più destinatari: campi `altri` (separati da virgola/;/spazio) e `cc`, `listaMail()`/`mailOk()`, indirizzo sbagliato blocca; tutti copiati negli appunti per «Condividi»,
  altrimenti `mailLinkPiu(to[], cc[], …)`; con la spunta `ricorda` salvati nel cliente (`clienti.emailAltri`/`emailCc`, riproposti la volta dopo);
  `inviatoA` = elenco, `inviatoCc`. Prova `test/prova-prev-mail-piu.js`.
- Colore dei tecnici: `tecColor(n)` usa `CFG.tecnici[i].colore` (scelto in `formTecnico`: campo color + tavolozza `TEC_SCELTA`, pulsanti `data-colsw`,
  avviso se già usato), altrimenti `TEC_COL` in ordine. In ufficio la legenda del calendario (`data-tecol`) apre il tecnico. Prova `test/prova-colore-tecnico.js`.
- 🇮🇹 Festività: `festa(d)` (fisse in `FESTE_FISSE` + Pasqua/Pasquetta da `pasquaDi(y)`), `domenica(d)`, `weekend(d)` (sabato e domenica ambrati, classe `we`): vista Mese (classi `festa`/`dom`/`we`, `.fest-lb`),
  vista Settimana (`list-date festa`), `settimanaTec` (`.sg.fe`) e banner in `giornoPopup`. Prova `test/prova-feste.js`.
- 📋 Lavori da eseguire (tab Gestione `dafare`, `vDaFare()`, ufficio, regole `office()`, in `COLS_SOLO_UFFICIO`): `lavoriDaFare/{id}` = {clienteId o nuovoNome/nuovoCognome/
  nuovoTel/nuovoInd, tipo, priorita (`PRIO_DF`), descrizione, tecnico, durata (ore), entro, note, stato da fare|programmato, interventoId, programmatoPer};
  `formDaFare()`, 📅 `calendarizzaDF()` = crea il cliente se scritto a mano, poi `formIntervento(x, dopo)` (dopo riceve id e valori) e segna programmato.
  Riquadro verde nel Calendario con il numero (`daFareAperti()`). Prova `test/prova-lavori-da-fare.js`.
- Cantieri (`isCant`, `giorniInt`, `giornoLav`): con "lun–ven" (5) o "lun–sab" (6) i festivi (`festa(d)`) sono esclusi; "tutti i giorni" (7) solo se scelto apposta
  (il trasferimento da iPhone ora usa 5). Tecnici diversi giorno per giorno: `x.squadre = {data: {tecnico, tecnico2}}`; `tecG(x, d)`, `haTecG`, `tecTxtG`, `squadraDi`;
  `haTec` = squadra principale + tutte le squadre del cantiere. Scheda intervento → `boxSquadre()` / `formSquadra(x, d)` ("solo questo giorno" o "da qui alla fine").
  Calendario (filtro tecnico, colori, `giornoPopup`), `settimanaTec` e pagina del tecnico usano il giorno. Prova `test/prova-squadre-cantiere.js`.
- Più di due tecnici su un lavoro: `interventi.altriTecnici = [nomi]` (spunte "👷 Altri tecnici" in `formIntervento`, compaiono quando c'è il secondo tecnico) e
  `squadre[d].altri` in `formSquadra`. `tecLista(t1, t2, altri)` toglie i doppioni; `tecDi`/`tecG`/`haTec` li includono, `tecTxt` = `elencoNomi()` ("A, B e C").
  Script: avvisi.js (stato `avvisi/{id}-t-{nome}`), allarmi.js e promemoria-clienti.js li contano. Prova `test/prova-tutti-tecnici.js`.
- 📚 Manuali tecnici (tab Gestione `manuali` → `vManuali(false)`; tecnici dal ☰ Menu voce `manuali` → `vManuali(true)`, solo lettura): `manuali/{id}` =
  {titolo, categoria (`CAT_MAN`), marca, modello, note, url, fileId, dimensione, nomeFile}; PDF in Storage `media/`. ⬆ `caricaManuali()` (più file insieme; nome
  "Categoria - Marca - Titolo.pdf" compila da solo, altrimenti `catDaNome()`), ✏️ `formManuale()`. Regole: legge `active()`, scrive `office()`. Prova `test/prova-manuali.js`.
  Caricati anche da Claude: pacchetto cifrato con `manuali: {aes, voci: [{id, file, titolo, categoria, marca, nomeFile}]}` + PDF cifrati in `importa/manuali/*.enc`
  (iv 12 + tag 16 + dati, AES-GCM), su un ramo provvisorio avviato con `gh workflow run importa.yml --ref <ramo>` (poi cancellare il ramo);
  `caricaManuali()` in importa-sicuro.js, id fisso `man-…`, niente doppioni. Prova `test/prova-importa-manuali.js`.
- 🧾 Scadenze dell'azienda (tab Gestione `scadaz`, `vScadAzienda()`, solo `uffVero()`, regole `ufficio()`, caricata con fgasOps/mezzi): regole fisse `SCAD_BASE`
  (F24 dipendenti, IVA mensile o trimestrale, LIPE, bollo, INAIL, CU, tassa libri sociali, INPS artigiani socio, bilancio, IRES/IRAP, diritto camerale, Redditi/770, tredicesime)
  + voci a mano `scadenzeAzienda/{id}` tipo "voce" {titolo, cat, giorno|"fine", mesi[], importo, attiva} (`formScadVoce`); doc "base-<id>" {off, importo, note} (`formScadBase`),
  "impostazioni" {iva}, "fatto-<chiave>" (pulsante `data-azok`, NON data-scadok che è dello scadenziario). `scadAnno(y)`, date spostate con `lavDopo()` (weekend/festivi),
  agosto al 20; in più bollo/assicurazione/revisione/tagliando dei `mezzi` (`scadenzeMezzo`), verifiche `attrezzature` e patentini (cat "Mezzi e assicurazioni", date non spostate). Nel calendario `scadDi(d)`/`scadChip`, in `giornoPopup` e in `extraOggiUff()` (7 giorni); ⬇ `icsScad(y)` per il telefono. Prova `test/prova-scadenze-azienda.js`.
- Giorno di oggi contornato di verde (#16a34a): `.cal .d.today`, `.list-date.oggi`, `.sg.oggi` (CSS in fondo allo <style>).
- Calendario: toccando un giorno (vista Mese) si apre `giornoPopup(g)` con gli appuntamenti; i tocchi dentro passano alla pagina.
- Trasferimento dal calendario iPhone (solo titolare, `vTrasfCal()` dal Calendario): il titolare incolla il link del
  "Calendario pubblico" iCloud in `calendariFeed/impostazioni.icloudUrl`; `scripts/calendari.js` (workflow avvisi, ogni 10 min)
  copia gli appuntamenti futuri in `eventiCal/{id}`; "Trasferisci" apre `formIntervento(x, dopo)` precompilato e segna `convertito`,
  "Salta" = `nascosto`; "Ho finito" toglie il link e svuota la lista.
- Grafica: tema "Giovane" (viola #6c4cf1, corallo #ff6b4a, menta) in fondo al <style> di index.html, font Nunito; `.hero` in `vOggi()`.
- Scheda impianto `detImpianto()` con etichetta QR (link `?imp=ID`, `controllaLinkImpianto()`).
- Timbratura: `posizione()` salva `interventi.inizioPos` (▶ Inizia) e `rapportino.finePos` (invio), visibili solo all'ufficio.
- 🔒 Il tecnico (ruolo `tecnico`, NON tecnico_preventivatore/ufficio_tecnico) vede SOLO i lavori a lui assegnati: `interventi.tecKey` = nomi in minuscolo di
  tecnico, tecnico2, altriTecnici e squadre (`tecKeyDi()`, messo da save/patch; l'ufficio sistema quelli sbagliati con `allineaTecKey()`); l'app carica
  `where("tecKey", "array-contains", chiaveMia())` (`soloMiei()`), chiave = `utenti.tecnico` o, se vuoto, il nome dell'account (= `tecMio()` nelle regole, che lo impongono
  su lettura/creazione/modifica). `scripts/tec-key.js` ricalcola tutto e collega `utenti.tecnico` dei tecnici al nome in CFG.tecnici: gira prima di pubblicare
  le regole (regole.js) e ogni notte (backup.yml). Niente "Lavori da assegnare" per il tecnico; i suoi Clienti = quelli dei suoi lavori (cercando ≥3 lettere, gli altri recenti).
  Il finto database dei test conta tecKey mancante come già allineato. Prova `test/prova-solo-miei.js`.
- Ruoli: tecnico e preventivatore non caricano fatture, ordini, contratti (`colsPerMe()`), e le regole lo impediscono.
- Sicurezza: elimina solo ufficio/admin (`puoEliminare()` + regole). `remove()` copia il documento in `cestino/{id}` = {col, docId, dati, titolo, chi, il}
  prima di cancellarlo; `save`/`patch`/`remove` aggiungono `registro/{id}` = {col, docId, azione, titolo, campi, chi, il} (no listino e code di servizio).
  Pagina Gestione → 🗑️ Cestino e registro (`vCestino`, ripristina = set del documento + cancella dal cestino; "per sempre" solo admin).
  Regole: preventivi solo ufficio e preventivatori; listino legge ufficio+preventivatori, scrive ufficio; registro solo aggiunte.
  I file di commesse e contabilità non si cancellano più con il documento (servono al ripristino).
- Dati riservati (`RISERVATI`, `dividi()`/`unisci()`/`scriviRis()` in index.html): prezzi d'acquisto del magazzino (prezzoAcquisto,
  prezzoListino, sconto, costo) stanno in `magazzinoPrezzi/{id}` (solo ufficio + preventivatori); descrizione e documenti NON condivisi
  delle commesse in `commesseRiservate/{id}` (solo ufficio). save/patch dividono da soli; in memoria S.magazzino/S.commesse sono uniti.
  Rubrica: `clienti.recente` (+ `ultimoMs`) = attività nell'ultimo anno; chi non è titolare/admin/ufficio carica solo `where("recente","==",true)`
  e le regole lo impongono. `toccaCliente()` lo rimette a true a ogni intervento/preventivo/fattura…; `scripts/clienti-recenti.js` (workflow
  backup, ogni notte) lo ricalcola. `migraRiservati()` (all'apertura del titolare, stato in `config/migrazioni`) sposta i dati vecchi.
  Nei test `window.__S` = S (solo con il finto database).
- Backup notturno: `.github/workflows/backup.yml` → `scripts/backup.js` salva `backups/backup-AAAA-MM-GG.json` in Storage (30 giorni);
  la domenica (o avvio a mano) manda anche la copia compressa `.json.gz` per email a carone.t46@gmail.com e carone.t@me.com (fuori da Firebase); 👤 → Importa accetta il .gz.
- Importazione sicura di dati riservati (per ora solo `mezzi`, `attrezzature`): `.github/workflows/importa.yml` → `scripts/importa-sicuro.js`.
  Push senza `importa/pacchetto.enc` = crea chiave (privata in Storage `importa/`, pubblica nel log: `gh run view ID --log`); poi si cifra il JSON
  {collections, media: {idVecchio: dataUrl}} (RSA-OAEP sha256 + AES-256-GCM: {chiave, iv, tag, dati} base64), push in `importa/pacchetto.enc`
  → importa e distrugge la chiave. Poi togliere il file con commit "[skip ci]". Anche 👤 → Importa carica i `documenti[]` dai `media`.
- Registro fatture → clienti: `scripts/unisci-registro.js` (chiamato da importa-sicuro.js se il pacchetto ha `registro: {righe: [{tipo, numero, data, cliente{…}, descrizione, impianto?}]}`):
  clienti trovati per P.IVA/CF/nome (anche parole invertite) → solo campi mancanti + `lavori[]` (storico) + recente; nuovi creati; fatture già presenti (stesso numero
  `normNum` e anno) collegate al cliente; impianti delle installazioni creati se mancano. Nel log solo numeri. Scheda cliente: `lavoriCliente()`. Prova `test/prova-unisci-registro.js`.
- Archivio preventivi 2026: `scripts/unisci-preventivi.js` (pacchetto con `preventivi: {voci, esistenti}`; `prova: true` = solo controllo, chiave conservata):
  id fisso `arch26-<numero>`, `archivio: true`, `dataStimata`, `testoOriginale`, `documenti[]` (PDF originali in media/), cliente trovato o creato; preventivi
  del gestionale con lo stesso numero rinominati (`numeroPrima`). Prova `test/prova-unisci-preventivi.js`.
- Preventivo nuovo preparato da Claude: `scripts/nuovo-preventivo.js` (pacchetto con `nuoviPreventivi: [{id, data, cliente, oggetto, righe, iva, validita, note, docs, numeroAtteso}]`;
  `prova: true` = solo prossimo numero, chiave conservata): stato Bozza, tutte le voci, numero = ultimo + 1, non tocca gli altri. `sostituisci: true` = rifà la bozza con lo stesso id (stesso numero), solo se non modificata a mano né inviata (cliente senza P.IVA nel pacchetto = resta quello della bozza). Prova `test/prova-nuovo-preventivo.js`.
- Preventivi mese per mese: `vPrevMesi()` (icone `.mese-tile` `data-prevm`, anno `data-preva`, `ui.prevM`/`ui.prevA`, `ordPrev`/`numPrev` per "8 bis"),
  scheda con 📎 `documenti` e testo originale. `formPreventivo` salva `{...p, ...v}` (non perde firma, invio, allegati). Prova `test/prova-prev-mesi.js`.
- Nome cliente scritto a mano sulle fatture: `fatture.clienteNome` (ragione sociale), mostrato da `nomeFat(f)` ovunque (elenchi, Tabella, Excel, scadenziario,
  analisi); nella Tabella vendite colonna `clienteNome` scrivibile con suggerimenti `dl-clienti` (se uguale a un nome della rubrica → collega `clienteId`,
  `cliDaNome`); nel modulo `formFattura` cliente della rubrica facoltativo + campo `clienteNome`; il modulo salva `{...f, ...v}`. Prova `test/prova-cliente-fattura.js`.
- 💶 Acconti sulle fatture d'acquisto senza rate: `contabilita.pagamenti = [{data, importo, metodo, nota}]`, `pagatoAcq(d)`/`residuoAcq(d)`; nello scadenziario
  la voce vale il residuo (con "tot. …, acconti …") e ha il pulsante 💶 Acconto (`data-scadacc` → `formAcconto(d)`: importo, data, metodo, nuova scadenza del resto,
  `scadenzaOriginale`); saldata da sola quando gli acconti arrivano al totale; ✓ Pagato aggiunge il "Saldo" ai pagamenti; nel modulo `formContab` righe `pagamenti`;
  totali "da pagare" e colonne Acconti pagati / Da pagare nella Tabella acquisti. Prova `test/prova-acconto-acquisti.js`.
  Stessa cosa sugli INCASSI (fatture di vendita senza rate): `fatture.pagamenti` + `incassato` = somma (usato da `residuo(f)`), `pagFat(f)` (se c'era solo
  `incassato` lo mostra come "Già incassato"), `incFat(f)`; `formAcconto(d, "fatture")` dal pulsante 💶 Acconto (`data-scadacc` col|id), righe `pagamenti` nel
  modulo `formFattura`, ✓ Arrivato aggiunge il "Saldo", colonna Acconti incassati nella Tabella vendite. Prova `test/prova-acconto-vendite.js`.
- ↩ Note di credito sulle vendite: documento in `fatture` con `tipo: "Nota di credito"`, imponibile NEGATIVO (forzato anche all'apertura dei dati), `pagata: true`,
  `ncFatturaId` = fattura compensata. `formNota(n)` (importi scritti in positivo; `formFattura` ci rimanda da sola) dai pulsanti `data-ncda` sulla scheda, `data-contab="newnc"`,
  `data-tnew="nota"`, `window.__ncDa(id)`. Il tolto NON si salva sulla fattura: si ricava con `ncDi`/`stornatoDi`; usare sempre `isNC`, `isStorn` (anche vecchio `stornata`),
  `daIncassare`, `residuo`, `impNetto`, `rateNette` (scala dalle ultime rate aperte), `creditoCli` (già pagata = cliente a credito) e `pagaFat(x)` per segnare saldata.
  Prova `test/prova-note-credito.js`.
- 🛠️ Manutenzioni (tab Gestione `manut`, `vManut()`, pulsante anche nel Calendario, ufficio): il titolare vuole SOLO cliente, data e ore. NESSUNA collezione nuova: sono gli `interventi` di
  tipo Manutenzione, quindi già in calendario. `formManut()` (cliente anche nuovo) salva `orePreviste`, tecnico vuoto e `promemoria: false`; celle `data-mancell` id|campo (data, orePreviste).
  `orePreviste` si vede in `intCard`, `detIntervento` e nel modulo `formIntervento`. Colonna Note = `descrizione`. Prova `test/prova-manutenzioni.js`.
  Caricate anche da Claude: pacchetto cifrato con `manutenzioni: [{id, nome, piva, data, ore, descrizione}]` → `scripts/carica-manutenzioni.js` (`prova: true` = solo controllo;
  id fisso, niente doppioni, non crea clienti). Prova `test/prova-carica-manutenzioni.js`.
  `calendario: [{id, data, ora, tecnico, nota}]` → `calendarizza()` nello stesso file: sposta/assegna quelle non toccate a mano e segna `avvisi/{id}` (niente raffica di notifiche).
- Regole: `.github/workflows/regole.yml` → `scripts/regole.js` le pubblica da solo quando cambiano (se fallisce, vanno incollate a mano).

## Dati (Firestore)
Collezioni: clienti, impianti, interventi, preventivi, fatture, magazzino, listino, dico, commesse, contratti, ordini, contabilita, config/impostazioni,
utenti/{uid} = {email, nome, ruolo: admin|ufficio|tecnico|preventivatore|nuovo, attivo}.
Il proprietario è carone.t46@gmail.com (sempre amministratore, costante OWNER in firebase-app.js e nelle regole);
secondo titolare di riserva segreteria.iteam@gmail.com (`OWNERS` in firebase-app.js, stesso elenco in firestore.rules e storage.rules).
Media: `interventi.media[] = {id, url, tipo, da, il}`; `magazzino.foto` + `fotoUrl`.

## Regole di lavoro
- Mantieni l'app in un solo `index.html` e senza passaggi di build.
- Prima del push: `node --check` sullo script estratto e prova in Chromium (Playwright) con un finto
  `window.claude` (vedi `test/fbmock.js e test/prova.js` se presente).
  Giro di controllo completo: `node test/prova-giro-completo.js` (tutte le pagine per ogni ruolo, elenca gli errori)
  e `node test/prova-flussi.js` (rapportino → verifica → fattura → pagata; preventivo → accettato → fattura).
  I test usano un piccolo server locale o `route(/^https:\/\//)`: con `file://` i listini JSON non si caricano.
- Non mettere mai dati dei clienti nel repository (è pubblico).
