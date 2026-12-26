"""«Carica un file» con un GitHub finto: niente esce dal PC.
  python prova-carica.py                     prova il tasto con esempio.json e con file sbagliati
  python prova-carica.py <file> <cartella>   controlla il file di Gabriele e fa le foto dell'app riempita"""
import os,sys,json,re,base64,hashlib,threading,http.server,functools,pathlib
from playwright.sync_api import sync_playwright
Q=pathlib.Path(__file__).resolve().parent;VERO=len(sys.argv)>1;FILE=pathlib.Path(sys.argv[1]) if VERO else Q/"esempio.json";F=pathlib.Path(sys.argv[2]) if len(sys.argv)>2 else Q/"foto";F.mkdir(exist_ok=True,parents=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128      # con la coda corta, sotto carico qualche file veniva rifiutato
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=os.environ.get("GW_APP") or str(Q/"app")));threading.Thread(target=srv.serve_forever,daemon=True).start();U="http://127.0.0.1:%d/"%srv.server_port
P={"tasks.json":'{"tasks": []}\n'};n=0;no=[];sha=lambda t:hashlib.sha1(t.encode()).hexdigest()
def ok(c,t):
    global n;n+=1;print("si" if c else "NO",t)
    if not c:no.append(t)
def rete(r):
    q=r.request
    if q.url.startswith(U):return r.continue_()
    m=re.match(r"https://api\.github\.com/repos/[\w.-]+/[\w.-]+/contents/([\w-]+\.json)",q.url)
    if not m:return r.fulfill(status=404,body="{}")
    f=m[1]
    if q.method=="PUT":
        b=json.loads(q.post_data)
        if f in P and b.get("sha")!=sha(P[f]):return r.fulfill(status=409,body="{}")
        P[f]=base64.b64decode(b["content"]).decode();return r.fulfill(status=200,body=json.dumps({"content":{"sha":sha(P[f])}}))
    return r.fulfill(status=404,body="{}") if f not in P else r.fulfill(status=200,body=json.dumps({"sha":sha(P[f]),"content":base64.b64encode(P[f].encode()).decode()}))
