"""Write an offline vector proof from the native records used in this sheet."""
import json
from html import escape
from pathlib import Path
root=Path(__file__).resolve().parent
d=json.loads((root/'Jiaying-SDQ-1.json').read_text(encoding='utf8'))['schematics'][0]['dataStr']
out=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -1170 2660 1180" width="2660" height="1180">',
     '<title>Jiaying SDQ-1</title><rect x="-10" y="-1170" width="2660" height="1180" fill="white"/>',
     '<g font-family="Arial, sans-serif" stroke-linecap="round" stroke-linejoin="round">']
for s in d['shape']:
    for item in s.split('#@$'):
        t=item.split('~')
        if t[0]=='P':
            path,color=item.split('^^')[2].split('~')
            out.append(f'<path d="{path}" stroke="{color}"/>')
        if t[0]=='R':
            out.append(f'<rect x="{t[1]}" y="{t[2]}" width="{t[5]}" height="{t[6]}" stroke="{t[7]}" fill="none"/>')
        if t[0] in ('PL','W','PG'):
            fill=t[5] if t[0]!='W' else 'none'
            out.append(f'<polyline points="{t[1]}" stroke="{t[2]}" stroke-width="{t[3]}" fill="{fill}"/>')
        if t[0]=='J':
            out.append(f'<circle cx="{t[1]}" cy="{t[2]}" r="{t[3]}" fill="{t[4]}"/>')
        if t[0]=='T' and t[13]=='1':
            weight=600 if t[1]=='P' or t[7] in ['27pt','12pt','16pt'] else 400
            out.append(f'<text x="{t[2]}" y="{t[3]}" font-size="{t[7]}" text-anchor="{t[14]}" fill="{t[5]}" font-weight="{weight}">{escape(t[12])}</text>')
out.append('</g></svg>')
(root/'Jiaying-SDQ-1.svg').write_text('\n'.join(out),encoding='utf8')
