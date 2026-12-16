import { regions, worldTransforms } from './pose.mjs';

// The CLI and offline player use the same rigid-region checks. Only declared contacts
// and pins establish artistic intent. Rectangles cannot prove that painted seams close.
function requireRule(value, message) {
  if (!value) throw new Error('Review guide: ' + message);
}

export function reviewRules(rig, clips, input = {}) {
  const hasBone = id => typeof id === 'string' && rig.bones.some(b => b.name === id);
  const point = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
  const finite = value => Number.isFinite(value) && value >= 0;
  const object = (o, fields) => o && typeof o === 'object' && !Array.isArray(o) &&
    Object.keys(o).every(k => fields.includes(k));
  requireRule(object(input, ['bounds', 'free', 'pins', 'contacts', 'seams', 'floor', 'swaps', 'separate', 'spacing']),
    'expected bounds, free, pins, seams, swaps, separate, spacing, floor or contacts.');
  const { bounds, free = [], pins = [], contacts = [], seams = [], swaps = [], separate = [], spacing = [], floor } = input;
  const range = p => point(p) && p[0] <= p[1];
  requireRule(Array.isArray(spacing) && spacing.length <= 256 && spacing.every(rule =>
    object(rule, ['clip', 'a', 'b', 'x', 'y']) && hasBone(rule.a) && hasBone(rule.b) && rule.a !== rule.b &&
    (rule.clip === null || (typeof rule.clip === 'string' && Object.hasOwn(clips, rule.clip))) &&
    (rule.x !== undefined || rule.y !== undefined) && (rule.x === undefined || range(rule.x)) &&
    (rule.y === undefined || range(rule.y))),
  'spacing requires a clip (null for setup), two different bones and ordered x or y ranges.');
  requireRule(Array.isArray(separate) && separate.length <= 64 && separate.every(pair => Array.isArray(pair) &&
    pair.length === 2 && pair[0] !== pair[1] && pair.every(s => rig.slots.some(r => r.name === s))),
  'separate requires pairs of distinct slots whose paint must never overlap.');
  requireRule(Array.isArray(swaps) && swaps.length <= 64 && swaps.every(pair => Array.isArray(pair) &&
    pair.length === 2 && pair[0] !== pair[1] && pair.every(s => rig.slots.some(r => r.name === s))),
  'swaps require pairs of distinct slots with complementary opacity.');
  if (floor !== undefined) requireRule(object(floor, ['slots', 'y', 'tolerance', 'levels']) && Number.isFinite(floor.y) &&
    finite(floor.tolerance) && Array.isArray(floor.slots) && floor.slots.length && floor.slots.length <= 128 &&
    floor.slots.every(s => rig.slots.some(r => r.name === s)) && (floor.levels === undefined ||
      (object(floor.levels, floor.slots) && Object.values(floor.levels).every(Number.isFinite))),
  'floor requires slots, y, a nonnegative tolerance and optional per-slot levels.');
  requireRule(bounds === undefined || (Array.isArray(bounds) && bounds.length === 4 &&
    bounds.every(Number.isFinite) && bounds[0] < bounds[2] && bounds[1] < bounds[3]),
  'bounds must be [left, bottom, right, top] in world coordinates.');
  requireRule(Array.isArray(free) && free.every(hasBone), 'free must name existing bones.');
  requireRule(Array.isArray(pins) && pins.length <= 256, 'use at most 256 pins.');
  for (const p of pins) {
    requireRule(object(p, ['bone', 'slot', 'point', 'target', 'to', 'tolerance']) &&
      ((hasBone(p.bone) && p.slot === undefined && p.target !== p.bone) ||
       (p.bone === undefined && rig.slots.some(s => s.name === p.slot))) &&
      hasBone(p.target) && point(p.point) && point(p.to) && finite(p.tolerance),
    'pins require a bone or slot, target bone, local point and to offsets and a nonnegative tolerance.');
  }
  requireRule(Array.isArray(contacts) && contacts.length <= 1024, 'use at most 1024 contact windows.');
  for (const c of contacts) {
    requireRule(object(c, ['clip', 'bone', 'point', 'from', 'to', 'speed', 'floor', 'tolerance']) &&
      typeof c.clip === 'string' && Object.hasOwn(clips, c.clip) && hasBone(c.bone) && point(c.point) &&
      finite(c.from) && finite(c.to) && c.from < c.to && c.to <= clips[c.clip].duration &&
      Number.isFinite(c.floor) && (c.speed === undefined || Number.isFinite(c.speed)) && finite(c.tolerance),
    'contacts require a clip, bone, local point, valid time window, floor and nonnegative tolerance.');
  }
  requireRule(Array.isArray(seams) && seams.length <= 128, 'use at most 128 seams.');
  for (const seam of seams) {
    requireRule(object(seam, ['a', 'b', 'bone', 'radius']) && [seam.a, seam.b].every(s => rig.slots.some(r => r.name === s)) &&
      seam.a !== seam.b && hasBone(seam.bone) && finite(seam.radius) && seam.radius >= 1 && seam.radius <= 1024,
    'seams require slots a and b, a joint bone and a radius from 1 to 1024 px.');
  }
  return { bounds, free, pins, contacts, seams, swaps, separate, spacing, floor };
}

