"""Smooth unpressed Windows pointer movement for LCEDA Standard's cascading menus."""
import ctypes as C
import time, math
from PIL import ImageGrab
import win32gui as w
import win32api as a
u=C.windll.user32
u.SetThreadDpiAwarenessContext(C.c_void_p(-4))
class Pointer:
    def __init__(self,hwnd,bounds):
        self.hwnd=hwnd
        self.bounds=bounds
        self.rect=w.GetWindowRect(hwnd)
        self.last=w.GetCursorPos()
        self.check()
    def check(self):
        if w.GetForegroundWindow()!=self.hwnd or w.GetWindowRect(self.hwnd)!=self.rect:
            raise RuntimeError("Window changed")
        if any(a.GetAsyncKeyState(v)&0x8000 for v in [27,1,2,4,16,17,18]):
            raise RuntimeError("Key or mouse button held")
        actual=w.GetCursorPos()
        if math.dist(self.last,actual)>3:
            # Windows can report the previous sample for a few milliseconds.
            if math.dist(self.last,actual)<=5:
                time.sleep(.018)
                actual=w.GetCursorPos()
            if math.dist(self.last,actual)>3:
                raise RuntimeError(("Pointer taken over",self.last,actual))
    def move(self,x,y,seconds=.45):
        l,t,r,b=self.bounds
        assert l<=x<r and t<=y<b
        self.check()
        sx,sy=self.last
        seconds=max(seconds,math.hypot(x-sx,y-sy)/420)
        steps=max(2,round(seconds*160),math.ceil(math.hypot(x-sx,y-sy)/1.75))
        start=time.perf_counter()
        for i in range(1,steps+1):
            self.check()
            f=(1-math.cos(math.pi*i/steps))/2
            self.last=(round(sx+(x-sx)*f),round(sy+(y-sy)*f))
            a.SetCursorPos(self.last)
            time.sleep(max(.001,start+i*seconds/steps-time.perf_counter()))
        self.check()
    def tap(self,x,y,seconds=.4,twice=False):
        self.move(x,y,seconds)
        for _ in range(2 if twice else 1):
            self.check()
            if w.GetAncestor(w.WindowFromPoint(self.last),2)!=self.hwnd:
                raise RuntimeError("Another window covers target")
            a.mouse_event(2,0,0)
            try:time.sleep(.045)
            finally:a.mouse_event(4,0,0)
            time.sleep(.065)
    def blue(self,box):
        self.check()
        im=ImageGrab.grab(box)
        return sum(n for n,(r,g,b) in im.getcolors(im.width*im.height) if b-r>65 and b>155 and g>65)/(im.width*im.height)

    def file_export(self,kind):
        y={'json':820,'pdf':639,'protel':766}[kind]
        row=724 if kind=='protel' else 639
        self.tap(918,242,.65)
        time.sleep(.2)
        self.move(955,row,1.7)
        time.sleep(.32)
        if self.blue((891,row-16,1190,row+16))<.45: raise RuntimeError('Export not highlighted')
        self.move(1288,row,1.33)
        self.move(1310,y,.78 if kind=='json' else .32)
        time.sleep(.17)
        if self.blue((1216,y-14,1450,y+14))<.35: raise RuntimeError('Export item not highlighted')
        self.tap(1310,y,.05)
        time.sleep(.98)
