# G Work di Gabriele: istruzioni per il suo Claude

- Cosa è: la G Work di Simone senza le sue cose personali. Gabriele la fa sua insieme a te. Parla in italiano semplice.
- Ultimo aggiornamento: domenica 27 dicembre 2026, Claude (Claude Code) sul PC di Simone, chiesto da Simone: tolto l'aggiornamento automatico.

## Come è fatta

| Parte | Cosa è | Si cambia? |
|---|---|---|
| `mio/` | le modifiche di Gabriele: `persona.js` (nome, deposito, scelte MED), `mio.css` (aspetto), `mio.js` (funzioni), icone con lo stesso nome | sì, qui |
| `app/` | l'app montata: base di Simone (la versione in `base.txt`) + `aggiunte` + `mio` | mai a mano: si rifà da capo |
| `aggiunte/`, `costruisci.py` | la pulizia e i tasti «Prendi» e «Carica un file» | solo se un aggiornamento si ferma |

Checklist, workout, dieta, Red Lines e clienti non stanno nel codice. Stanno nei dati dell'app, cifrati, e gli aggiornamenti non li toccano.

## Prima di ogni lavoro

`python aggiorna.py`: parte dalla versione di Simone scritta in `base.txt`, ci rimette `mio`, prova tutto e lascia una riga in `aggiornamenti.log`. Servono Python 3.12, Node, git e Playwright con Chromium.

La base è ferma: le novità e le correzioni di Simone non arrivano più da sole. Lo ha deciso Simone, perché le due app ora sono diverse. Per prenderne una si scrive in `base.txt` il numero della sua versione, solo se Gabriele o Simone lo chiede.

## I lavori

- **Clienti**: `python clienti.py` legge i nomi delle cartelle di «Gestione clienti» nel Drive e scrive `clienti.json`. Gabriele lo carica da Impostazioni > «Carica un file». Chi c'è già non si doppia. Si ripete quando arriva un cliente nuovo. Chi non è più cliente si toglie a mano nell'app.
- **Checklist, workout, dieta, Red Lines**: segui `Riempire l'app con Gabriele.md`.
- **Aspetto o funzioni**: scrivi in `mio/mio.css` e `mio/mio.js`, poi `python aggiorna.py`, guarda le foto in `foto/` e mostrale a Gabriele.
- **Accenderla la prima volta, chiavi, calendario, widget**: `Guida per Gabriele.md`.

## Se dice FERMO

L'app di prima resta al suo posto. La riga dice il motivo:
- «non si monta»: Simone ha cambiato una riga che `costruisci.py` cercava. Guarda la riga nuova e correggi `costruisci.py`. Se l'errore è in `mio.js`, correggi quello.
- «testi di partenza»: nell'app è entrato un testo nuovo. Se è roba personale di Simone, va tolto in `costruisci.py`. Se è un testo normale: `python costruisci.py`, `python prova.py foto accetta`, poi di nuovo `python aggiorna.py`.
- un'altra prova: leggi quale e correggi. Una prova non si toglie per farla passare.

## Regole

- Il deposito è pubblico. Mai dentro: chiavi, clienti, dieta, workout, routine. `clienti.json` e `piano….json` sono già esclusi.
- Le chiavi le scrive Gabriele nell'app. Tu non le chiedi e non le leggi.
- Il deposito di Simone si legge soltanto.
- Si manda online solo col sì di Gabriele.
