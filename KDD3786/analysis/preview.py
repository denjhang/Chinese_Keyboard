"""Offline geometry audit render of exported GLB, no photographic input."""
import numpy as np,json,struct
from pathlib import Path
from PIL import Image,ImageDraw
buf=Path('KDD3786.glb').read_bytes()
size=struct.unpack_from('<I',buf,12)[0];doc=json.loads(buf[20:20+size])
def unpack(i):
 a=doc['accessors'][i];v=doc['bufferViews'][a['bufferView']]
 dtype={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]
 arr=np.frombuffer(buf,dtype,offset=28+size+v['byteOffset'],count=v['byteLength']//np.dtype(dtype).itemsize)
 return arr.reshape(-1,3)
cache={}
P=[];L=[]
for node in doc['nodes']:
 if 'mesh' not in node:continue
 num=node['mesh'];mat=np.array(node['matrix']).reshape(4,4).T
 if num not in cache:
  m=doc['meshes'][num]['primitives'][0]
  vertices=unpack(m['attributes']['POSITION'])
  triangles=unpack(m['indices']) if 'indices' in m else np.arange(len(vertices)).reshape(-1,3)
  color=doc['materials'][m['material']]['name']
  cache[num]=vertices,triangles,tuple(bytes.fromhex(color))
 vertices,triangles,color=cache[num]
 world=(vertices@mat[:3,:3].T+mat[:3,3])
 P.append(world[triangles]);L.extend([color]*len(triangles))
P=np.concatenate(P);L=np.array(L)
print('faces',len(P),flush=True)
def render():
 cam=np.array([.04,-.94,-.34]);cam/=np.linalg.norm(cam)
 right=np.cross([0,1,0],cam);right/=np.linalg.norm(right)
 view=P@np.array([right,np.cross(right,cam),cam]).T
 norm=np.cross(view[:,1]-view[:,0],view[:,2]-view[:,0])
 norm/=np.linalg.norm(norm,axis=1,keepdims=True)+1.e-18
 light=np.clip(.67+.46*np.abs(norm@np.array([-.32,-.56,.8])),0,1.3)
 cols=np.clip(L*light[:,None],0,255).astype(int)
 xy=view[:,:,:2].copy();xy-=xy.min((0,1));xy*=.68;xy+=45
 w,h=xy.max((0,1)).astype(int)+45
 import subprocess,sys
 view[:,:,:2]=xy
 np.c_[view.reshape(-1,9),cols].astype('<f4').tofile('analysis/faces.bin')
 subprocess.run([sys.argv[1],'analysis/raster.cjs'],check=True)
 im=Image.frombytes('RGB',(3400,2920),Path('analysis/baked.rgb').read_bytes()).crop((0,0,int(w),int(h)))
 im.thumbnail((1500,1300));im.save('assembly-preview.png')
render()