GIORNI=["domenica","lunedi","martedi","mercoledi","giovedi","venerdi","sabato"]
# la task «Report per i clienti» la crea l'app da sola, un venerdi' si' e uno no: nei conti delle task di Gabriele non entra
with sync_playwright() as p:
    b=p.chromium.launch();err=[]
    def apri(w=412,h=880,chiavi=True):
        x=b.new_context(viewport={"width":w,"height":h},locale="it-IT",timezone_id="Europe/Rome",service_workers="block");x.route("**/*",rete)
        if chiavi:x.add_init_script("localStorage.setItem('gwgab-token-v1','tok');localStorage.setItem('gwgab-chiave-v1','prova')")
        g=x.new_page();g.on("pageerror",lambda e:err.append(str(e)[:200]));g.goto(U);g.wait_for_timeout(3500);return g
    def carica(g,dati):
        g.evaluate("()=>vai('impostazioni')");i=g.locator("[aria-label='File con checklist, workout e dieta']")
        i.set_input_files({"name":"piano.json","mimeType":"application/json","buffer":dati});g.wait_for_timeout(700);return g.locator("#caricaDetto").inner_text()
    def giornata(g):
        k=g.evaluate("()=>[0,1,2,3,4,5,6].map(i=>dayKey(shift(today(),i)))")
        return {GIORNI[g.evaluate("k=>wdDi(k)",x)]:(x,g.evaluate("k=>routineFor(k).map(t=>({id:t.id,ora:oraDa(t.da),nome:nomeTappa(t),visto:visto(k,t),gws:t.gws??null,slot:t.slot??null,note:t.nota||''}))",x)) for x in k}
    if not VERO:
        g=apri(chiavi=False);ok("Prima metti le tue chiavi" in carica(g,FILE.read_bytes()),"senza chiavi non carica")
    g=apri();J=g.evaluate;FOTO="()=>JSON.stringify([tstore.routine,tstore.wk,tstore.dieta,tstore.schede,PV])"
    if not VERO:
        J("()=>{tstore.tasks.push(validTask({id:'g1',nome:'Task mia',rank:'B',giorno:oggiK(),gws:[0]}));spuntaPunto(oggiK(),puntoDi(oggiK(),'golden'),true);touch();tutto()}")
        e=json.loads(FILE.read_text(encoding="utf-8"));prima=J(FOTO)
        def rotto(f):
            d=json.loads(json.dumps(e));f(d);return json.dumps(d).encode()
        for t,d in(("non si legge",b"{ciao"),("Non è un file di G Work",b'{"a":1}'),
          ("ora non valida",rotto(lambda d:d["checklist"]["tutti"][0].update(da="25:99"))),("giorno sconosciuto",rotto(lambda d:d["checklist"].update(lun=[]))),("tipo sconosciuto",rotto(lambda d:d["checklist"]["tutti"][0].update(tipo="sport"))),
          ("non ha una scheda",rotto(lambda d:d["workout"]["giorni"].update(lunedi=["Petto"]))),("più di 120 caratteri",rotto(lambda d:d["dieta"]["pasti"][0].update(cosa="x"*121))),("finisce prima",rotto(lambda d:d["checklist"]["tutti"][0].update(a="5:00"))),
          ("non prende le task",rotto(lambda d:d["checklist"]["tutti"][2].update(nome="Routine di lavoro"))),("non è in pasti",rotto(lambda d:d["dieta"]["giorni"].update(sabato=[{"nome":"Brunch","cosa":"x"}])))):
            r=carica(g,d);ok("Non caricato" in r and t in r and J(FOTO)==prima,"rifiutato senza cambiare niente: "+t)
    r=carica(g,FILE.read_bytes());print(r)
    if VERO and r.startswith("Non caricato"):sys.exit(1)
    g.screenshot(path=F/"c-caricato.png",full_page=True);S=giornata(g)
    if VERO:
        for k in GIORNI[1:]+GIORNI[:1]:print("\n"+k);[print("  %5s  %s%s%s"%(t["ora"],t["nome"],"" if t["visto"]==t["nome"] else " -> "+t["visto"],"".join("\n           - "+x for x in t["note"].split("\n") if x))) for t in S[k][1]]
    else:
        L={x["id"]:x for x in S["lunedi"][1]};D=S["domenica"][1]
        ok(len(S["lunedi"][1])==9 and len(D)==3,"checklist: nove punti, tre la domenica");ok(L["mattina"]["note"]=="Letto\nAcqua" and L["golden"]["gws"]==0 and L["s2"]["gws"]==1 and L["wo1"]["slot"]==0,"i punti di prima tengono il loro posto")
        ok(L["wo1"]["visto"]=="Gambe" and L["colazione"]["visto"]=="Yogurt e avena" and L["pranzo"]["visto"]=="Riso e pollo","workout e pasti nella giornata: %s"%[x["visto"] for x in L.values()]);ok(D[2]["visto"]=="Lasagne" and D[1]["gws"] is None,"domenica: dieta diversa, e la passeggiata non prende task")
        ok(J("tstore.tasks.filter(t=>!/^report-/.test(t.id)).length")==1 and J("!!dayChecks(oggiK()).golden"),"task e spunte restano");ok(J("tstore.wk.libreria.length")==76 and J("wkDaPubblicare()") is False,"libreria intera, niente in sospeso");ok(J("Object.values(tstore.wk.schede.Gambe.tipi)[0].g")==8,"tabata")
        dopo=J(FOTO);g.locator("#undo .undob").click();g.wait_for_timeout(500);ok(J("Object.keys(tstore.wk.schede).length")==0 and J("routineFor(oggiK()).length")==10 and J("tstore.tasks.filter(t=>!/^report-/.test(t.id)).length")==1,"Annulla rimette com'era")
        carica(g,FILE.read_bytes());c=J("()=>JSON.stringify(tstore.wk)+JSON.stringify(tstore.dieta)");carica(g,FILE.read_bytes());ok(c==J("()=>JSON.stringify(tstore.wk)+JSON.stringify(tstore.dieta)") and J("tstore.routine.week.sess.length")==57,"caricato due volte: uguale")
        carica(g,json.dumps({"gwork":1,"dieta":{"supplementi":[["Omega 3","2"]]}}).encode());ok(J("tstore.dieta.pranzo")=="Riso e pollo" and J("tstore.schede.Supplements.es[0][0]")=="Omega 3" and J("tstore.routine.week.sess.length")==57,"un file con una parte sola non tocca il resto")
        g2=[c["nome"] for c in J("CLIENTI")];r=carica(g,json.dumps({"gwork":1,"clienti":[{"nome":"Cliente Prova","tag":"sito"},{"nome":"hs agency"}]}).encode());ok(J("CLIENTI.map(c=>c.nome)")==g2+["Cliente Prova"] and "1 clienti nuovi" in r and J("tstore.clienti.length")==len(g2)+1,"clienti: si aggiunge chi manca, chi c'e' non si doppia");g.locator("#undo .undob").click();g.wait_for_timeout(500);ok(J("CLIENTI.map(c=>c.nome)")==g2,"clienti: Annulla")
        g.wait_for_timeout(6000);ok(all('"ct"' in P[f] for f in("tasks.json","gw.json","widget.json")),"salvato cifrato")
        h=apri(1440,900);ok(h.evaluate("tstore.dieta.pranzo")=="Riso e pollo" and h.evaluate("Object.keys(tstore.wk.schede).length")==2 and h.evaluate("tstore.routine.week.sess.length")==57,"arriva sul PC");h.screenshot(path=F/"c-pc.png")
    J("()=>{chiudiTutto();if(pagina)vai('impostazioni')}");g.evaluate("()=>document.querySelector('.undo')?.remove()")
    g.close();g=apri();g.evaluate("()=>document.querySelector('#bApri')?.click()");g.screenshot(path=F/"c-oggi.png",full_page=True)
    g.evaluate("()=>openW(true)");g.wait_for_timeout(1000);g.screenshot(path=F/"c-workout.png");g.evaluate("()=>$('tabD').click()");g.wait_for_timeout(500);g.screenshot(path=F/"c-dieta.png")
    ok(not err,"errori: %s"%err[:5]);b.close()
print(n-len(no),"su",n);sys.exit(bool(no))
