# G Work di Gabriele: come si accende

- Cosa è: i passi per mettere online la G Work di Gabriele e riempirla. È separata da quella di Simone e dalla «Routine» che Gabriele usa già.
- Ultimo aggiornamento: venerdì 25 dicembre 2026, Claude (Claude Code) sul PC di Simone, chiesto da Simone.

## Cosa è in comune e cosa no

| Cosa | Com'è |
|---|---|
| Aspetto e funzioni | uguali a quelle di Simone |
| Esercizi, con descrizioni e video | presi da Simone col tasto «Prendi»; quelli aggiunti da Gabriele restano suoi |
| Clienti | dalle cartelle di «Gestione clienti» (`clienti.py`), senza chiavi, oppure da Simone col tasto «Prendi»; quelli aggiunti da Gabriele restano suoi |
| Task, resoconti, storie, spunte, piani dei clienti | solo di Gabriele |
| Checklist, workout, dieta | solo di Gabriele: la checklist parte con dieci punti senza righe, workout e dieta partono vuoti |
| Red Lines e scelte MED | le Red Lines partono vuote e si scrivono con la matita; le scelte MED partono generiche e si cambiano in `mio/persona.js` |

«Prendi» va in un verso solo, da Simone a Gabriele, e solo quando si preme. Un esercizio che Gabriele ha cambiato non viene toccato.

## 1. Mettere online (IA, dopo il sì di Simone o Gabriele)

1. Creare il deposito pubblico `hsagency587/gwork-gabriele`. Con un altro nome o un altro account: cambiare `mio/persona.js`, e l'indirizzo anche in `Dati.java` e `Apri.java` del widget.
2. Settings > Pages > Source: **GitHub Actions**.
3. Creare il ramo `task`, staccato da `main`, con il solo file `tasks.json` che contiene `{"tasks": []}`. Senza, l'app non salva.
4. Mandare questa cartella sul ramo `main` (`.gitignore` lascia fuori app, foto, widget e file personali).

L'app sarà su `https://hsagency587.github.io/gwork-gabriele/`. Da lì in poi GitHub guarda ogni tre ore se Simone ha cambiato la sua, la rimonta, la prova e la pubblica. La data di ogni giro si vede in Actions > «Aggiorna e pubblica».

## 2. Le chiavi (Gabriele)

Si scrivono nell'app, nelle Impostazioni, su ogni apparecchio. Si tengono in Bitwarden.

- **GitHub**: un token «fine-grained» solo per `gwork-gabriele`, permesso *Contents: Read and write*. Obbligatoria.
- **Crittografia**: una parola lunga scelta da lui, diversa da quella di Simone. Obbligatoria: senza, l'app non salva. Se si perde, i dati non si aprono più.
- **Groq** e **Anthropic**: per la voce. Senza Groq scrive il browser; senza Anthropic capiscono le regole semplici.

## 3. Clienti ed esercizi

I clienti: `python clienti.py`, poi Impostazioni > «Carica un file» con `clienti.json`. Gli esercizi di partenza ci sono già. Quelli che Simone ha aggiunto dopo si prendono insieme a lui:

Impostazioni > «In comune con Simone»: Simone scrive la **sua** chiave Crittografia e si preme «Prendi».

- La chiave serve in quel momento e non viene salvata.
- Il file di Simone è uno solo: si apre sul telefono di Gabriele, si tengono clienti ed esercizi, il resto si butta. Per questo la chiave la scrive Simone e non la passa.
- Si ripete quando Simone ha clienti o esercizi nuovi.

## 4. Il calendario Google (Gabriele, facoltativo)

Sul deposito, Settings > Secrets and variables > Actions:

- `GCAL_ICAL_URL`: l'indirizzo segreto iCal del suo calendario;
- `DATA_KEY`: la stessa parola della Crittografia. **Va messa prima dell'altra**: senza, gli appuntamenti finiscono leggibili nel deposito pubblico.

Poi, nella scheda Variables della stessa pagina, `CALENDARIO` = `si`: senza, il calendario resta spento.

GitHub aggiorna da solo ogni tanto. Per averlo ogni 2 minuti serve la sveglia esterna, come per Simone: una chiamata POST a `https://api.github.com/repos/hsagency587/gwork-gabriele/dispatches` con `{"event_type":"refresh-calendar"}` e un token suo.

## 5. Checklist, workout e dieta (Gabriele con l'IA)

Gabriele manda tutto all'IA, che prepara un file; lui lo carica da Impostazioni > «Carica un file». I passi sono in `Riempire l'app con Gabriele.md`. Dopo, i ritocchi si fanno anche a mano:

- Checklist: «Editor» in alto sul PC.
- Workout: Workout > «editor». Gli esercizi si scelgono dalla libreria. Alla fine «Salva».
- Dieta: Workout > Diet > «edit».

## 6. Telefono e widget

- App: aprire l'indirizzo con Chrome > menu > Installa app.
- Widget: installare `G Work Widget Gabriele 1.apk`, poi scrivere nel widget le chiavi Crittografia e GitHub.

## Per l'IA

Come è fatta, come si aggiorna e cosa fare se si ferma: `CLAUDE.md`.
