"""Inventory of numbered schematic ranges, not proof of correct connectivity."""
from pathlib import Path
import csv
from collections import Counter
root=Path(__file__).resolve().parent
def deck(name):
    lines=(root/name).read_text().splitlines()[1:]
    return {s.split()[0]:s for s in lines if s and s[0] not in '.*'}
m=deck('JDQ33.cir')
l=deck('long.cir')
b=deck('bass.cir')
r=deck('rhythm/coupled-3-0-0.cir')
rows=[]
for board,counts in [(1,[55,33,16,2]),(2,[46,18,16,10]),(3,[32])]:
    for kind,count in zip(['R','C','BG','D'],counts):
        for i in range(1,count+1):
            label=f'{board}{kind}{i}'
            ref=('R3_' if board==3 else 'Q' if kind=='BG' else kind)+str(i)
            decks=[('节拍联接',r)] if board==2 else [('旋律',m),('长时',l),('伴音',b)]
            hits=[(tag,d[ref]) for tag,d in decks if ref in d]
            status='有同号项' if hits else '未见同号项'
            if hits and hits[0][0]=='长时':status='仅长时测试'
            if hits and hits[0][0]=='伴音':status='仅伴音支路'
            rows.append([label,status,'、'.join(tag for tag,_ in hits),hits[0][1] if hits else ''])
with (root/'coverage.csv').open('w',encoding='utf-8-sig',newline='') as h:
    w=csv.writer(h)
    w.writerow(['图纸编号范围推列','网表检索结果','出现的代表网表','首个匹配行（不代表接线已核准）'])
    w.writerows(rows)
print(Counter(row[1] for row in rows))
print([row[0] for row in rows if not row[2]])
