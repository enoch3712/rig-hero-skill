import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { check, integer, json, list, name, publish, read, sha256, write } from './core.mjs';
import { reference } from './bank.mjs';
import { loadBundle } from './bundle.mjs';
import { attach, reusablePNG } from './equip.mjs';
import { inspectMotion } from './inspect-motion.mjs';
import { encodePng, inspect, pixels } from './media.mjs';
import { page } from './rig.mjs';
import { worldTransforms } from './pose.mjs';

const fields = (item, allowed) => item && typeof item === 'object' && !Array.isArray(item) &&
  Object.keys(item).every(k => allowed.includes(k));
const round = v => +v.toFixed(5);
const nearest = (degree, previous) => degree + 360 * Math.round((previous - degree) / 360);

function motionSource(ws, id) {
  const ref = reference(ws, name(id, 'Motion reference'));
  check(ref.role === 'motion' && ref.media.type === 'video', 'Select a banked motion video.');
  check(ref.rights !== 'review-only', 'Use an owned or licensed clip to create new motion. Review-only clips support comparison.');
  const media = inspect(ref.file);
  check(media.sha256 === ref.media.sha256, 'Video changed after import.');
  return { ...ref, media };
}

// Give the agent a reproducible set of native-size views and an editable guide.
// Empty marks are deliberately invalid so missing observations cannot become keys.
export function trace(ws, id, options) {
  const clip = name(options.name, 'Trace name');
  const ref = motionSource(ws, options.ref);
  const { rig, clips, fingerprint } = loadBundle(ws, id);
  check(!Object.hasOwn(clips, clip), 'Choose a new clip name.');
  const fps = Number(options.fps);
  check(Number.isFinite(fps) && fps >= 1 && fps <= 240, 'Use 1–240 samples per second.');
  const chain = list(options.chain).map(key => rig.bones.find(b => b.name === key));
  check(chain.length && chain.length <= 128 && chain.every((bone, i) => bone && (!i || bone.parent === chain[i - 1].name)),
    'Use --chain with existing consecutive bones in parent-to-child order.');
  const at = list(options.at).map(v => integer(v, 0, 144000, 'Source frame'));
  const { width, height, seconds } = ref.media;
  check(at.length >= 2 && at.length <= 128 && at.every((f, i) => f / fps < seconds && (!i || f > at[i - 1])),
    'Mark 2–128 increasing frame numbers inside the video.');
  check(at.length * width * height <= 96 * 1024 * 1024, 'Over 96 megapixels of source frames. Mark a smaller set per trace.');
  const bindings = chain.map((b, i) => {
    const child = chain[i + 1];
    const axis = child && (child.x || child.y) ? round(Math.atan2(child.y ?? 0, child.x ?? 0) * 180 / Math.PI) : -90;
    return { bone: b.name, from: i, to: i + 1, axis };
  });
  const frames = at.map(f => [f, ...Array.from({ length: chain.length + 1 }, () => [null, null])]);
  const directory = ws.path('traces', id, clip);
  return publish(directory, stage => {
    const samples = at.map(frame => {
      const file = 'frame-' + String(frame).padStart(6, '0') + '.png';
      const rgba = pixels(ref.file, ref.media, { phase: frame / fps / seconds });
      const bytes = encodePng(rgba, width, height);
      write(join(stage, file), bytes);
      return { frame, seconds: frame / fps, file, sha256: sha256(bytes) };
    });
    check(sha256(readFileSync(ref.file)) === ref.media.sha256, 'Reference changed during extraction.');
    write(join(stage, 'trace.json'), { rig: id, fingerprint, source: ref.id, media: ref.media, samples });
    write(join(stage, 'guide.json'), { clip, fps, loop: false, sourceSha256: ref.media.sha256, bindings, frames });
    return { directory, guide: join(directory, 'guide.json'), samples, width, height,
      next: 'Inspect the PNGs. Replace each null pair with the source pixel coordinates of a joint, ending with the tip. Verify axes, especially the last one, before transfer.' };
  });
}

