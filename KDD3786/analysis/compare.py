from envelope import *
from PIL import Image
out=Image.new('RGB',(960,1080))
for j,(i,t) in enumerate([(3,48),(3,143),(3,165),(1,241),(1,250),(1,276),(5,10),(4,68)]):
 b=sp.check_output([F,'-loglevel','error','-ss',str(t),'-i',str(i)+'.mp4','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
 out.paste(Image.frombytes('RGB',(640,360),b).resize((480,270)),(480*(j%2),270*(j//2)))
 x=samples(i,t,2)[:,1]
 m=abs(np.fft.rfft(x.reshape(-1,1200)*np.hanning(1200),24000))
 print(i,t,' '.join(str(int(k)) for k in (m[:,240:1700].argmax(1)+240)))
out.save('analysis/Compare.jpg')
