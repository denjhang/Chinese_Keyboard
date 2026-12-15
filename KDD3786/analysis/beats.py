import imageio_ffmpeg as ff, subprocess as s,numpy as np
for i in [3,4,5]:
 a=s.check_output([ff.get_ffmpeg_exe(),'-hide_banner','-i',f'{i}.mp4','-vn','-ar','8000','-f','f32le','-'],stderr=s.PIPE)
 x=np.frombuffer(a,'<f4')
 print(i,len(x)/8000)
