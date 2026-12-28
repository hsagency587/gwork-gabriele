"""Prova l'app di Gabriele con un GitHub finto: niente esce dal PC. Uso: python prova.py <cartella delle foto>"""
import os,sys,json,re,base64,hashlib,threading,http.server,functools,pathlib
from playwright.sync_api import sync_playwright
Q=pathlib.Path(__file__).resolve().parent;A=os.environ.get("GW_APP") or str(Q/"app");F=pathlib.Path(sys.argv[1]);F.mkdir(exist_ok=True,parents=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128      # con la coda corta, sotto carico qualche file veniva rifiutato
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=A));threading.Thread(target=srv.serve_forever,daemon=True).start();U="http://127.0.0.1:%d/"%srv.server_port
MIO=re.search(r"repo: '([^']+)'",(pathlib.Path(A)/"persona.js").read_text(encoding="utf-8"))[1];SUO="hsagency587/simorountine";P={"tasks.json":'{"tasks": []}\n'};PUT=[];ALTRO=[];SCRITTI=[];COM={};VID={};MIEI={};n=0;no=[]
def ok(c,t):
    global n;n+=1
    print("si" if c else "NO",t)
    if not c:no.append(t)
sha=lambda t:hashlib.sha1(t.encode()).hexdigest()
def rete(route):
    q=route.request;u=q.url
    if u.startswith(U):return route.continue_()
    if q.method not in("GET","OPTIONS"):SCRITTI.append(u)
    m=re.match(r"https://api\.github\.com/repos/%s/contents/([\w-]+\.json)"%MIO,u)
    if m:
        f=m[1]
        if q.method=="PUT":
            b=json.loads(q.post_data)
            if f in P and b.get("sha")!=sha(P[f]):return route.fulfill(status=409,body="{}")
            P[f]=base64.b64decode(b["content"]).decode();PUT.append(f);return route.fulfill(status=200,body=json.dumps({"content":{"sha":sha(P[f])}}))
        return route.fulfill(status=404,body="{}") if f not in P else route.fulfill(status=200,body=json.dumps({"sha":sha(P[f]),"content":base64.b64encode(P[f].encode()).decode()}))
    if u.startswith("https://api.github.com/repos/%s/git/blobs"%MIO):MIEI["blob"]=base64.b64decode(json.loads(q.post_data)["content"]);return route.fulfill(status=201,body='{"sha":"b1"}')
    if u.startswith("https://api.github.com/repos/%s/git/"%MIO):MIEI["finito"]="refs" in u and q.method=="PATCH" or MIEI.get("finito");return route.fulfill(status=200,body='{"sha":"x","object":{"sha":"x"},"tree":{"sha":"x"}}')
    m=re.match(r"https://raw\.githubusercontent\.com/%s/(task/tasks\.json|video/video/(.+))"%SUO,u)
    if m:
        if m[2]:return route.fulfill(status=200,body=VID[m[2]]) if m[2] in VID else route.fulfill(status=404)
        return route.fulfill(status=200,body=COM["t"])
    if MIO in u:return route.fulfill(status=404,body="{}")
    ALTRO.append(u[:100]);route.abort()
