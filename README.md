# Alessia & Mattia: sito RSVP

Un solo file statico (`index.html`) più uno script Google Apps Script che salva le risposte in un Google Sheet. Non servono build, dipendenze o un server.

```
matrimonio-rsvp/
├── index.html          # sito completo (HTML + CSS + JS inline)
└── apps-script/
    └── Code.gs         # backend: riceve il POST e scrive sul Google Sheet
```

## 1. Google Sheet + Apps Script

1. Crea un Google Sheet vuoto, per esempio "Matrimonio – RSVP".
2. Vai su **Estensioni → Apps Script**, cancella il contenuto di `Code.gs` e incolla `apps-script/Code.gs`.
3. Seleziona la funzione `setup` e premi **Esegui**. Autorizza l'accesso quando te lo chiede. Lo script crea i fogli `Risposte` e `Riepilogo`.
4. Vai su **Esegui il deployment → Nuovo deployment → tipo "App web"**:
   - Esegui come: **Me**
   - Chi ha accesso: **Chiunque**
5. Copia l'URL che finisce con `/exec`.

> Se poi modifichi `Code.gs`, l'URL continua a servire la versione vecchia finché non vai su **Gestisci deployment → modifica → Versione: nuova versione**.

## 2. Configura il sito

In `index.html`, in fondo al file, c'è il blocco `CONFIG`:

```js
const CONFIG = {
  SCRIPT_URL: "https://script.google.com/macros/s/XXXX/exec",
  RSVP_DEADLINE: "31 luglio 2027",   // vuoto = frase nascosta
  IBAN: "IT78L03268223000EMH01491843",
  IBAN_HOLDER: "Mattia Baldari",
  NOTES: ["Dress code: elegante"],   // vuoto = sezione Note nascosta
  WEDDING_DATE: "2027-10-23T16:45:00+02:00",
};
```

Se `SCRIPT_URL` è vuoto, il form lavora in modalità prova: non salva niente e stampa i dati nella console del browser.

## 3. Test in locale

```sh
cd matrimonio-rsvp && python3 -m http.server 8000
# apri http://localhost:8000
```

Invia una risposta di prova e controlla che compaia una riga nel foglio `Risposte`.

## 4. Deploy su GitHub Pages

```sh
cd matrimonio-rsvp
git init && git add . && git commit -m "Add wedding RSVP site"
gh repo create matrimonio-rsvp --public --source . --push
gh api -X POST repos/{owner}/matrimonio-rsvp/pages -f "source[branch]=main" -f "source[path]=/"
```

Il sito sarà su `https://<utente>.github.io/matrimonio-rsvp/`. Con un repo privato, GitHub Pages richiede un piano a pagamento.
Dominio personalizzato (opzionale): aggiungi un file `CNAME` con il dominio e configura il DNS come indicato da GitHub.

## Note

- **Privacy:** l'URL `/exec` sarà visibile nel sorgente della pagina. Con questo URL chiunque può *aggiungere* righe, ma nessuno può leggere il foglio. Il foglio resta privato e lo vedi solo tu.
- **Anti-spam:** c'è un campo nascosto (honeypot). Le richieste che lo compilano vengono scartate.
- **Formula injection:** i testi che iniziano con `= + - @` vengono salvati con un apostrofo davanti, così il foglio li tratta come testo.
- **Il foglio `Riepilogo`** calcola i totali: persone, posti navetta (Oria / aeroporto di Brindisi), persone che pernottano il 23/10, persone da fuori senza auto (per decidere la navetta di ritorno), bambini per babysitter, menù vegetariani e numero di risposte con allergie.
- **Doppioni:** il sito non può impedire che una coppia compili il form due volte. Il form lo chiede in modo esplicito, ma conviene dare un'occhiata ai nomi nel foglio.
