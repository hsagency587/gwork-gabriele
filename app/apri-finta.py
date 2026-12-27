"""Apre la copia in locale coi dati finti: python apri-finta.py [porta]  ->  http://127.0.0.1:8791/
Serve i file della cartella cosi' come sono e aggiunge a index.html la riga di finta/finta.js. Risponde solo a questo PC.
Niente esce da qui: la cornice del Workout ha il suo fetch, e sotto il browser rifiuta comunque ogni dato chiesto fuori (video caricati compresi)."""
import http.server,pathlib,sys,functools
Q=pathlib.Path(__file__).resolve().parent;P=int(sys.argv[1]) if len(sys.argv)>1 else 8791
FERMO='''<script>{const f=window.fetch.bind(window);window.fetch=(r,o)=>new URL(r.url||r,location).origin===location.origin?f(r,o):Promise.resolve(new Response("",{status:404}))}</script>\n'''
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".webmanifest":"application/manifest+json"}
    def log_message(self,*a):pass
    def end_headers(self):self.send_header("Cache-Control","no-store");self.send_header("Content-Security-Policy","connect-src 'self' blob: data:; media-src 'self' blob: data:");super().end_headers()
    def do_GET(self):
        v=self.path.split("?")[0]
        if v=="/workout/index.html":t=(Q/"workout/index.html").read_text(encoding="utf-8").replace('<script src="../persona.js">',FERMO+'<script src="../persona.js">',1).encode()
        elif v not in("/","/index.html"):return super().do_GET()
        else:t=(Q/"index.html").read_text(encoding="utf-8").replace('<script src="persona.js"></script>','<script src="finta/finta.js"></script>\n<script src="persona.js"></script>',1).encode()
        self.send_response(200);self.send_header("Content-Type","text/html; charset=utf-8");self.send_header("Content-Length",str(len(t)));self.end_headers();self.wfile.write(t)
http.server.ThreadingHTTPServer.request_queue_size=128
if __name__=="__main__":
    print("http://127.0.0.1:%d/"%P,flush=True);http.server.ThreadingHTTPServer(("127.0.0.1",P),functools.partial(H,directory=str(Q))).serve_forever()
