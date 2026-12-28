/** @OnlyCurrentDoc  Limita lo script al solo Sheet collegato (niente accesso al resto del Drive). */

/**
 * Riceve le risposte del form RSVP e le salva nel Google Sheet collegato.
 *
 * Setup (una sola volta, dettagli nel README):
 *   1. Dal Google Sheet: Estensioni → Apps Script, incolla questo file.
 *   2. Esegui `setup` dall'editor (crea/aggiorna i fogli "Risposte" e "Riepilogo").
 *      Se modifichi questo file: rilancia `setup` e crea una nuova versione del deployment.
 *   3. Esegui il deploy → Nuovo deployment → App web
 *        - Esegui come: Me
 *        - Chi ha accesso: Chiunque
 *   4. Copia l'URL /exec in CONFIG.SCRIPT_URL di index.html.
 */

const SHEET_RESPONSES = "Risposte";
const SHEET_SUMMARY = "Riepilogo";

// Ordine colonne nel foglio: [chiave inviata dal form, intestazione]
const COLUMNS = [
  ["_timestamp", "Data"],
  ["nome", "Nome"],
  ["partecipa", "Partecipa"],
  ["provenienza", "Provenienza"],
  ["composizione", "Composizione"],
  ["partner", "Partner"],
  ["adulti", "Adulti"],
  ["bambini", "Bambini"],
  ["totale_persone", "Totale persone"],
  ["eta_bambini", "Età bambini"],
  ["babysitter", "Babysitter"],
  ["bambini_babysitter", "Bambini babysitter"],
  ["allergie", "Allergie"],
  ["allergie_dettagli", "Dettagli allergie"],
  ["vegetariano", "Vegetariano"],
  ["menu_vegetariani", "Menù vegetariani"],
  ["corner", "Corner preferito"],
  ["transfer", "Navetta"],
  ["posti_transfer", "Posti navetta"],
  ["pernottamento", "Struttura 23/10 scelta da noi"],
  ["auto", "Auto a disposizione"],
  ["note", "Note"],
];
const NUMERIC_KEYS = ["adulti", "bambini", "totale_persone", "bambini_babysitter", "posti_transfer", "menu_vegetariani"];

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.website) return ok_(); // honeypot compilato → bot, ignoro

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getResponsesSheet_();
    const row = COLUMNS.map(([key]) => {
      if (key === "_timestamp") return new Date();
      const v = p[key] == null ? "" : String(p[key]).slice(0, 2000);
      if (NUMERIC_KEYS.includes(key)) return Number(v) || 0;
      return sanitize_(v);
    });
    sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }
  return ok_();
}

/** Evita che un testo venga interpretato come formula (=, +, -, @). */
function sanitize_(v) {
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function ok_() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}

function getResponsesSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_RESPONSES);
  if (!sh) sh = ss.insertSheet(SHEET_RESPONSES);
  // Riscrive sempre la riga di intestazione: così un foglio creato con una versione precedente si aggiorna.
  const header = sh.getRange(1, 1, 1, COLUMNS.length);
  header.setValues([COLUMNS.map(([, h]) => h)]).setFontWeight("bold");
  sh.setFrozenRows(1);
  return sh;
}

/** Da eseguire una volta dall'editor: crea "Risposte" e "Riepilogo". */
function setup() {
  getResponsesSheet_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SHEET_SUMMARY) || ss.insertSheet(SHEET_SUMMARY);
  sh.clear();

  const col = (key) => {
    const i = COLUMNS.findIndex(([k]) => k === key);
    const letter = String.fromCharCode(65 + i); // max 26 colonne, ok qui
    return `${SHEET_RESPONSES}!${letter}2:${letter}`;
  };
  const R = {
    nome: col("nome"), partecipa: col("partecipa"), prov: col("provenienza"),
    adulti: col("adulti"), bambini: col("bambini"), tot: col("totale_persone"),
    baby: col("bambini_babysitter"), allergie: col("allergie"),
    posti: col("posti_transfer"), pern: col("pernottamento"), auto: col("auto"), veg: col("menu_vegetariani"),
    corner: col("corner"),
  };
  const cornerLetter = R.corner.split("!")[1][0];

  // Nota: setFormula usa sempre la sintassi inglese (virgole), indipendentemente dalla lingua del foglio.
  const rows = [
    ["Voce", "Valore"],
    ["Risposte ricevute", `=COUNTA(${R.nome})`],
    ["Non partecipano (risposte)", `=COUNTIF(${R.partecipa},"no")`],
    ["Persone totali", `=SUM(${R.tot})`],
    ["  di cui adulti", `=SUM(${R.adulti})`],
    ["  di cui bambini", `=SUM(${R.bambini})`],
    ["Persone dalla Puglia", `=SUMIF(${R.prov},"puglia",${R.tot})`],
    ["Persone da fuori regione", `=SUMIF(${R.prov},"fuori",${R.tot})`],
    ["Posti navetta da Oria", `=SUMIF(${R.prov},"puglia",${R.posti})`],
    ["Posti navetta da aeroporto Brindisi", `=SUMIF(${R.prov},"fuori",${R.posti})`],
    ["Persone in struttura 23/10 (scelta da noi)", `=SUMIF(${R.pern},"si",${R.tot})`],
    ["Persone da fuori senza auto", `=SUMIFS(${R.tot},${R.prov},"fuori",${R.auto},"no")`],
    ["  di cui pernottano il 23/10", `=SUMIFS(${R.tot},${R.pern},"si",${R.auto},"no")`],
    ["Bambini per babysitter", `=SUM(${R.baby})`],
    ["Risposte con allergie/intolleranze", `=COUNTIF(${R.allergie},"si")`],
    ["Menù vegetariani", `=SUM(${R.veg})`],
  ];
  rows.forEach((r, i) => {
    sh.getRange(i + 1, 1).setValue(r[0]);
    if (i === 0) sh.getRange(1, 2).setValue(r[1]);
    else sh.getRange(i + 1, 2).setFormula(r[1]);
  });
  sh.getRange(1, 1, 1, 2).setFontWeight("bold");
  sh.autoResizeColumn(1);

  // Voti corner (un voto per risposta), ordinati dal più votato.
  sh.getRange(1, 4).setFormula(
    `=QUERY(${R.corner},"select ${cornerLetter}, count(${cornerLetter}) where ${cornerLetter} <> '' ` +
    `group by ${cornerLetter} order by count(${cornerLetter}) desc label ${cornerLetter} 'Corner', count(${cornerLetter}) 'Voti'",0)`
  );
  sh.getRange(1, 4, 1, 2).setFontWeight("bold");
  sh.autoResizeColumn(4);
}
