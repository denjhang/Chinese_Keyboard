import imageio_ffmpeg,subprocess as sp
from pathlib import Path
ff=imageio_ffmpeg.get_ffmpeg_exe()
for a in Path('.').glob('BV*.m4a'):
    id=a.name.split('.')[0]
    out=Path(id+'.mp4')
    if not out.exists():
        v=next(Path('.').glob(id+'.f*.mp4'))
        sp.run([ff,'-loglevel','error','-i',v,'-i',a,'-c','copy',out],check=True)
    print(out,out.stat().st_size)
    sp.run([ff,'-loglevel','error','-y','-i',out,'-vf','fps=1/18,scale=320:-1,tile=2x4','-frames:v','1',id+'.jpg'])
