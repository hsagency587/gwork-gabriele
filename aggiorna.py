"""Monta l'app dalla versione di Simone scritta in `base.txt` e ci rimette sopra le modifiche di Gabriele (`mio`).
Da domenica 27 dicembre 2026 la base e' ferma: le novita' di Simone non arrivano piu' da sole. Per prenderne una si cambia `base.txt`.
L'app nuova si monta a parte e si prova: se qualcosa non va resta quella di prima. Ogni giro lascia una riga in aggiornamenti.log.
  python aggiorna.py          solo se e' cambiato qualcosa
  python aggiorna.py rifai    comunque
Di Simone si legge soltanto."""
import subprocess,sys,os,pathlib,json,hashlib,shutil,datetime
Q=pathlib.Path(__file__).resolve().parent; NUOVA=Q/"app.nuova"; ORA=Q/"app"; URL="https://github.com/hsagency587/simorountine.git"
F=Q.parent/"Repository"; F=F if (F/".git").exists() else Q/".fonte"
def dice(t):
    r=datetime.datetime.now().astimezone().strftime("%Y-%m-%d %H:%M %z ")+t; print(r)
    with open(Q/"aggiornamenti.log","a",encoding="utf-8") as f: f.write(r+"\n")
def fermo(t):
    shutil.rmtree(NUOVA,ignore_errors=True); dice("FERMO, resta l'app di prima: "+t); sys.exit(1)
V=(Q/"base.txt").read_text(encoding="utf-8").split()[0]      # la versione di Simone da cui si parte, ferma
def fai(*a,**k): return subprocess.run(a,capture_output=True,text=True,encoding="utf-8",errors="replace",**k)
if not (F/".git").exists():
    r=fai("git","clone","-q","--no-checkout","--depth=1","--single-branch","--branch=main",URL,str(F))
    if r.returncode: fermo("non riesco a scaricare: "+r.stderr[-300:])
r=fai("git","-C",str(F),"cat-file","-e",V+"^{commit}")
if r.returncode: r=fai("git","-C",str(F),"fetch","-q","--no-auto-gc",*(["--depth=1"] if F.name==".fonte" else []),"origin",V)
if r.returncode: fermo("non riesco a leggere l'app di Simone: "+r.stderr[-300:])
h=hashlib.sha256()                                      # cosa e' cambiato qui: le mie parti e quelle comuni
for p in sorted([Q/"costruisci.py",*(Q/"aggiunte").iterdir(),*(Q/"mio").iterdir()]): h.update(p.name.encode()+p.read_bytes())
QUI=h.hexdigest()[:10]
try: v=json.loads((ORA/"versione.json").read_text(encoding="utf-8"))
except (OSError,ValueError): v={}
if v.get("fonte")==V and v.get("qui")==QUI and "rifai" not in sys.argv: dice("gia' all'ultima versione: "+v["cosa"]); sys.exit()
amb={**os.environ,"GW_FONTE":str(F),"GW_APP":str(NUOVA),"PYTHONUTF8":"1"}
r=fai(sys.executable,str(Q/"costruisci.py"),V,env=amb)
if r.returncode: fermo("non si monta. "+(r.stdout+r.stderr).strip()[-500:])
P=[subprocess.Popen([sys.executable,str(Q/a),*b],env=amb,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding="utf-8",errors="replace") for a,b in(("prova.py",[str(Q/"foto")]),("prova-carica.py",[]))]
E=[(p.communicate()[0],p.returncode) for p in P]; tot=[t.strip().splitlines()[-1] if t.strip() else "?" for t,_ in E]
if any(c for _,c in E):
    fermo("prove non passate ("+", ".join(tot)+"). "+" / ".join(x for t,c in E if c for x in t.splitlines() if x.startswith("NO") or "Error" in x)[:900])
d=json.loads((NUOVA/"versione.json").read_text(encoding="utf-8")); d["qui"]=QUI; (NUOVA/"versione.json").write_text(json.dumps(d,ensure_ascii=False)+"\n",encoding="utf-8")
VEC=Q/"app.vecchia"; shutil.rmtree(VEC,ignore_errors=True)
if ORA.exists(): ORA.rename(VEC)
NUOVA.rename(ORA); shutil.rmtree(VEC,ignore_errors=True); dice("aggiornata a "+V[:7]+" «"+d["cosa"]+"», prove "+", ".join(tot))
