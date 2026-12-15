import pymupdf as pdf
from pathlib import Path
doc=pdf.open(next(Path('../JDQ49').glob('*49A.pdf')))
doc[0].get_pixmap(matrix=pdf.Matrix(7,7).prerotate(90),clip=pdf.Rect(961,335,1095,653)).save('feedback.png')
doc[0].get_pixmap(matrix=pdf.Matrix(8,8).prerotate(90),clip=pdf.Rect(796,315,960,460)).save('switch.png')
doc[0].get_pixmap(matrix=pdf.Matrix(6,6),clip=pdf.Rect(345,112,780,190)).save('detail.png')
for n,b,z in [('keys',(206,100,1130,208),3.5),('matrix',(853,297,1100,661),5)]:
    doc[0].get_pixmap(matrix=pdf.Matrix(z,z).prerotate(0 if n=='keys' else 90),clip=pdf.Rect(*b)).save(n+'.png')