// Frame coordinates are source pixels, origin top left. Transfer directions only.
// Each binding declares which local axis of the drawn bone follows the segment.
export function applyTransfer({ rig, clips, guide }, spec, ref, sprite) {
  check(ref.role === 'motion' && ref.media.type === 'video', 'Select a banked motion video.');
  check(fields(spec, ['clip', 'fps', 'loop', 'frames', 'bindings', 'rotate', 'items', 'alpha', 'review', 'sourceSha256']),
    'Expected clip, fps, frames, bindings and optional loop, rotate, items, alpha, review or sourceSha256.');
  const { fps, frames, bindings, rotate = {}, items = [], alpha = {}, review = {}, loop = false } = spec;
  const clip = name(spec.clip, 'New clip');
  check(!Object.hasOwn(clips, clip) && !Object.hasOwn(rig.animations, clip), 'Choose a new clip name. Existing motion is preserved.');
  check(spec.sourceSha256 === undefined || spec.sourceSha256 === ref.media.sha256, 'The guide was measured on a different video.');
  check(typeof loop === 'boolean' && Number.isFinite(fps) && fps >= 1 && fps <= 240, 'Use 1–240 samples per second and a boolean loop.');
  check(Array.isArray(frames) && frames.length >= 2 && frames.length <= 12001 &&
    Array.isArray(bindings) && bindings.length > 0 && bindings.length <= 128 && frames.length * bindings.length <= 120000,
  'Supply 2–12,001 marked frames and 1–128 bindings, at most 120,000 keys.');
  const points = frames[0]?.length - 1;
  check(points >= 2 && points <= 256, 'Each frame needs 2–256 landmarks.');
  const { width, height, seconds } = ref.media;
  for (const [i, row] of frames.entries()) {
    check(Array.isArray(row) && row.length === points + 1 && Number.isSafeInteger(row[0]) &&
      row[0] >= 0 && (i === 0 || row[0] > frames[i - 1][0]) && row[0] / fps <= seconds + 1e-6 &&
      (i === frames.length - 1 || row[0] / fps < seconds) && row.slice(1).every(p => Array.isArray(p) &&
      p.length === 2 && p.every(Number.isFinite) && p[0] >= 0 && p[0] < width && p[1] >= 0 && p[1] < height),
    'Use increasing frame numbers inside the video and consistent [x,y] pixel landmarks. Only the end key may close the clip.');
  }
  const start = frames[0][0], end = frames.at(-1)[0], duration = (end - start) / fps;
  check(duration * rig.skeleton.fps >= 1 && duration * rig.skeleton.fps <= 12000, 'Use 1–12,000 authored frames per clip.');
  const time = frame => (frame - start) / fps;
  const bound = new Map(), hasBone = id => rig.bones.some(b => b.name === id);
  for (const b of bindings) {
    check(fields(b, ['bone', 'from', 'to', 'axis']) && hasBone(b.bone) && !bound.has(b.bone) &&
      [b.from, b.to].every(i => Number.isInteger(i) && i >= 0 && i < points) &&
      b.from !== b.to && Number.isFinite(b.axis) && Math.abs(b.axis) <= 360,
    'Each binding needs a distinct bone, two different zero-based landmark indices and axis in degrees.');
    bound.set(b.bone, b);
  }
  const animation = { bones: {} };
  rig.animations[clip] = animation;
  const timeline = (rows, opacity) => {
    check(Array.isArray(rows) && rows.length >= 2 && rows.length <= frames.length &&
      rows[0]?.[0] === start && rows.at(-1)?.[0] === end, 'Key both ends of each auxiliary track using marked frames.');
    const marked = new Set(frames.map(row => row[0]));
    return rows.map((row, i) => {
      check(Array.isArray(row) && row.length === 2 && marked.has(row[0]) && (!i || row[0] > rows[i - 1][0]) &&
        Number.isFinite(row[1]) && (opacity ? row[1] >= 0 && row[1] <= 1 : Math.abs(row[1]) <= 3600),
      'Use ascending [frame,value] keys on marked frames, opacity 0–1 or rotation in degrees.');
      return { time: time(row[0]), value: row[1] };
    });
  };
  check(fields(rotate, rig.bones.map(b => b.name)), 'Auxiliary rotation must name a rig bone.');
  for (const [id, rows] of Object.entries(rotate)) {
    check(!bound.has(id), 'A measured bone cannot also have auxiliary rotation.');
    animation.bones[id] = { rotate: timeline(rows, false) };
  }
  // Walk the hierarchy in parent-first order. Remove the parent's world rotation
  // and the setup angle before storing a Spine key. Unwrap the ±180° crossing.
  for (const bone of rig.bones) if (bound.has(bone.name)) animation.bones[bone.name] = { rotate: [] };
  for (const [frame, ...landmarks] of frames) {
    const t = time(frame), setup = worldTransforms(rig, clip, t), angles = new Map();
    for (const bone of rig.bones) {
      const parent = angles.get(bone.parent) ?? 0;
      const binding = bound.get(bone.name);
      if (!binding) {
        const a = setup.get(bone.name).angle - (setup.get(bone.parent)?.angle ?? 0);
        angles.set(bone.name, parent + a * 180 / Math.PI);
        continue;
      }
      const a = landmarks[binding.from], b = landmarks[binding.to];
      const dx = b[0] - a[0], dy = a[1] - b[1];
      check(Math.hypot(dx, dy) >= 1, 'Coincident landmarks at frame ' + frame + ' on ' + bone.name + '.');
      const target = Math.atan2(dy, dx) * 180 / Math.PI - binding.axis;
      const keys = animation.bones[bone.name].rotate;
      const value = round(nearest(target - parent - (bone.rotation ?? 0), keys.at(-1)?.value ?? 0));
      keys.push({ time: t, value });
      angles.set(bone.name, parent + (bone.rotation ?? 0) + value);
    }
  }
  check(Array.isArray(items) && items.length <= 32, 'Supply at most 32 clip-specific overlays.');
  const added = new Map();
  for (const item of items) {
    check(item?.replace === undefined && Object.hasOwn(alpha ?? {}, item?.name),
      'New overlays require an opacity track. Use equip to replace a permanent slot.');
    const region = sprite(name(item.ref, 'Overlay reference'));
    attach(rig, item, region.width, region.height);
    rig.slots.find(s => s.name === item.name).color = 'ffffff00';
    added.set(item.name, region);
  }
  check(fields(alpha, rig.slots.map(s => s.name)), 'Opacity tracks must name existing or newly added slots.');
  for (const [id, rows] of Object.entries(alpha)) {
    (animation.slots ??= {})[id] = { alpha: timeline(rows, true) };
  }
  check(fields(review, ['seams', 'contacts', 'pins', 'swaps', 'separate', 'spacing']),
    'Transfer review accepts seams, contacts, pins, swaps, separate and spacing.');
  for (const [key, rules] of Object.entries(review)) {
    check(Array.isArray(rules) && (!['contacts', 'spacing'].includes(key) || rules.every(c => c?.clip === clip)),
      'Only add review rules for the new clip.');
    const base = guide.review ??= {};
    base[key] = [...(base[key] ?? []), ...rules];
  }
  const timing = { reference: ref.id, sha256: ref.media.sha256, fps, start, end, samples: frames.length,
    method: 'marked landmarks', guideSha256: sha256(json(spec)) };
  clips[clip] = { duration, loop, timing };
  (guide.transfers ??= {})[clip] = spec;
  return { clip, timing, added };
}

