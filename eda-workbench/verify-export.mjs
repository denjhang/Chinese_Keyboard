// Compare an MCP snapshot of the active sheet to this workspace's native archive.
// No browser, desktop input, editor writes, or automatic fallback to the UI.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const archive = join(root, 'output/pdf/LCEDA-Native');
const control = join(root, 'lceda-mcp/control.mjs');
const call = (name, args = {}) => JSON.parse(execFileSync(process.execPath,
  [control, name, JSON.stringify(args)], {encoding:'utf8', windowsHide:true}));
function checked(file, digest) {
  const data = readFileSync(file);
  assert.equal(createHash('sha256').update(data).digest('hex'), digest, 'Checksum mismatch: ' + file);
  return data;
}

// The workspace archive uses fixed, comma-free English names.
const rows = readFileSync(join(archive, 'Manifest.csv'), 'utf8').trim().split(/\r?\n/).slice(1)
  .map(line => line.split(','));
function fromArchive(title, ext) {
  assert.match(title, /^[A-Za-z0-9 -]+$/);
  const stem = title.replaceAll(' ', '-');
  const path = stem + '/' + stem + '.' + ext;
  const hits = rows.filter(row => row[0] === title && row[5] === path);
  assert.equal(hits.length, 1, path);
  return checked(join(archive, path), hits[0][7]);
}

const capability = call('lceda_probe_exports');
const hits = [];
for (const [title,,, , , path] of rows) {
  if (!path.endsWith('.json')) continue;
  const doc = JSON.parse(fromArchive(title, 'json'));
  assert.equal(doc.title, title);
  for (const page of doc.schematics)
    if (page.dataStr.head.uuid === capability.uuid) hits.push({title, page});
}
assert.equal(hits.length, 1, 'Expected one archived page with the active UUID');
const [{title, page}] = hits;
const result = call('lceda_export_sheet', {expectDocument:capability.uuid});
const files = {};
for (const name of ['sheet.json', 'sheet.svg', 'nets.json', 'bom.json'])
  files[name] = checked(join(result.directory, name), result.sha256[name]);
const live = JSON.parse(files['sheet.json']);
const saved = page.dataStr;
const differences = {instanceIds:0, pinpart:0, flagIds:0, emptyColors:0};

// Only accept the exact positional differences observed in the two 6.5.61 serializers.
function compareRecord(value, original, index) {
  if (value === original) return;
  const fields = value.split('~'), old = original.split('~');
  if (fields[0] === 'LIB') {
    if (/^[a-f0-9]{16}$/.test(fields[10]) && old[10] === '') {
      fields[10] = '';
      differences.instanceIds++;
    }
    const parts = fields.join('~').split('#@$'), prior = original.split('#@$');
    for (let i=1; i<parts.length; i++) {
      const row = parts[i].split('~');
      if (row[0] === 'T' && ['P','N'].includes(row[1]) && row[17] === 'pinpart'
          && prior[i]?.split('~')[17] === '') {
        row[17] = '';
        parts[i] = row.join('~');
        differences.pinpart++;
      }
    }
    value = parts.join('#@$');
  } else if (fields[0] === 'F' && /^flag_gge\d+\^\^PL$/.test(fields[17])
             && /^flag_gge\d+\^\^PL$/.test(old[17]) && fields[17] !== old[17]) {
    fields[17] = old[17];
    value = fields.join('~');
    differences.flagIds++;
  }
  assert.ok(value === original, 'Unexplained shape difference at index ' + index);
}
const {shape, ...meta} = live;
const {shape:prior, ...previous} = saved;
if (JSON.stringify(meta.colors) === '{}' && JSON.stringify(previous.colors) === '[]') {
  meta.colors = [];
  differences.emptyColors++;
}
assert.deepEqual(meta, previous);
assert.equal(shape.length, prior.length);
shape.forEach((s,i) => compareRecord(s, prior[i], i));

// Project each whole-project Protel net onto the physical pins on this page.
const netlist = JSON.parse(files['nets.json']);
assert.equal(netlist.diagnostics.orphanPins, 0);
assert.deepEqual(netlist.diagnostics.nameConflicts, []);
const refs = new Set(shape.filter(s => s.startsWith('LIB~') && !s.includes('~frame_title'))
  .map(s => s.split('#@$').find(t => t.startsWith('T~P~')).split('~')[12]));
assert.equal(refs.size, result.components);
const native = fromArchive(title,'net').toString('utf8').replaceAll('\r','');
const groups = new Map();
for (const match of native.matchAll(/^\(\n([\s\S]*?)^\)/gm)) {
  const [label, ...pins] = match[1].trim().split('\n').map(v => v.trim());
  const local = pins.filter(p => refs.has(p.slice(0,p.lastIndexOf('-')))).sort();
  if (!local.length) continue;
  const key = JSON.stringify(local);
  assert.ok(!groups.has(key), 'Duplicate Protel group ' + label);
  groups.set(key, label);
}
for (const {name, pins} of netlist.nets) {
  const key = JSON.stringify(pins.map(p => p.designator + '-' + p.pinNumber).sort());
  assert.ok(groups.has(key), 'Unmatched pin group ' + key);
  if (name) assert.equal(groups.get(key), name);
  groups.delete(key);
}
assert.equal(groups.size, 0, 'Unmatched Protel nets on active page');
fromArchive(title, 'pdf'); // Checksum of the previously validated PDF only.
console.log(JSON.stringify({title, sheet:page.title, scope:result.scope, directory:result.directory,
  differences, shapes:result.shapes, components:refs.size, nets:result.nets,
  pins:netlist.diagnostics.totalPins, archiveChecksums:true, project:capability.project,
  dispatch:capability.dispatch, menuExecuted:capability.menuExecuted}, null, 2));
