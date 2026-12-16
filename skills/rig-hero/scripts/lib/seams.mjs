import { check } from './core.mjs';
import { pixels } from './media.mjs';
import { reviewRules } from './inspect-motion.mjs';

function covers(layer, bytes, x, y) {
  const dx = x - layer.cx, dy = y - layer.cy;
  const u = Math.floor(layer.width / 2 + dx * layer.cos + dy * layer.sin);
  const v = Math.floor(layer.height / 2 + dx * layer.sin - dy * layer.cos);
  return u >= 0 && u < layer.width && v >= 0 && v < layer.height &&
    bytes[(v * layer.width + u) * 4 + 3] >= 128;
}

// Sample concentric rings from the joint outward. Require actual opaque paint
// from both parts at a common world point. Gaps smaller than the grid need eyes.
function overlaps(a, b, parent, child, joint, radius) {
  const step = Math.max(1, radius / 24);
  for (let r = 0; r <= 24 && r * step <= radius; r++) {
    for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v += (Math.abs(u) === r ? 1 : 2 * r)) {
      if ((u * u + v * v) * step * step > radius * radius) continue;
      const x = joint.x + u * step, y = joint.y + v * step;
      if (covers(a, parent, x, y) && covers(b, child, x, y)) return true;
    }
  }
  return false;
}

// Only check pairs that the artist expects to stay distinct. Cap the sampling
// grid in their intersecting world bounds so a large transparent border is cheap.
function collision(a, b, first, second) {
  if (a.alpha < .5 || b.alpha < .5) return false;
  const left = Math.max(a.left, b.left), right = Math.min(a.right, b.right);
  const low = Math.max(a.bottom, b.bottom), high = Math.min(a.top, b.top);
  if (left >= right || low >= high) return false;
  const dx = Math.max(1, (right - left) / 48), dy = Math.max(1, (high - low) / 48);
  for (let x = left + dx / 2; x < right; x += dx) {
    for (let y = low + dy / 2; y < high; y += dy) {
      if (covers(a, first, x, y) && covers(b, second, x, y)) return true;
    }
  }
  return false;
}

// In each image column only the top or bottom painted pixel can be lowest
// after rotation. Keeping both extrema also covers inverted parts.
function outline({ width, height }, bytes) {
  const points = [];
  for (let u = 0; u < width; u++) {
    let first = -1, last;
    for (let v = 0; v < height; v++) if (bytes[(v * width + u) * 4 + 3] >= 128) {
      if (first < 0) first = v;
      last = v;
    }
    if (first >= 0) points.push(u + .5 - width / 2, height / 2 - first - .5, height / 2 - last - .5);
  }
  check(points.length, 'A floor slot has no half-opaque pixels.');
  return points;
}

export function paintSampler(rig, clips, input, file) {
  const { seams, separate, floor } = reviewRules(rig, clips, input);
  if (!seams.length && !floor && !separate.length) return;
  const decoded = new Map();
  let total = 0;
  function region(name) {
    const index = rig.slots.findIndex(slot => slot.name === name);
    if (!decoded.has(name)) {
      const { width, height } = rig.skins[0].attachments[name][rig.slots[index].attachment];
      total += width * height;
      check(total <= 96 * 1024 * 1024, 'Seams exceed the decoded texture budget.');
      decoded.set(name, pixels(file(name), { width, height, ext: 'png' }));
    }
    return { index, bytes: decoded.get(name) };
  }
  const pairs = seams.map(rule => ({ rule, a: region(rule.a), b: region(rule.b) }));
  const exclusions = separate.map(pair => pair.map(region));
  const soles = (floor?.slots ?? []).map(name => {
    const { index, bytes } = region(name);
    const level = floor.levels && Object.hasOwn(floor.levels, name) ? floor.levels[name] : floor.y;
    return { index, level, points: outline(rig.skins[0].attachments[name][rig.slots[index].attachment], bytes) };
  });
  return (layers, world) => {
    const failures = [];
    for (const [a,b] of exclusions) {
      const first = layers[a.index], second = layers[b.index];
      if (collision(first, second, a.bytes, b.bytes)) failures.push({ round: 1, code: 'paint-overlap',
        part: first.id + '/' + second.id, value: 1, limit: 0, unit: 'unexpected overlap' });
    }
    for (const { rule, a, b } of pairs) {
      if (layers[a.index].alpha === 0 || layers[b.index].alpha === 0) continue;
      if (!overlaps(layers[a.index], layers[b.index], a.bytes, b.bytes, world.get(rule.bone), rule.radius)) {
        failures.push({ round: 1, code: 'open-seam', part: rule.a + '/' + rule.b,
          value: 1, limit: 0, unit: 'missing overlap' });
      }
    }
    for (const { index, points, level } of soles) {
      if (layers[index].alpha === 0) continue;
      const { id, cy, cos, sin } = layers[index];
      let minimum = Infinity;
      for (let k = 0; k < points.length; k += 3) {
        const y = cy + points[k] * sin + points[k + (cos >= 0 ? 2 : 1)] * cos;
        minimum = Math.min(minimum, y);
      }
      if (level - minimum > floor.tolerance) failures.push({ round: 3, code: 'below-floor', part: id,
        value: level - minimum, limit: floor.tolerance, unit: 'px' });
    }
    return failures;
  };
}
