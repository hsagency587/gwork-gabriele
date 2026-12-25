"""Monta l'app: la G Work di Simone senza le sue cose personali, piu' `aggiunte`, piu' `mio` (le modifiche di Gabriele).
Di solito non si lancia da solo: lo fa aggiorna.py, che poi prova tutto. Uso: python costruisci.py [versione]"""
import json,re,subprocess,sys,pathlib,shutil,io,tarfile,os,hashlib
Q=pathlib.Path(__file__).resolve().parent; R=pathlib.Path(os.environ.get("GW_FONTE") or Q.parent/"Repository"); D=pathlib.Path(os.environ.get("GW_APP") or Q/"app"); V=sys.argv[1] if len(sys.argv)>1 else "origin/main"; N="gwork-gabriele-IMPRONTA"
git=lambda *a:subprocess.run(["git","-C",str(R),*a],capture_output=True,check=True).stdout
D.mkdir(exist_ok=True)
for x in D.iterdir():                       # si rifa' da zero, tenendo il deposito git se c'e'
    if x.name==".git":continue
    shutil.rmtree(x) if x.is_dir() else x.unlink()
tarfile.open(fileobj=io.BytesIO(git("archive",V))).extractall(D,filter="data")
for p in list(D.rglob("*.js"))+list(D.rglob("*.html"))+list(D.rglob("*.css")):      # il nome di Simone nei commenti
    t=p.read_text(encoding="utf-8"); u=t.replace("l'app della giornata di Simone.","l'app della giornata di @@.").replace("mostra a Simone, che","mostra a @@, che")
    u=re.sub(r"\s*\([^()\n]*\bSimone\b[^()\n]*\)","",u); u=re.sub(r"\bsimone\b","l\u2019autore",u,flags=re.I).replace("@@","Simone")
    if u!=t:p.write_text(u,encoding="utf-8",newline="\n")
L=lambda n:(D/n).read_text(encoding="utf-8")
def W(n,s):(D/n).write_text(s,encoding="utf-8",newline="\n")
def cambia(s,a,b,n=1):
    assert s.count(a)==n,(s.count(a),a[:90]); return s.replace(a,b)
def taglia(s,da,a):
    """toglie da «da» compreso fino ad «a» escluso"""
    assert s.count(da)==1 and s.index(a,s.index(da))>0,da[:80]; i=s.index(da); return s[:i]+s[s.index(a,i):]
