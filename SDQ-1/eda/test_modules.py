"""Regression checks for the six-page Standard schematic."""
import json,subprocess,sys,tempfile,unittest
from pathlib import Path
root=Path(__file__).resolve().parent
class Modules(unittest.TestCase):
    def setUp(self):
        self.data=json.loads((root/'fixtures/layout.json').read_text(encoding='utf8'))
        self.sheets=[s['dataStr']['shape'] for s in self.data['schematics']]
    def run_check(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'source.json'
            path.write_text(json.dumps(self.data),encoding='utf8')
            return subprocess.run([sys.executable,'-B',str(root/'verify_modules.py'),str(path)],
                capture_output=True,text=True,timeout=15)
    def reject(self,msg):
        result=self.run_check()
        self.assertNotEqual(result.returncode,0)
        self.assertIn(msg,result.stderr)
    def test_ok(self):
        result=self.run_check()
        self.assertEqual(result.returncode,0,result.stderr)
        stats=json.loads(result.stdout)
        self.assertEqual((stats['nets'],len(stats['labels']),sum(s['ports'] for s in stats['pages'])),(65,13,51))
    def catalog_version(self):
        self.data=json.loads((root/'Jiaying-SDQ-1-public.json').read_text(encoding='utf8'))
        self.sheets=[s['dataStr']['shape'] for s in self.data['schematics']]
    def test_catalog_ok(self):
        self.catalog_version()
        self.test_ok()
    def test_wrong_mpn(self):
        self.catalog_version()
        self.sheets[0][:]=[s.replace('Manufacturer Part`1N4148W`','Manufacturer Part`incorrect`') for s in self.sheets[0]]
        self.reject('part')
    def test_swapped_capacitor_pads(self):
        self.catalog_version()
        page=self.sheets[5]
        for i,s in enumerate(page):
            if '~1C13~' in s:
                page[i]=s.replace('895~-375','TMP~-375').replace('855~-375','895~-375').replace('TMP~-375','855~-375')
        self.reject('Missing or merged groups')
    def test_swap_electrical_labels_everywhere(self):
        for shapes in self.sheets:
            for i,s in enumerate(shapes):
                if s.startswith('F~'):
                    shapes[i]=s.replace('TONE_A','TMP').replace('TONE_B','TONE_A').replace('TMP','TONE_B')
        self.reject('Label on wrong net')
    def test_missing_port(self):
        page=self.sheets[1]
        page.remove(next(s for s in page if s.startswith('F~') and 'TAP20' in s))
        self.reject('free endpoint')
    def test_overwrite_native_border(self):
        self.sheets[0][0]=self.sheets[0][0].replace('1149~806','1900~806')
        self.reject('native border')
    def test_wrong_page_title(self):
        self.sheets[2][0]=self.sheets[2][0].replace('03 Vibrato','Sheet_1')
        self.reject('changed native frame')
    def test_old_first_page_name(self):
        self.data['schematics'][0]['title']='SDQ-1'
        self.reject('Unexpected page list')
    def test_duplicated_symbol(self):
        self.sheets[5].append(next(s for s in self.sheets[5] if s.startswith('LIB~') and 'frame_title' not in s))
        self.reject('duplicate object ID')
if __name__=='__main__':unittest.main()