function anchor(bone, [x, y]) {
  return { x: bone.x + x * bone.cos - y * bone.sin, y: bone.y + x * bone.sin + y * bone.cos };
}

function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

// Separating axes of two oriented regions. A positive gap guarantees separation.
function gap(a, b) {
  const dx = a.cx - b.cx, dy = a.cy - b.cy;
  const cos = Math.abs(a.cos * b.cos + a.sin * b.sin);
  const sin = Math.abs(a.cos * b.sin - a.sin * b.cos);
  return Math.max(
    Math.abs(dx * a.cos + dy * a.sin) - (a.width + b.width * cos + b.height * sin) / 2,
    Math.abs(dy * a.cos - dx * a.sin) - (a.height + b.height * cos + b.width * sin) / 2,
    Math.abs(dx * b.cos + dy * b.sin) - (b.width + a.width * cos + a.height * sin) / 2,
    Math.abs(dy * b.cos - dx * b.sin) - (b.height + a.height * cos + a.width * sin) / 2);
}

function sampleTimes(clip, tracks, fps, contacts) {
  if (!clip) return [0];
  const count = Math.ceil(clip.duration * fps * 2);
  requireRule(count > 0 && count <= 24000, 'split long clips before review (12,000 authored frames maximum per clip).');
  // Keep authored times and explicit contacts exact. Merge numerical duplicates
  // where half-frame samples use a different floating-point expression.
  const times = new Map();
  const add = time => times.set(Math.round(time * 1e10), time);
  for (let i = 1; i < count; i++) add(i / (fps * 2));
  for (const track of tracks) {
    for (const keys of [track.rotate, track.translate, track.alpha]) {
      if (!keys) continue;
      for (let i = 0; i < keys.length; i++) {
        add(keys[i].time);
        if (i) add((keys[i - 1].time + keys[i].time) / 2);
        requireRule(times.size <= 60000, 'too many distinct keys. Split this clip for review.');
      }
    }
  }
  for (const c of contacts) {
    add(c.from);
    add((c.from + c.to) / 2);
    add(c.to);
  }
  add(0);
  add(clip.duration);
  // Two contacts may start a few floating-point units apart after retiming.
  // Each window needs its own exact start or its travel baseline is undefined.
  const exact = new Set(times.values());
  for (const c of contacts) {
    exact.add(c.from);
    exact.add(c.to);
  }
  return [...exact].sort((a, b) => a - b);
}

