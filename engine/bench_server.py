"""Loopback only. Clients may change numeric R/C values, never submit SPICE text."""
from bench import root,models,decks,parts,solve,json,math
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import threading
origin='127.0.0.1:17862'
sources={m:decks(m) for m in models}
import mimetypes
assets={'/'+p.relative_to(root).as_posix():p for m in models+['engine'] for p in (root/m).iterdir()
        if p.is_file() and not p.is_symlink() and p.suffix in {'.html','.css','.js','.wav','.jpg','.png','.pdf','.mp4','.csv','.cir'}}
lock=threading.Lock()
def modified(data):
    m,k,edits=data
    if m not in models or type(k)!=int or not 0<=k<len(sources[m]) or type(edits)!=dict:raise ValueError()
    s=sources[m][k]
    out=[s.splitlines()[0]]
    changed=set()
    for l in s.splitlines()[1:]:
        p=l.split()
        if p and p[0] in edits:
            a=p[0]
            if a[0] not in 'RC' or len(p)!=4:raise ValueError()
            v=edits[a]
            if v is None:v=1e12 if a[0]=='R' else 1e-18
            elif type(v) not in (int,float) or not math.isfinite(v) or not ((.01<=v<=1e9) if a[0]=='R' else (1e-13<=v<=.1)):raise ValueError()
            l=' '.join(p[:3]+[str(v)])
            changed.add(a)
        out.append(l)
    if changed!=edits.keys():raise ValueError()
    return '\n'.join(out)+'\n',k
class Handler(BaseHTTPRequestHandler):
    def send(self,b,mime):
        self.send_response(200)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Content-Length',str(len(b)))
        self.end_headers()
        self.wfile.write(b)
    def do_GET(self):
        from urllib.parse import unquote
        path=unquote(self.path.split('?')[0])
        if self.headers.get('Host')!=origin or path not in assets:return self.send_error(404)
        self.send(assets[path].read_bytes(),mimetypes.guess_type(path)[0] or 'application/octet-stream')
    def do_POST(self):
        if self.path!='/solve' or self.headers.get('Host')!=origin or self.headers.get('Origin')!='http://'+origin or self.headers.get('Content-Type')!='application/json':return self.send_error(403)
        if not lock.acquire(False):return self.send_error(409)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<8192:raise ValueError()
            s,k=modified(json.loads(self.rfile.read(n)))
            self.send(json.dumps(dict(s=s,**solve(s,k))).encode(),'application/json')
        except Exception as e:
            print(repr(e),flush=True)
            self.send_error(422)
        finally:lock.release()
if __name__=='__main__':ThreadingHTTPServer(('127.0.0.1',17862),Handler).serve_forever()