# --- la settimana di partenza: gli stessi punti ogni giorno, senza le righe di Simone
P=[("mattina",405,450,"Routine mattutina","c1",None),("golden",450,690,"Golden Hour","c5",0),("wo1",750,780,"Primo workout","c4",None),("pranzo",780,840,"Pranzo","c3",None),("s2",840,1020,"G-Work Session 2","c5",1),("s3",1020,1140,"G-Work Session 3","c5",2),("wo2",1140,1200,"Secondo workout","c4",None),("cena",1200,1230,"Cena","c3",None),("s4",1230,1290,"Easiest G-Work Session","c5",3),("sera",1290,1350,"Evening Routine","c1",None)]
CATS=[("c1","Routine",1),("c5","Lavoro",5),("c4","Workout",4),("c3","Cibo",3)]
week={"cats":[{"id":i,"name":n,"color":c} for i,n,c in CATS],"sess":[{"id":"%s~%d"%(t,g),"da":a,"a":b,"t":n,"cat":c,"g":s,"nota":"","linea":False,"tid":t,"day":g,"group":"g-"+t} for g in range(7) for t,a,b,n,c,s in P],"settings":{"startHour":6,"endHour":23}}
W("giornata-routine.js","/* la settimana di partenza: si cambia dall'editor */\nwindow.GW_ROUTINE = "+json.dumps({"week":week,"gioWC":[]},ensure_ascii=False)+";\n")
giorno=[dict({"id":t,"da":a,"a":b,"t":"%d:%02d | %s"%(a//60,a%60,n),"col":int(c[1])},**({"gws":s} if s is not None else {})) for t,a,b,n,c,s in P]
# --- app.js
s=L("app.js")
i=s.index("const SETTIMANA = ["); j=s.index("\n];",i)+3
s=s[:i]+"const SETTIMANA = Array.from({ length: 7 }, () => "+json.dumps(giorno,ensure_ascii=False)+");"+s[j:]
i=s.index("const CATS_BASE = ["); j=s.index("\n];",i)+3
s=s[:i]+"const CATS_BASE = "+json.dumps(week["cats"],ensure_ascii=False)+";"+s[j:]
s=cambia(s,"'https://api.github.com/repos/hsagency587/simorountine/","'https://api.github.com/repos/' + GW_IO.repo + '/",2)
s=cambia(s,"'https://raw.githubusercontent.com/hsagency587/simorountine/","'https://raw.githubusercontent.com/' + GW_IO.repo + '/")
W("app.js",s)
# --- giornata.js: via la seconda versione del giovedi', la settimana dei workout e la dieta di Simone
s=L("giornata.js")
s=cambia(s,"p.ver = { 4: { nome: 'Wing Chun' } };","p.ver = {};")
s,n=re.subn(r"(?m)^const MED = \[\[\[.*\]\]\]\];$","const MED = GW_IO.med;",s); assert n==1,"MED"
s=taglia(s,"/* ---- la settimana dei workout scritta da l\u2019autore","/* ------------------------------------------------------------ si parte --- */")
s=cambia(s,"if (window.PROVA) { mettiProgramma(); correggiRoll(); mettiDieta(); }\n","")
s=taglia(s,"/* una volta sola: i cambi fatti alla settimana quando l'editor non toccava ancora la seconda versione",s[s.index("\n}\n",s.index("function allineaSeconda("))+3:][:60])
s=cambia(s,"    chiaviImp(c);\n","    chiaviImp(c); comuneImp(c); caricaImp(c);\n")
W("giornata.js",s)
s=L("collega.js")
for r in("allineaSeconda(window.GW_ROUTINE)) { salvaPV(); tutto(); }","mettiProgramma()) tutto();","correggiRoll()) tutto();","mettiDieta()) tutto();"): s=cambia(s,"        if ("+r+"\n","")
W("collega.js",s)
# --- voce
s=L("voce.js"); s=cambia(s,"l'app della giornata di Simone.","l'app della giornata di Gabriele."); s=cambia(s,"L'app le mostra a Simone, che conferma.","L'app le mostra a Gabriele, che conferma.")
s=cambia(s,"(per esempio il giovedì con Wing Chun)","(ognuna ha il suo nome)"); s=cambia(s,", ['outreach', 'Loom', 'follow up', 'task']",", ['follow up', 'task']"); W("voce.js",s)
# --- workout: i video di qui nel deposito di qui; se li' non c'e', si legge quello in comune
s=L("workout/app.js"); s=cambia(s,"const REPO        = 'hsagency587/simorountine';","const REPO        = GW_IO.repo;")
s=cambia(s,"    const r = await fetch(RAW_VIDEO + nome, { cache: 'no-store' });\n    if (!r.ok) return null;\n    const u =","    let r = await fetch(RAW_VIDEO + nome, { cache: 'no-store' });\n    if (!r.ok) r = await fetch('https://raw.githubusercontent.com/' + GW_IO.comune + '/video/video/' + nome);   /* la libreria in comune */\n    if (!r.ok) return null;\n    const u =")
W("workout/app.js",s)
s=L("workout/index.html"); W("workout/index.html",cambia(s,'<script src="dati.js"></script>','<script src="../persona.js"></script>\n<script src="dati.js"></script>'))
s=L("index.html"); s=cambia(s,'<script src="workout/dati.js"></script>','<script src="persona.js"></script>\n<script src="workout/dati.js"></script>'); s=cambia(s,'<script src="collega.js"></script>','<script src="comune.js"></script>\n<script src="carica.js"></script>\n<script src="collega.js"></script>'); s=cambia(s,"hsagency587.github.io","github.io"); s,n=re.subn(r'(<ul class="red-list">).*?(</ul>)',r"\1\2",s,flags=re.S); assert n==1,"Red Lines"
s=cambia(s,'<link rel="stylesheet" href="giornata.css">','<link rel="stylesheet" href="giornata.css">\n<link rel="stylesheet" href="mio.css">'); s=cambia(s,'<script src="voce.js"></script>','<script src="voce.js"></script>\n<script src="mio.js"></script>'); W("index.html",s)
for f in("comune.js","carica.js"): shutil.copy(Q/"aggiunte"/f,D/f)
for f in("persona.js","mio.css","mio.js"): shutil.copy(Q/"mio"/f,D/f)
for f in("icon-192.png","icon-512.png","icon-1024.png"):          # le icone di Gabriele, se le mette
    if (Q/"mio"/f).exists(): shutil.copy(Q/"mio"/f,D/f)
# --- cache: Gabriele ha gia' la sua «Routine» sullo stesso indirizzo (github.io): le cache degli altri non si toccano
s=L("sw.js"); s=re.sub(r"const CACHE = '[^']+';","importScripts('persona.js');\nconst CACHE = '%s';"%N,s,count=1)
s=cambia(s,"'https://raw.githubusercontent.com/hsagency587/simorountine/dati/calendar.json'","'https://raw.githubusercontent.com/' + GW_IO.repo + '/dati/calendar.json'")
s=cambia(s,"(k === CACHE ? null : caches.delete(k))","(k !== CACHE && k.startsWith('gwork-gabriele-') ? caches.delete(k) : null)")
s=cambia(s,"  'app.js',\n  'routine-editor.js',","  'persona.js',\n  'comune.js',\n  'carica.js',\n  'mio.css',\n  'mio.js',\n  'app.js',\n  'routine-editor.js',"); W("sw.js",s)
# --- la memoria del telefono: nomi suoi, per lo stesso motivo
for p in list(D.rglob("*.js"))+list(D.rglob("*.html")):
    t=p.read_text(encoding="utf-8"); u=re.sub(r"(['\"])gwork-(?!gabriele)",r"\1gwgab-",t)
    if u!=t:p.write_text(u,encoding="utf-8",newline="\n")
shutil.rmtree(D/".github")      # la pubblicazione la fa il deposito di Gabriele, non l'app
#".github/workflows/pages.yml",cambia(s,"node --check app.js &&","node --check persona.js && node --check comune.js && node --check carica.js && node --check giornata.js && node --check collega.js && node --check voce.js && node --check app.js &&"))
W("README.md","# G Work\n")
# --- controllo: niente di Simone nei dati, e la sintassi
no=[]
for p in D.rglob("*"):
    if ".git" in p.relative_to(D).parts[:1] or p.suffix not in(".js",".html",".json",".yml",".webmanifest"):continue
    t=p.read_text(encoding="utf-8")
    for w in("Real World","Fireblood","Outreach / Loom","micro-audit","Turkish get up', '2x3","goat/sheep","'gwork-","immondizia~"):
        if w in t.replace("'gwork-gabriele-",""):no.append((p.name,w))
    if "hsagency587/simorountine" in t and p.name!="persona.js":no.append((p.name,"deposito di Simone"))
    if re.search(r"\bsimone\b",t,re.I) and p.name not in("persona.js","comune.js"):no.append((p.name,"il nome di Simone"))
    if p.suffix==".js":subprocess.run(["node","--check",str(p)],check=True)
# --- il numero della cache viene dal contenuto: cambia da solo quando cambia un file
h=hashlib.sha256()
for p in sorted(D.rglob("*")):
    if p.is_file() and ".git" not in p.relative_to(D).parts: h.update(p.relative_to(D).as_posix().encode()+p.read_bytes())
W("sw.js",cambia(L("sw.js"),"IMPRONTA",h.hexdigest()[:10]))
W("versione.json",json.dumps({"fonte":git("log","-1","--format=%H",V).decode().strip(),"cosa":git("log","-1","--format=%s",V).decode().strip(),"impronta":h.hexdigest()[:10]},ensure_ascii=False)+"\n")
print("fatto da",git("log","-1","--format=%h %s",V).decode().strip()); print("rimasto:",no or "niente"); sys.exit(bool(no))
