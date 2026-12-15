"""Loopback only. Never execute client netlists or command strings."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import unquote,urlsplit
import json,threading,mimetypes,math
from bank import sample
from flow_data import trace,pack
from spice import run,root,sp,flags
origin='127.0.0.1:17861'
defaults=json.loads((root/'spice-params.json').read_text())
lock=threading.Lock()
assets={f.name:f for f in root.iterdir() if f.suffix in ('.js','.css','.html','.jpg','.png','.wav','.mp4','.pdf','.txt','.csv','.cir') and not f.is_symlink()}
for asset in ['core.js','runtime.js','three.js','viewer.js']:
    assets['engine/'+asset]=root.parent/'engine'/asset
def valid(v,lo,hi):
    return type(v) in (int,float) and math.isfinite(v) and lo<=v<=hi
def compute(args):
    key,high,p,vol=args
    if type(key)!=int or not 0<=key<=28 or type(high)!=bool or not valid(vol,0,1) or type(p)!=dict or p.keys()!=defaults.keys():raise ValueError()
    for k,v in defaults.items():
        if k=='ladder':
            if type(p[k])!=list or len(p[k])!=28 or not all(valid(r,0,100000) for r in p[k]):raise ValueError()
        elif not valid(p[k],0 if k in ('rw1','rw2','depth','contact') else v*.1,10000 if k in ('rw1','rw2','contact') else 5*v):raise ValueError()
    js="const [i,h,p,v]=JSON.parse(require('fs').readFileSync(0,'utf8'));process.stdout.write(require('./netlist')(p,i,h,v))"
    deck=sp.check_output(['node','-e',js],cwd=root,input=json.dumps(args).encode(),creationflags=flags,timeout=15).decode()
    x=trace(0,deck)
    row=sample(x,high)
    names,frame=pack(0,x)
    row['flow']=dict(names=names,n=240,frame=frame)
    return row
class Handler(BaseHTTPRequestHandler):
    def send(self,code,body,mime='text/plain; charset=utf-8'):
        self.send_response(code)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-cache')
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        name=unquote(urlsplit(self.path).path[1:]) or 'index.html'
        if self.headers.get('Host')!=origin or name not in assets:return self.send_error(404)
        self.send(200,assets[name].read_bytes(),mimetypes.guess_type(name)[0] or 'application/octet-stream')
    def do_POST(self):
        if self.path!='/solve' or self.headers.get('Host')!=origin or self.headers.get('Origin')!='http://'+origin or self.headers.get('Content-Type')!='application/json':return self.send_error(403)
        if not lock.acquire(False):return self.send(409,'另一个计算尚未结束。'.encode())
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<8192:raise ValueError()
            data=compute(json.loads(self.rfile.read(n)))
            self.send(200,json.dumps(data).encode(),'application/json')
        except Exception as e:
            self.log_error('%r',e)
            self.send(422,'未取得稳定周期，请检查元件值、音量或恢复默认值。'.encode())
        finally:lock.release()
if __name__=='__main__':ThreadingHTTPServer(('127.0.0.1',17861),Handler).serve_forever()

