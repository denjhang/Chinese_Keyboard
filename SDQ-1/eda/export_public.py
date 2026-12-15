"""Export detached schematics from local snapshots without modifying them."""
from pathlib import Path
import json

root = Path(__file__).resolve().parent

def export(source, dest):
    data = json.loads((root / source).read_bytes())
    for sheet in data['schematics']:
        sheet['dataStr']['head'].pop('uuid', None)
    out = root / dest
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf8')

if __name__ == '__main__':
    export('Jiaying-SDQ-1-readback.json', 'Jiaying-SDQ-1-public.json')
    export('Jiaying-SDQ-1.json', 'fixtures/legacy.json')
    export('Jiaying-SDQ-1-modular.json', 'fixtures/layout.json')
    export('original.json', 'fixtures/original.json')
