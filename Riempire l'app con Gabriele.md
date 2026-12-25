# Riempire la G Work insieme a Gabriele

- Cosa è: i passi per l'IA quando Gabriele manda la sua roba. Gabriele racconta, l'IA prepara un file, Gabriele lo carica nell'app.
- Ultimo aggiornamento: venerdì 25 dicembre 2026, Claude (Claude Code) sul PC di Simone, chiesto da Simone.

## I passi

1. Gabriele manda quello che ha, come vuole: scritto, foto, vocale. Va bene anche una parte sola: quello che nel file non c'è, nell'app resta com'è.
2. L'IA chiede solo quello che manca, tutto insieme. Niente inventato: un peso, un orario o una porzione che non ha detto si chiede.
   - **Checklist**: a che ora comincia e finisce ogni punto, cosa c'è da spuntare dentro, quali giorni sono diversi.
   - **Workout**: gli esercizi con serie e ripetizioni, il recupero, in quali giorni (al massimo due al giorno).
   - **Dieta**: cosa mangia a ogni pasto, a che ora, i giorni diversi, integratori, regole.
3. L'IA scrive il file `piano.json` come in `esempio.json`. Il file è roba personale: non va su GitHub, nel Drive, nello STORAGE o nella memoria.
4. L'IA lo controlla: `python prova-carica.py <file> <cartella delle foto>`. Se c'è un errore dice quale. Se va bene stampa la settimana e fa le foto dell'app riempita.
5. L'IA rilegge la settimana stampata contro quello che ha detto Gabriele, poi gli manda le foto. Si corregge finché va bene.
6. Gabriele apre l'app, Impostazioni > «Carica un file», e sceglie il file. C'è «Annulla» subito dopo.
7. Quando è caricato, il file si butta: i dati stanno nell'app, cifrati.

Prima di «Carica un file» servono le sue chiavi GitHub e Crittografia. Conviene premere prima «Prendi» (clienti ed esercizi di Simone).

## Il file

In cima c'è sempre `"gwork": 1`. Le parti sono `checklist`, `workout`, `dieta`, `redlines`, `clienti`: si mettono solo quelle da cambiare. I giorni si scrivono per intero (`lunedi`, `martedi`…); `tutti` vale per i giorni non scritti.

**checklist**: per ogni giorno l'elenco dei punti. I giorni scritti si sostituiscono, gli altri restano.
- `nome`, `da`, `a`: gli orari come `"7:30"`. Senza `a` è una riga senza durata, come lo snack.
- `tipo`: `lavoro` (prende le task), `workout`, `cibo`, `routine`, `altro`.
- `righe`: le cose da spuntare dentro il punto.
- `pasto`: serve solo se il punto si chiama in modo diverso dal pasto della dieta.
- `id`: serve solo se si rinomina un punto e si vuole che resti lo stesso. Quelli di partenza: `mattina`, `golden`, `wo1`, `pranzo`, `s2`, `s3`, `wo2`, `cena`, `s4`, `sera`. In `golden` compare ogni 14 giorni «Report per i clienti».
- Il nome conta: un punto di lavoro con «routine», «sveglia», «workout» o un pasto nel nome non prende le task. Il controllo lo dice.
- Perché al posto del punto si legga il nome del workout, il punto si chiama «Primo workout», «Secondo workout» o «Workout».

**workout**
- `schede`: per ogni workout `righe` (`nome`, `quanto`, `gruppo`, `nota`) e `recupero`. Una scheda con lo stesso nome si sostituisce, le altre restano.
- `tipi`: per un gruppo a tempo. Tabata `{"t":"tabata","l":20,"r":10,"g":8}`: lavoro, recupero, giri. EMOM `{"t":"emom","m":10,"a":[1]}`: minuti in tutto e minuti per esercizio.
- `giorni`: quali workout in quale giorno. Un giorno senza workout si scrive `[]`.
- `esercizi`: solo per esercizi nuovi con una descrizione (`nome`, `descrizione`). I nomi si scrivono come in libreria (`app\workout\esercizi.json`), così compaiono descrizione e video. Gli esercizi che Simone ha aggiunto dopo non sono in quel file: il controllo li segna come sconosciuti anche se poi arrivano con «Prendi».

**dieta**
- `pasti`: `nome`, `ora`, `cosa`. Sostituisce tutti i pasti. Pranzo, Cena, Snack e Snack 2 ci sono sempre, gli altri si aggiungono. L'ora di questi quattro viene dalla checklist.
- `giorni`: solo i pasti diversi in quel giorno.
- `supplementi` e `info`: righe da due testi, come `["Creatina", "5 g"]`.

**redlines**: l'elenco nuovo delle Red Lines.

**clienti**: `nome` e, se serve, `tag`. Si aggiunge chi manca, gli altri restano. Lo scrive `clienti.py`.
