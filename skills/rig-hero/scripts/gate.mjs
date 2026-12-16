#!/usr/bin/env node
/**
 * Deterministic gate for one captured clip of a skeletal hero.
 *
 *   node gate.mjs <metrics.json> [--kind idle|walk|run|move] [--limits <file>]
 *
 * Reads the metrics.json your capture step wrote (the contract is in ../references/gate.md), applies the limits in
 * gate-limits.json (per-kind defaults, overridable per hero in "heroes": {"<id>": {"<kind>": {...}}}), writes gate.json
 * beside the metrics ({pass, kind, hero, checks: [{id, value, limit, pass, note}]}), prints one line, and exits 0 on pass,
 * 1 on fail, 2 on bad usage. --kind defaults to the metrics' clip name. Plain Node (18 or later), no dependencies.
 * A missing field fails its check ("metric missing"); a missing `torch` fails the seam check of an idle or a rig move;
 * only a missing `pictureBox` skips its check.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** limit shapes: {max}, {min}, {min,max}, {equals} */
function within(value, lim) {
  if (!Number.isFinite(value) || value < 0) return false;
  if ('equals' in lim) return value === lim.equals;
  return (lim.min === undefined || value >= lim.min) && (lim.max === undefined || value <= lim.max);
}
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
function extreme(values, op) {
  if (!values.length || values.some(v => !Number.isFinite(v) || v < 0)) return null;
  return values.reduce((a, b) => op(a, b));
}

/** Merge defaults for a kind with a hero's overrides (one level deep per check id). */
export function resolveLimits(limits, kind, hero) {
  const base = Object.hasOwn(limits.kinds ?? {}, kind) ? limits.kinds[kind] : {};
  const over = Object.hasOwn(limits.heroes ?? {}, hero) ? limits.heroes[hero]?.[kind] ?? {} : {};
  const out = { ...base };
  for (const [id, v] of Object.entries(over)) out[id] = v === null ? null : { ...(base[id] ?? {}), ...v };
  return out;
}