const precision = n => Number(n.toFixed(6));
export function inspectMotion(rig, clips, input, samplePaint) {
  const rules = reviewRules(rig, clips, input);
  const rest = worldTransforms(rig, null, 0), setup = regions(rig, rest);
  const visible = setup.filter(r => r.alpha > 0);
  const height = Math.max(1, Math.max(...visible.map(r => r.top)) - Math.min(...visible.map(r => r.bottom)));
  const swaps = rules.swaps.map(pair => pair.map(s => rig.slots.findIndex(r => r.name === s)));
  const tolerance = Math.max(1, height * .015);
  const worst = new Map(), scans = [];
  let work = 0;
  function flag(round, code, clip, bone, time, value, limit, unit = 'px') {
    if (value <= limit + 1e-6) return;
    const id = JSON.stringify([clip, code, bone]);
    if (worst.has(id) && worst.get(id).value - worst.get(id).limit >= value - limit) return;
    worst.set(id, { round, code, clip, bone, time: precision(time), frame: Math.round(time * rig.skeleton.fps),
      value: precision(value), limit: precision(limit), unit });
  }

  const links = [];
  for (const bone of rig.bones) {
    if (!bone.parent || rules.free.includes(bone.name)) continue;
    const attached = rig.slots.flatMap((slot, i) => slot.bone === bone.name ? [i] : []);
    const parents = rig.slots.flatMap((slot, i) => slot.bone === bone.parent ? [i] : []);
    // An offset prop can be intentional. Check a pivot only when all its drawings miss.
    if (attached.length && bone.parent !== 'root') {
      const pivot = rest.get(bone.name);
      const offsets = attached.map(i => {
        const r = setup[i];
        return Math.hypot(Math.max(0, r.left - pivot.x, pivot.x - r.right),
          Math.max(0, r.bottom - pivot.y, pivot.y - r.top));
      });
      flag(1, 'pivot-outside', null, bone.name, 0, Math.min(...offsets), tolerance * 3);
    }
    const adjacent = attached.flatMap(i => parents.filter(j => gap(setup[i], setup[j]) <= tolerance).map(j => [i, j]));
    links.push({ bone, adjacent });
  }

  for (const id of [null, ...Object.keys(clips)]) {
    const clip = id && clips[id], anim = id && rig.animations[id];
    const tracks = id ? [...Object.values(anim.bones), ...Object.values(anim.slots ?? {})] : [];
    const contacts = rules.contacts.filter(c => c.clip === id);
    const spacing = rules.spacing.filter(rule => rule.clip === id);
    const starts = new Map();
    const times = sampleTimes(clip, tracks, rig.skeleton.fps, contacts);
    work += times.length * (rig.bones.length + rig.slots.length + rules.pins.length + swaps.length + contacts.length + spacing.length +
      20 * (rules.seams.length + rules.separate.length) +
      links.reduce((n, link) => n + link.adjacent.length, 0));
    requireRule(work <= 12_000_000, 'split this project into smaller review bundles.');
    let first, firstLayers, previous, previousTime = 0, largest = -1, fastest = -1;
    const scan = { clip: id, samples: times.length, duration: clip?.duration ?? 0, extremeAt: 0, fastestAt: 0 };
    for (const time of times) {
      const world = worldTransforms(rig, id, time), layers = regions(rig, world, id, time);
      first ??= world;
      firstLayers ??= layers;
      // Signed distances distinguish a staggered stance from swapped legs
      // even when both feet are perfectly stationary on their own tracks.
      for (const rule of spacing) {
        const a = world.get(rule.a), b = world.get(rule.b);
        for (const axis of ['x', 'y']) {
          if (!rule[axis]) continue;
          const [min, max] = rule[axis], delta = b[axis] - a[axis];
          flag(1, 'pose-spacing-' + axis, id, rule.a + '/' + rule.b, time,
            Math.max(min - delta, delta - max), 0);
        }
      }
      for (const [a, b] of swaps) {
        flag(1, 'slot-visibility', id, layers[a].id + '/' + layers[b].id, time,
          Math.abs(1 - layers[a].alpha - layers[b].alpha), .01, 'alpha');
      }
      if (samplePaint) for (const issue of samplePaint(layers, world)) {
        flag(issue.round, issue.code, id, issue.part, time, issue.value, issue.limit, issue.unit);
      }
      for (const { bone, adjacent } of links) {
        const current = world.get(bone.name), parent = world.get(bone.parent);
        if (bone.parent !== 'root') {
          const socket = anchor(parent, [bone.x ?? 0, bone.y ?? 0]);
          flag(1, 'joint-drift', id, bone.name, time, distance(current, socket), tolerance * 2);
        }
        if (adjacent.length) {
          let nearest = Infinity;
          for (const [i, j] of adjacent) if (layers[i].alpha > 0 && layers[j].alpha > 0) {
            nearest = Math.min(nearest, gap(layers[i], layers[j]));
          }
          if (nearest < Infinity) flag(1, 'part-gap', id, bone.name, time, nearest, tolerance);
        }
      }
      for (const pin of rules.pins) {
        const layer = pin.slot && layers.find(r => r.id === pin.slot);
        const source = layer ? { x: layer.cx, y: layer.cy, cos: layer.cos, sin: layer.sin } : world.get(pin.bone);
        const p = anchor(source, pin.point), q = anchor(world.get(pin.target), pin.to);
        flag(1, 'pin-miss', id, pin.slot ?? pin.bone, time, distance(p, q), pin.tolerance);
      }
      for (const [name, bone] of world) {
        const change = distance(bone, rest.get(name));
        if (change > largest) { largest = change; scan.extremeAt = precision(time); }
        if (previous) {
          const last = previous.get(name);
          // Measure speed per second regardless of key density.
          const dt = time - previousTime;
          if (dt > 1e-8) {
            const travel = distance(last, bone) / dt;
            const turn = Math.abs(last.angle - bone.angle) * 180 / Math.PI / dt;
            if (travel > fastest) { fastest = travel; scan.fastestAt = precision(time); }
            flag(2, 'position-pop', id, name, time, travel, height * 8, 'px/s');
            flag(2, 'rotation-pop', id, name, time, turn, 2700, 'deg/s');
          }
        }
        if (clip?.loop && time === clip.duration) {
          const start = first.get(name);
          flag(2, 'loop-position', id, name, time, distance(start, bone), .01);
          flag(2, 'loop-angle', id, name, time, Math.abs(start.angle - bone.angle) * 180 / Math.PI, .01, 'deg');
        }
      }
      for (const c of contacts) {
        if (time < c.from || time > c.to) continue;
        const p = anchor(world.get(c.bone), c.point);
        if (time === c.from) starts.set(c, p.x);
        const speed = c.speed ?? clip.groundSpeed ?? 0;
        flag(3, 'foot-slide', id, c.bone, time, Math.abs(p.x + (time - c.from) * speed - starts.get(c)), c.tolerance);
        flag(3, 'floor-miss', id, c.bone, time, Math.abs(p.y - c.floor), c.tolerance);
      }
      const s = rig.skeleton;
      for (const [i, r] of layers.entries()) {
        if (clip?.loop && time === clip.duration) {
          flag(2, 'loop-opacity', id, r.id, time, Math.abs(firstLayers[i].alpha - r.alpha), .001, 'alpha');
        }
        if (!r.alpha) continue;
        const bone = rig.slots[i].bone;
        if (rules.bounds) {
          const [l, b, right, t] = rules.bounds;
          flag(3, 'outside-bounds', id, bone, time, Math.max(l - r.left, r.right - right, b - r.bottom, r.top - t), 0);
        } else {
          flag(3, 'off-canvas', id, bone, time,
            Math.max(s.x - r.right, r.left - s.x - s.width, s.y - r.top, r.bottom - s.y - s.height), 0);
        }
      }
      previous = world;
      previousTime = time;
    }
    scans.push(scan);
  }
  const issues = [...worst.values()].sort((a, b) => a.round - b.round || a.time - b.time);
  return { scans, issues, pins: rules.pins.length, contacts: rules.contacts.length, spacing: rules.spacing.length,
    seams: samplePaint ? rules.seams.length : 0, separate: samplePaint ? rules.separate.length : 0,
    paintedFloor: samplePaint ? rules.floor?.slots ?? [] : [],
    explicitBounds: !!rules.bounds,
    samples: scans.reduce((n, item) => n + item.samples, 0) };
}