# la task «Report per i clienti» la crea l'app da sola, un venerdi' si' e uno no: nei conti delle task di Gabriele non entra
with sync_playwright() as p:
    b=p.chromium.launch();err=[]
    def telefono(chiavi=True,w=412,h=880):
        x=b.new_context(viewport={"width":w,"height":h},has_touch=w<900,locale="it-IT",timezone_id="Europe/Rome",service_workers="block");x.route("**/*",rete)
        # nella stessa memoria c'e' gia' la Routine di oggi di Gabriele: non si deve toccare
        x.add_init_script("if(!localStorage.getItem('seme')){localStorage.setItem('seme','1');localStorage.setItem('gwork-tasks-v1','VECCHIA');localStorage.setItem('gwork-token-v1','vecchio');"+("localStorage.setItem('gwgab-token-v1','tok');localStorage.setItem('gwgab-chiave-v1','di-gabriele');" if chiavi else "")+"}")
        g=x.new_page();g.on("pageerror",lambda e:err.append(str(e)[:200]));g.on("console",lambda m:err.append("C "+m.text[:200]) if m.type=="error" and "Failed to load" not in m.text else None);return g
    g=telefono(False);g.goto(U);g.wait_for_timeout(1200);ok(g.locator(".gwko").inner_text()=="Manca la chiave GitHub" and not SCRITTI,"senza chiavi lo dice e non scrive");g.screenshot(path=F/"1-senza-chiavi.png")
    cif=lambda t,c:g.evaluate("async([t,c])=>{const v=chiave;chiave=c;try{return await cifra(t)}finally{chiave=v}}",[t,c])
    es=json.loads((pathlib.Path(A)/"workout/esercizi.json").read_text(encoding="utf-8"));es=[[r[0],"",[],r[3],r[4]] for r in es];cambiato=es[2][0];es[2][3]="Descrizione nuova di Simone";es+=[["Esercizio nuovo di Simone","",[],"come si fa","vsegreto01.mp4"]]
    COM["t"]=cif(json.dumps({"tasks":[{"id":"s1","nome":"TASK PRIVATA SIMONE","rank":"A","cliente":"cli1"}],"dieta":{"pranzo":"DIETA SIMONE"},"clienti":[{"id":"hs-agency","nome":"HS Agency","mia":True},{"id":"cli1","nome":"Cliente Uno","tag":"seo"},{"id":"cli2","nome":"Cliente Due"}],"wk":{"workout":{"1":["Fascia Simone"]},"conti":{"1":1},"schede":{"Fascia Simone":{"es":[["Roll","10'",[],"",""]],"rec":""}},"libreria":es,"importati":True}}),"di-simone")
    VID["vsegreto01.mp4"]=bytes(g.evaluate("""async()=>{const s=crypto.getRandomValues(new Uint8Array(16)),i=crypto.getRandomValues(new Uint8Array(12)),k=await derivaChiave('di-simone',s),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:i},k,new TextEncoder().encode('FILMATO')));return [...new TextEncoder().encode('WKENC1'),...s,...i,...c]}"""))
    for r in es:
        for v in (r[4] or "").split(","):
            if v and v not in VID and re.match(r"^\w+\.mp4$",v):VID[v]=b"\0\0\0\x1cftypisomCHIARO"
    g=telefono();J=g.evaluate;g.goto(U);g.wait_for_timeout(6000)
    ok(not g.locator(".gwko").is_visible(),"primo avvio col deposito vuoto, nessun guasto: %s"%g.locator(".gwko").inner_text());ok({"tasks.json","gw.json","widget.json"}<=set(PUT) and all('"ct"' in P[f] for f in("tasks.json","gw.json","widget.json")),"salvato e tutto cifrato: %s"%PUT)
    ok(J("[0,1,2,3,4,5,6].every(d=>routineFor(dayKey(shift(today(),d))).length===10)"),"dieci punti ogni giorno");ok(J("tstore.tasks.filter(t=>!/^report-/.test(t.id)).length")==0 and J("Object.keys(tstore.wk.schede).length")==0 and not J("Object.values(tstore.dieta).some(x=>typeof x==='string'&&x)") and not J("Object.keys(PV.ver).length") and not J("Object.keys(tstore.schede).length"),"task, workout e dieta vuoti");ok(J("tstore.wk.libreria.length")==76,"libreria di partenza: %s"%J("tstore.wk.libreria.length"))
    txt=J("JSON.stringify([tstore,PV,GW_ROUTINE])+document.body.innerText");ok(not re.search("Fireblood|Real World|Wing Chun\"|orange|Immondizia",txt),"niente di Simone nei dati: %s"%re.findall("Fireblood|Real World|Wing Chun\"|orange|Immondizia",txt));g.screenshot(path=F/"2-oggi.png")
    # i testi con cui l'app parte: uno nuovo potrebbe essere roba di Simone finita nel codice. Si guarda, e se va bene: python prova.py <foto> accetta
    testi=set(J("""()=>{const s=new Set(),v=(x,k)=>{if(typeof x==='string')x.split('\\n').forEach(y=>y.trim()&&s.add(y.trim()));else if(x&&typeof x==='object')for(const i in x)if(!(k===0&&['mod','libreria','esportati'].includes(i))){if(!Array.isArray(x)&&!/^[a-z][\\w~-]*$/.test(i))v(i);v(x[i])}};
      const t=Object.assign({},tstore);for(const n of['wk','wkPub'])t[n]=Object.assign({},t[n],{libreria:[]});const p=Object.assign({},PV);delete p.mod;delete p.giornate;delete p.forme;v(t);v(p);v(GW_ROUTINE);v(MED);v(ROSSE);v(SETTIMANA);v(CATS_BASE);return [...s]}"""))
    testi={re.sub(r"\d{4}-\d\d-\d\d","DATA",x) for x in testi if not re.fullmatch(r"[\d.:+\-TZ| ]+|[0-9a-f]{40}",x)};N=Q/"testi-di-partenza.json"
    if "accetta" in sys.argv:N.write_text(json.dumps(sorted(testi),ensure_ascii=False,indent=0)+"\n",encoding="utf-8")
    nuovi=sorted(testi-set(json.loads(N.read_text(encoding="utf-8"))));ok(not nuovi,"testi di partenza gia' visti, niente di nuovo da guardare: %s"%nuovi[:12])
    # quello che scrive Gabriele resta suo
    J("()=>{tstore.tasks.push(validTask({id:'g1',nome:'Task di Gabriele',rank:'B'}));nuovoCliente('Solo mio');tstore.wk.libreria.push(['Esercizio di Gabriele','',[],'mio','']);tstore.wk.libreria[0][3]='Cambiata da Gabriele';tstore.wkPub=WK.valida(tstore.wk);touch()}");g.wait_for_timeout(3500)
    J("()=>vai('impostazioni')");c=g.locator("[aria-label='Chiave Crittografia di Simone']");c.scroll_into_view_if_needed();g.screenshot(path=F/"3-impostazioni.png");B=g.locator(".chv .pb",has_text="Prendi");tit=lambda:g.locator(".pagc>.chvt em").last.inner_text()
    c.fill("sbagliata");B.click();g.wait_for_timeout(1500);ok(tit()=="Chiave sbagliata" and J("CLIENTI.length")==2,"chiave sbagliata: %s"%tit())
    c.fill("di-simone");B.click();g.wait_for_timeout(5000);ok(tit().startswith("2 clienti nuovi") and "non presi" not in tit(),"preso: %s"%tit());g.screenshot(path=F/"4-preso.png")
    ok(J("CLIENTI.map(c=>c.nome)")==["HS Agency","Solo mio","Cliente Uno","Cliente Due"],"clienti: %s"%J("CLIENTI.map(c=>c.nome)"));ok(J("tstore.tasks.filter(t=>!/^report-/.test(t.id)).map(t=>t.nome)")==["Task di Gabriele"],"le task non passano");ok(not J("JSON.stringify([tstore,PV,localStorage]).match(/TASK PRIVATA|DIETA SIMONE|Fascia Simone|di-simone/)"),"niente task, dieta, workout ne' chiave di Simone nel telefono")
    e=J("Object.fromEntries(tstore.wk.libreria.map(r=>[r[0],r[3]]))");ok(e["Esercizio nuovo di Simone"]=="come si fa" and e["Esercizio di Gabriele"]=="mio" and e[es[0][0]]=="Cambiata da Gabriele" and e[cambiato]=="Descrizione nuova di Simone" and len(e)==78,"esercizi: nuovi, suoi, cambiati e aggiornati: %s"%len(e));ok(J("wkDaPubblicare()")is False,"niente in sospeso nell'editor")
    g.wait_for_timeout(12000);f=g.frames[1];ok(f.evaluate("async()=>{const b=await vGet('vsegreto01.mp4');return b&&await b.text()}")=="FILMATO","video cifrato aperto");bl=MIEI.get("blob",b"");ok(bl[:6]==b"WKENC1" and b"FILMATO" not in bl and MIEI.get("finito"),"e mandato, richiuso, nel deposito di Gabriele")
    # si riapre: tutto li'; su un secondo apparecchio anche
    g.reload();g.wait_for_timeout(5000);ok(J("CLIENTI.length")==4 and J("tstore.wk.libreria.length")==78 and J("localStorage['gwork-tasks-v1']+localStorage['gwork-token-v1']")=="VECCHIAvecchio","riaperta uguale; la Routine di prima non e' toccata")
    h=telefono(w=1440,h=900);h.goto(U);h.wait_for_timeout(6000);ok(h.evaluate("CLIENTI.length")==4 and h.evaluate("tstore.tasks.filter(t=>!/^report-/.test(t.id)).length")==1 and h.evaluate("tstore.wk.libreria.length")==78,"secondo apparecchio (PC): arriva tutto");h.screenshot(path=F/"5-pc.png")
    # editor della settimana, dieta, workout, spunta
    J("()=>{spuntaPunto(oggiK(),puntoDi(oggiK(),'golden'),true);tstore.dieta.pranzo='Pasta';touch();tutto()}");g.wait_for_timeout(4500);d=json.loads(g.evaluate("t=>decifra(t)",P["gw.json"]));ok(any(v.get("golden") for v in d["checks"].values()),"spunta salvata");ok("Pasta" in g.evaluate("t=>decifra(t)",P["tasks.json"]),"dieta salvata")
    for v in("storico","storie","settimana","domani","review","widget"):
        J("v=>{chiudiTutto();vai(v)}",v);g.wait_for_timeout(300);g.screenshot(path=F/("p-%s.png"%v))
    J("()=>{chiudiTutto();openW(true)}");g.wait_for_timeout(900);g.screenshot(path=F/"6-workout.png");J("()=>$('tabD').click()");g.wait_for_timeout(500);g.screenshot(path=F/"7-dieta.png")
    ok(all(MIO in u for u in SCRITTI),"si scrive solo nel deposito di Gabriele");ok(not ALTRO,"niente altro fuori: %s"%set(ALTRO));ok(not err,"errori: %s"%err[:5]);b.close()
print(n-len(no),"su",n);sys.exit(bool(no))
