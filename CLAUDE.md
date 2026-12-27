# G Work di Gabriele: istruzioni per il suo Claude

- Cosa è: la G Work di Simone senza le sue cose personali. Gabriele la fa sua insieme a te. Parla in italiano semplice.
- Ultimo aggiornamento: domenica 27 dicembre 2026, Claude (Claude Code) sul PC di Simone, chiesto da Simone: l'app ora sta intera in `app/`, con lo stile di Gabriele.

## Come è fatta

- `app/` è l'app, tutta. Si cambia lì, a mano. Non si monta più da quella di Simone: è quella con lo stile The Real World fatto con Gabriele, più le funzioni di Simone fino alla sua r159 (domenica 27 dicembre 2026).
- Colori e misure stanno in `app/tema.css`, le forme in `app/pezzi.css`, la giornata in `app/giornata.css` e `app/giornata.js`.
- Nome, deposito e scelte MED: `app/persona.js`.

Checklist, workout, dieta, Red Lines e clienti non stanno nel codice. Stanno nei dati dell'app, cifrati, e gli aggiornamenti non li toccano.

## Prima di mandare online

1. Guardarla coi dati finti: `python app/apri-finta.py`, poi http://127.0.0.1:8791/.
2. Cambiare il numero della cache in `app/sw.js`, se no i telefoni restano con la versione vecchia.
3. `python prova.py foto` e `python prova-carica.py`. Servono Python 3.12, Node e Playwright con Chromium.

Se nell'app entra un testo di partenza nuovo, `prova.py` si ferma: si guarda che non sia roba personale, poi `python prova.py foto accetta`.

## I lavori

- **Clienti**: `python clienti.py` legge i nomi delle cartelle di «Gestione clienti» nel Drive e scrive `clienti.json`. Gabriele lo carica da Impostazioni > «Carica un file». Chi c'è già non si doppia. Si ripete quando arriva un cliente nuovo. Chi non è più cliente si toglie a mano nell'app.
- **Checklist, workout, dieta, Red Lines**: segui `Riempire l'app con Gabriele.md`.
- **Aspetto o funzioni**: cambia i file in `app/`, guardala coi dati finti e mostrala a Gabriele.
- **Accenderla la prima volta, chiavi, calendario, widget**: `Guida per Gabriele.md`.

## Se il giro su GitHub diventa rosso

Online resta l'app di prima. Si legge quale prova non passa e si corregge. Una prova non si toglie per farla passare.

## Regole

- Il deposito è pubblico. Mai dentro: chiavi, clienti, dieta, workout, routine. `clienti.json` e `piano….json` sono già esclusi.
- Le chiavi le scrive Gabriele nell'app. Tu non le chiedi e non le leggi.
- Il deposito di Simone si legge soltanto.
- Si manda online solo col sì di Gabriele.
