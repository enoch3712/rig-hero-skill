#!/usr/bin/env node
// Rebuild the demo's compact side-view timing tracks from the public CMU ASF/AMC
// files. See examples/README.md for the source, acknowledgement and frame ranges.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from '../skills/spine-hero/scripts/lib/core.mjs';

const root = process.argv[2];
check(root, 'Supply a directory containing 07.asf, 07_01.amc, 09.asf and 09_01.amc.');
const load = name => readFileSync(join(root, name), 'utf8').replaceAll('\r', '');
const rows = src => src.trim().split('\n').map(l => l.trim().split(/\s+/));
const mul = (a, b) => a.map(row => b[0].map((_, c) => row.reduce((sum, x, i) => sum + x * b[i][c], 0)));
const transpose = a => a[0].map((_, j) => a.map(row => row[j]));

function rotate(angles) {
  const { cos: c, sin: s } = Math;
  const [x, y, z] = angles.map(a => a * Math.PI / 180);
  return mul(mul([[c(z), -s(z), 0], [s(z), c(z), 0], [0, 0, 1]],
    [[c(y), 0, s(y)], [0, 1, 0], [-s(y), 0, c(y)]]),
  [[1, 0, 0], [0, c(x), -s(x)], [0, s(x), c(x)]]);
}

function joints(id) {
  const text = load(id + '.asf'), bones = {};
  let current;
  for (const [k, ...a] of rows(text.split(':bonedata')[1].split(':hierarchy')[0])) {
    if (k === 'name') current = bones[a[0]] = {};
    if (k === 'axis') current.axis = rotate(a.slice(0, 3).map(Number));
    if (k === 'direction') current.dir = a.map(Number);
    if (k === 'length') current.length = +a[0];
    if (k === 'dof') current.dof = a;
  }
  for (const [parent, ...children] of rows(text.split(':hierarchy')[1])) {
    for (const child of children) bones[child].parent = parent;
  }
  return bones;
}

function track(id, start, end) {
  const bones = joints(id), keys = [];
  let frame;
  for (const [k, ...values] of rows(load(id + '_01.amc'))) {
    if (/^\d+$/.test(k)) { frame = {}; keys.push(frame); }
    else if (frame) frame[k] = values.map(Number);
  }
  const names = ['root', 'thorax', 'head', ...['r', 'l'].flatMap(s =>
    ['hipjoint', 'femur', 'tibia', 'toes', 'clavicle', 'humerus', 'radius'].map(j => s + j))];
  const frames = [];
  for (let i = start; i < end; i += 4) {
    const m = keys[i];
    const points = { root: m.root.slice(0, 3) }, rs = { root: rotate(m.root.slice(3)) };
    for (const [joint, b] of Object.entries(bones)) {
      const vals = ['rx', 'ry', 'rz'].map(k => m[joint]?.[b.dof?.indexOf(k)] ?? 0);
      const local = mul(mul(b.axis, rotate(vals)), transpose(b.axis));
      const world = rs[joint] = mul(rs[b.parent], local);
      points[joint] = mul(world, b.dir.map(x => [x * b.length])).map((v, j) => points[b.parent][j] + v[0]);
    }
    frames.push(names.map(key => [+(points[key][2] - points.root[2]).toFixed(3), +points[key][1].toFixed(3)]));
  }
  return { source: 'CMU ' + id + '_01', start, end, rate: 120, fps: 30, names, frames };
}

const output = fileURLToPath(new URL('../skills/spine-hero/assets/demo/capture.json', import.meta.url));
writeFileSync(output, JSON.stringify({ walk: track('07', 124, 256), run: track('09', 42, 130) }) + '\n');
