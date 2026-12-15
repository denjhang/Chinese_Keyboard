"""Exercise the same JSON input and stdout interface used by the MCP bridge."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parent


class VerifyReadback(unittest.TestCase):
    def setUp(self):
        self.doc = json.loads((ROOT / 'fixtures' / 'legacy.json').read_text(encoding='utf-8-sig'))
        self.shapes = self.doc['schematics'][0]['dataStr']['shape']

    def verify(self, *, optimized=False):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'readback.json'
            path.write_text(json.dumps(self.doc), encoding='utf-8')
            args = [sys.executable, '-B']
            if optimized:
                args.append('-O')
            return subprocess.run(args + [str(ROOT / 'verify.py'), str(path)],
                                  capture_output=True, text=True, timeout=12)

    def rejected(self, reason, **kwargs):
        result = self.verify(**kwargs)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(reason, result.stderr)

    def change_pin(self, role, edit):
        index = next(i for i, s in enumerate(self.shapes)
                     if s.startswith('LIB~') and '~BG10~' in s)
        records = self.shapes[index].split('#@$')
        for i, record in enumerate(records):
            if not record.startswith('P~'):
                continue
            groups = [group.split('~') for group in record.split('^^')]
            if groups[3][4] == role:
                edit(groups)
                records[i] = '^^'.join('~'.join(group) for group in groups)
                self.shapes[index] = '#@$'.join(records)
                return
        self.fail(f'BG10.{role} missing in fixture')

    def test_original(self):
        result = self.verify()
        self.assertEqual(result.returncode, 0, result.stderr)
        summary = json.loads(result.stdout)
        self.assertEqual([summary[k] for k in ('parts', 'pins', 'nets', 'wires', 'junctions')],
                         [116, 248, 65, 358, 118])
        self.assertEqual(summary['netlist'], 'PASS')

    def test_swapped_pin_numbers_even_when_display_matches(self):
        def swap(groups):
            groups[0][3] = groups[4][4] = {'1': '3', '3': '1'}[groups[0][3]]
        self.change_pin('B', swap)
        self.change_pin('C', swap)
        self.rejected('Pin number mismatch', optimized=True)

    def test_display_number_only(self):
        def change(groups):
            groups[4][4] = '3'
        self.change_pin('E', change)
        self.rejected('Pin number mismatch')

    def test_displaced_connection_point(self):
        def move(groups):
            groups[1][0] = str(int(groups[1][0]) + 5)
        self.change_pin('C', move)
        self.rejected('Pin connection point mismatch')

    def test_all_junctions_missing(self):
        self.shapes[:] = [s for s in self.shapes if not s.startswith('J~')]
        self.rejected('Junction mismatch')

    def test_same_junction_count_wrong_position(self):
        index = next(i for i, s in enumerate(self.shapes) if s.startswith('J~'))
        junction = self.shapes[index].split('~')
        junction[1:3] = ['3', '-7']
        self.shapes[index] = '~'.join(junction)
        self.rejected('Junction mismatch')

    def test_duplicate_wire_id(self):
        first, second = [i for i, s in enumerate(self.shapes) if s.startswith('W~')][:2]
        wire = self.shapes[second].split('~')
        wire[6] = self.shapes[first].split('~')[6]
        self.shapes[second] = '~'.join(wire)
        self.rejected('duplicate gId')


if __name__ == '__main__':
    unittest.main()
