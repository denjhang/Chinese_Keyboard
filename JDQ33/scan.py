import pymupdf as f,glob
d=f.open(glob.glob('*pdf')[0])
p=d[0]
w=p.rect.width/1500
for n,box,z in [('osc',(570,465,1300,680),2.3),('mix',(570,675,1300,1090),2),('rail',(1300,440,1490,1680),1.5)]:
 p.get_pixmap(matrix=f.Matrix(z/w,z/w),clip=f.Rect(*(x*w for x in box))).save(n+'.png')

