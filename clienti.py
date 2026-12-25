"""Scrive clienti.json, da caricare nell'app con «Carica un file»: i clienti dell'agenzia, dai nomi delle cartelle di «Gestione clienti».
Uso: python clienti.py ["<percorso di Gestione clienti>"]. clienti.json non va su GitHub."""
import sys,json,pathlib
Q=pathlib.Path(__file__).resolve().parent
C=[pathlib.Path(sys.argv[1])] if len(sys.argv)>1 else [pathlib.Path(f"{l}:/{d}/HS Agency/Gestione clienti") for l in "HGIJKDEF" for d in("Il mio Drive","My Drive")]
c=next((x for x in C if x.is_dir()),None)
if not c: sys.exit("Non trovo la cartella «Gestione clienti»: scrivi il percorso.")
n=sorted(x.name for x in c.iterdir() if x.is_dir() and x.name[0] not in "_.")
(Q/"clienti.json").write_text(json.dumps({"gwork":1,"clienti":[{"nome":x} for x in n]},ensure_ascii=False,indent=1)+"\n",encoding="utf-8"); print(len(n),"clienti da",c)
