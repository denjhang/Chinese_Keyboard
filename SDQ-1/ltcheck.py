"""Batch LTspice cross-check. Do not display windows or switch desktops."""
from spice import root,flags,Path,np,sp,os,tempfile,re
import ctypes,uuid,json,sys
from render import edges
lt=Path(os.getenv('SDQ_LTSPICE',str(Path(os.environ['LOCALAPPDATA'])/'SDQ-LTspice-26.1.1/LTspice.exe')))
def hidden(cmd,d):
    user=ctypes.WinDLL('user32',use_last_error=True)
    user.CreateDesktopW.restype=ctypes.c_void_p
    name='SDQTest'+uuid.uuid4().hex
    desktop=user.CreateDesktopW(name,None,None,0,0x01ff,None)
    if not desktop:raise ctypes.WinError(ctypes.get_last_error())
    from ctypes import c_uint32 as DWORD,c_void_p as HANDLE,c_uint16 as WORD,c_wchar_p as W
    class Startup(ctypes.Structure):
        _fields_=[('cb',DWORD),('reserved',W),('desktop',W),('title',W),('geometry',DWORD*7),('flags',DWORD),('show',WORD),('size',WORD),('data',HANDLE),('streams',HANDLE*3)]
    class Info(ctypes.Structure):
        _fields_=[('process',HANDLE),('thread',HANDLE),('pid',DWORD),('tid',DWORD)]
    k=ctypes.WinDLL('kernel32',use_last_error=True)
    si=Startup(cb=ctypes.sizeof(Startup),desktop=name,flags=1,show=0)
    info=Info()
    try:
        line=ctypes.create_unicode_buffer(sp.list2cmdline(cmd))
        if not k.CreateProcessW(W(cmd[0]),line,None,None,False,flags,None,W(str(d)),ctypes.byref(si),ctypes.byref(info)):
            raise ctypes.WinError(ctypes.get_last_error())
        proc=HANDLE(info.process)
        # LTspice 26 can ask about optional telemetry even with -b.
        # Only decline that prompt on our isolated desktop. No other dialogs are answered.
        @ctypes.WINFUNCTYPE(ctypes.c_int,HANDLE,ctypes.c_ssize_t)
        def decline(hwnd,_):
            def title(h):
                s=ctypes.create_unicode_buffer(128)
                user.GetWindowTextW(HANDLE(h),s,128)
                return s.value
            pid=DWORD()
            user.GetWindowThreadProcessId(HANDLE(hwnd),ctypes.byref(pid))
            if pid.value!=info.pid or title(hwnd)!='Anonymously Share LTspice Usage Data':return 1
            children={}
            @ctypes.WINFUNCTYPE(ctypes.c_int,HANDLE,ctypes.c_ssize_t)
            def collect(h,_):
                children[title(h)]=HANDLE(h)
                return 1
            user.EnumChildWindows(HANDLE(hwnd),collect,0)
            no=children.get('No, do not send my usage data')
            if no and 'OK' in children:
                user.SendMessageW(no,0xf5,0,0)
                if user.SendMessageW(no,0xf0,0,0)==1:
                    user.PostMessageW(children['OK'],0xf5,0,0)
            return 1
        for _ in range(40):
            if k.WaitForSingleObject(proc,250)==0:break
            user.EnumDesktopWindows(HANDLE(desktop),decline,0)
        if k.WaitForSingleObject(proc,900000)!=0:
            k.TerminateProcess(proc,1)
            k.WaitForSingleObject(proc,5000)
            raise TimeoutError('LTspice batch did not finish')
        code=DWORD()
        k.GetExitCodeProcess(proc,ctypes.byref(code))
        return sp.CompletedProcess(cmd,code.value,b'')
    finally:
        for h in [info.thread,info.process]:
            if h:k.CloseHandle(HANDLE(h))
        user.CloseDesktop(HANDLE(desktop))
def readraw(file):
    buf=file.read_bytes()
    enc='utf-16-le' if buf[1]==0 else 'utf-8'
    header,data=buf.split('Binary:\n'.encode(enc),1)
    header=header.decode(enc)
    names=[line.split()[1].lower().replace('v(','').rstrip(')') for line in header.split('Variables:')[-1].splitlines() if line.strip()]
    n=int(re.search(r'No. Points:\s*(\d+)',header)[1])
    size=len(data)//n
    assert size in (8*len(names),4+4*len(names)),(size,n,names)
    real='<f8' if size==8*len(names) else '<f4'
    types=['<f8']+[real]*(len(names)-1)
    if 'fastaccess' in header.lower():
        a={};start=0
        for k,tp in zip(names,types):
            a[k]=np.frombuffer(data,dtype=tp,offset=start,count=n)
            start+=a[k].nbytes
    else:
        rec=np.frombuffer(data,dtype=list(zip(names,types)))
        a={k:rec[k] for k in names}
    a['time']=np.abs(a['time'])
    return a
def test(h):
    s=(root/'SDQ-1-LTspice.cir').read_text()
    if h:s=s.replace('c5 k1 1000000000000','c5 k1 0.02').replace('c8 k1 0.02','c8 k1 1000000000000')
    with tempfile.TemporaryDirectory(prefix='sdqlt') as folder:
        d=Path(folder)
        (d/'reference.cir').write_text(s,encoding='ascii')
        proc=hidden([str(lt),'-b',str(d/'reference.cir')],d)
        log=d/'reference.log'
        text=log.read_bytes() if log.exists() else b''
        text=text.decode('utf-16' if text.startswith(b'\xff\xfe') else 'utf8',errors='replace')
        if not (d/'reference.raw').exists():
            raise RuntimeError((proc.returncode,proc.stdout[:150],text[:650],list(d.iterdir())))
        x=readraw(d/'reference.raw')
        print(text[:400],flush=True)
    t=x['time']
    assert t[-1]>.649
    result={}
    for k in ['c1','c4','c5','c8']:
        a=edges(x,k,.15)
        result[k]=round(float((len(a)-1)/(a[-1]-a[0])),4) if len(a)>1 else 0
    y=np.interp(np.arange(.15,.65,1/192000),t,x['vcc']-x['speaker'])
    result['rms']=float(y.std())
    result['tap']='a' if h else 'c'
    print(result,flush=True)
    return result
if __name__=='__main__':
    results=[test(h) for h in [0,1]]
    (root/'lt-report.json').write_text(json.dumps(results,indent=2))

