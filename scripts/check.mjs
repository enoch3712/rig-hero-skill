#!/usr/bin/env node
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKILLS, VERSION } from '../skills/rig-hero/scripts/lib/core.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const file = path => readFileSync(join(root, path), 'utf8');
const read = path => JSON.parse(file(path));

const pkg = read('package.json');
const plugin = read('plugin.json');
assert.equal(pkg.version, VERSION);
assert.equal(pkg.license, 'MIT');
assert.equal(pkg.bin['rig-hero'], 'skills/rig-hero/scripts/hero.mjs');
assert.ok(file(pkg.bin['rig-hero']).startsWith('#!/usr/bin/env node'));
assert.match(file('README.md'), new RegExp('rig-hero-skill#v' + VERSION + ' init'));
for (const path of ['plugin.json', '.claude-plugin/plugin.json', '.cursor-plugin/plugin.json']) {
  const manifest = read(path);
  assert.equal(manifest.name, 'rig-hero');
  assert.equal(manifest.version, VERSION);
  assert.equal(manifest.description, plugin.description);
  assert.equal(manifest.license, 'MIT');
}
for (const path of ['.agents/plugins/marketplace.json', '.claude-plugin/marketplace.json', '.cursor-plugin/marketplace.json']) {
  const market = read(path);
  assert.equal(market.name, pkg.name);
  assert.equal(market.plugins.length, 1);
  const [entry] = market.plugins;
  assert.equal(entry.name, plugin.name);
  assert.equal(entry.source.path ?? entry.source, './');
  if (entry.version) assert.equal(entry.version, VERSION);
}

const actual = readdirSync(join(root, 'skills'), { withFileTypes: true })
  .filter(e => e.isDirectory()).map(e => e.name).sort();
assert.deepEqual(actual, [...SKILLS].sort());
for (const id of SKILLS) {
  const text = file('skills/' + id + '/SKILL.md');
  const metadata = file('skills/' + id + '/agents/openai.yaml');
  assert.ok(text.startsWith('---\nname: ' + id + '\ndescription: '), id + ' is missing skill metadata');
  assert.match(text, /license: MIT\n---/);
  assert.match(metadata, /short_description: "[^"]{25,64}"/);
  assert.ok(metadata.includes('$' + id), 'Wrong invocation in ' + id);
}

const docs = ['AGENTS.md', 'README.md', 'examples/README.md'];
const demoDir = 'skills/rig-hero/assets/demo';
const art = read(demoDir + '/regions.json');
const allowed = new Set(['helmet.jpg', 'courier.jpg', 'reference-run.mp4', 'gesture.mp4', 'gesture-0.jpg', 'gesture-1.jpg']);
for (const skin of ['mannequin', 'armor', 'prop']) {
  for (const part of Object.keys(art[skin])) allowed.add(skin + '-' + part + '.png');
}
assert.equal(allowed.size, 27);
for (const name of allowed) assert.ok(existsSync(join(root, demoDir, name)), 'Missing player media ' + name);
function visit(path) {
  for (const entry of readdirSync(join(root, path), { withFileTypes: true })) {
    const child = join(path, entry.name);
    assert.ok(!entry.isSymbolicLink(), 'Unexpected symlink in ' + child);
    if (entry.isDirectory()) visit(child);
    else {
      if (resolve(root, path) !== resolve(root, demoDir) || !allowed.has(entry.name)) {
        assert.match(entry.name, /\.(md|mjs|json|yaml|sh)$/, 'Unexpected release asset ' + child);
      }
      if (entry.name.endsWith('.md')) docs.push(child);
      if (entry.name.endsWith('.json')) read(child);
    }
  }
}
visit('docs');
visit('skills');
let links = 0;
for (const path of docs) {
  const text = file(path);
  for (const [, url] of text.matchAll(/\[[^\]\n]*\]\(([^)\n]+)\)/g)) {
    if (/^(https?:|#)/.test(url)) continue;
    const dest = resolve(root, dirname(path), url.split('#')[0]);
    assert.ok(!relative(root, dest).startsWith('..') && existsSync(dest), 'Broken link in ' + path + ' → ' + url);
    links++;
  }
}
console.log('Rig Hero ' + VERSION + ' · ' + SKILLS.length + ' skills, 3 manifests, 3 marketplaces, ' + links + ' local links checked.');