/** Runs every check of `kind` against `metrics`. Returns { pass, kind, hero, checks }. */
export function gate(metrics, kind, limits) {
  if (!['idle', 'walk', 'run', 'move'].includes(kind) || !limits?.kinds?.[kind])
    throw new Error("no limits for kind '" + kind + "'");
  if (typeof metrics?.char !== 'string' || !metrics.char.trim() || typeof metrics.clip !== 'string' || !metrics.clip.trim())
    throw new Error('metrics need nonempty char and clip names');
  const lim = resolveLimits(limits, kind, metrics.char);
  for (const [id, l] of Object.entries(lim)) {
    if (l === null) continue;
    const keys = Object.keys(l);
    if (!keys.length || keys.some(k => !['equals', 'min', 'max'].includes(k) || !Number.isFinite(l[k])) ||
        (keys.includes('equals') && keys.length > 1) || l.min > l.max)
      throw new Error('invalid limit for ' + id);
  }
  const checks = [];
  const add = (id, value, note = '') => {
    const l = lim[id];
    if (l === null || l === undefined) return;   // no limit, or switched off for this hero
    checks.push({ id, value, limit: l, pass: within(value, l), note: value === null ? `${note} (metric missing)`.trim() : note });
  };
  const soles = Object.entries(metrics.soles ?? {});
  const loco = metrics.locomotion;
  // a lit capture's seam can be light flicker: only an unlit capture's seam says anything about the loop. A capture that
  // does not say which it was ('torch' missing) fails the seam check, so a forgotten field never skips it silently.
  const seam = note => {
    if (metrics.torch === 'off') add('seamMeanAbsDiff', num(metrics.seam?.meanAbsDiff), note);
    else if ((typeof metrics.torch !== 'string' || !metrics.torch.trim()) && lim.seamMeanAbsDiff)
      checks.push({ id: 'seamMeanAbsDiff', value: null, limit: lim.seamMeanAbsDiff, pass: false, note: 'torch missing: capture unlit and set torch "off" (a lit capture names its light)' });
  };

  add('errors', Array.isArray(metrics.errors) ? metrics.errors.length : null, 'runtime errors during capture');
  if (kind === 'idle') {
    seam('unlit last frame against first');
    add('soleDriftPx', extreme(soles.map(([, s]) => s?.maxDriftPx), Math.max), 'max over soles of drift from first position');
    add('chestBobPx', num(metrics.chestBobPx), 'chest bone y range');
    add('headAngleRangeDeg', num(metrics.headAngleRangeDeg), 'head bone world rotation range');
    add('framePopMeanAbsDiff', num(metrics.frameToFrame?.maxMeanAbsDiff), 'largest frame-to-frame change over the figure (0-255)');
    const f = metrics.frameToFrame;   // a pop is one step far bigger than the clip's usual step
    add('framePopRatio', num(f?.meanMeanAbsDiff) > 0 && num(f?.maxMeanAbsDiff) !== null ? +(f.maxMeanAbsDiff / f.meanMeanAbsDiff).toFixed(3) : null, 'largest frame step / mean frame step');
  } else if (kind === 'move') {
    // a move starts and ends in the idle's rest pose, so its last frame must match its first; no locomotion block.
    // A held move (key drawings cut between) opens on its wind-up drawing and may leave effects in the air, so its
    // first and last frames are not the same pose: errors, holes and the box only.
    if (metrics.held !== true) seam('unlit last frame against first: back at rest');
  } else {
    if (!loco) {
      checks.push({ id: 'locomotion', value: null, limit: 'present', pass: false, note: 'metrics have no locomotion block (capture a walk/run clip)' });
    } else {
      add('slidePxMax', num(loco.slidePx?.max), 'max planted-sole travel in world x over contacts');
      add('groundSpeedRatio', num(loco.groundSpeed?.ratio), 'world travel per second / the clip\'s declared groundSpeed');
      add('stanceSymmetry', num(loco.stanceSymmetry), 'mean contact duration of sole 1 / sole 2');
      const ff = Object.entries(loco.footfallsPerLoop ?? {});
      add('footfallsPerLoopMin', extreme(ff.map(([, v]) => v), Math.min), ff.map(([n, v]) => `${n} ${v}`).join(', '));
      add('chestBobPx', num(loco.chestBobPx), 'chest bone y range over the analysed strides');
    }
  }
  add('holeMaxAreaPx', num(metrics.holes?.maxAreaPx), 'largest background region enclosed by the figure');
  add('holeThinMaxAreaPx', num(metrics.holes?.maxThinAreaPx), 'largest enclosed background that is a crack (outside every 5x5 square inside the hole)');
  // if the lit figure is rendered as one picture the size of the hero's box, whatever a pose draws outside the box is
  // cut off there (a raised weapon sliced flat). A capture without the measure is not gated on it.
  const box = metrics.pictureBox;
  if (box !== undefined) add('boxOverflowUnits', num(box?.overflowUnits), box?.overflowUnits > 0 ? `drawn past the box's ${box.side} at frame ${box.frame}: the lit picture cuts it off there (widen the box)` : 'box overflow');
  if (!checks.length) throw new Error('no active checks for ' + kind);
  return { pass: checks.every(c => c.pass), kind, hero: metrics.char, checks };
}

function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { kind: { type: 'string' }, limits: { type: 'string' } } });
  if (positionals.length !== 1) throw new Error('usage: gate.mjs <metrics.json> [--kind idle|walk|run|move] [--limits <file>]');
  const [file] = positionals;
  // an unreadable or broken file is a usage error (exit 2), never a crash that a caller could read as a failed gate (1)
  const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.error(`cannot read ${f}: ${e.message}`); process.exit(2); } };
  const metrics = readJson(file);
  const limits = readJson(values.limits ?? path.join(HERE, 'gate-limits.json'));
  // --kind defaults to the clip's name when that is a kind (idle, walk, run); any other clip is a move
  const kind = values.kind ?? (['idle', 'walk', 'run'].includes(metrics?.clip) ? metrics.clip : 'move');
  const result = gate(metrics, kind, limits);
  fs.writeFileSync(path.join(path.dirname(path.resolve(file)), 'gate.json'), JSON.stringify(result, null, 1) + '\n');
  const bad = result.checks.filter(c => !c.pass);
  console.log(`${result.pass ? 'PASS' : 'FAIL'} ${metrics.char} ${kind}: ${result.checks.length - bad.length}/${result.checks.length} checks` +
    (bad.length ? ` | ${bad.map(c => `${c.id}=${c.value} (limit ${JSON.stringify(c.limit)})`).join('; ')}` : ''));
  process.exit(result.pass ? 0 : 1);
}

// run as a command (also through a symlinked skill folder: compare real paths)
const real = p => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 2; }
}