export function transfer(ws, id, options) {
  const revision = name(options.name, 'Transferred revision');
  check(options.guide, 'Supply a measured video guide with --guide FILE.');
  const spec = read(options.guide), ref = motionSource(ws, options.ref);
  const base = loadBundle(ws, id);
  const { rig, clips, audit, guide } = base;
  const { clip, timing, added } = applyTransfer(base, spec, ref, key => reusablePNG(ws, key));
  inspectMotion(rig, clips, guide.review);
  const dest = ws.path('rigs', revision);
  return publish(dest, stage => {
    const atlas = rig.slots.map(({ name }) => {
      const overlay = added.get(name);
      const file = 'images/' + name + '.png';
      const bytes = overlay?.bytes ?? readFileSync(base.path(file));
      if (overlay) audit.parts[name] = { sha256: overlay.sha256, overlay: true };
      check(sha256(bytes) === audit.parts[name].sha256, 'Source image changed during transfer.');
      write(join(stage, file), bytes);
      const a = rig.skins[0].attachments[name][name];
      return page(name, a.width, a.height);
    }).join('\n');
    write(join(stage, 'rig.json'), rig);
    write(join(stage, 'rig.atlas'), atlas);
    write(join(stage, 'guide.json'), guide);
    write(join(stage, 'clips.json'), clips);
    if (audit.equipment) write(join(stage, 'loadout.json'), readFileSync(base.path('loadout.json')));
    write(join(stage, 'audit.json'), { ...audit, id: revision, transfer: { base: id, baseFingerprint: base.fingerprint, clip, timing },
      rigSha256: sha256(json(rig)), clipsSha256: sha256(json(clips)), atlasSha256: sha256(atlas),
      bundleGuideSha256: sha256(json(guide)) });
    return { directory: dest, clip, timing, clips,
      next: 'Compare the marked frames with the source. Inspect unmarked intervals, contacts and any slot changes.' };
  });
}
