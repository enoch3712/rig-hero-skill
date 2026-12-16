import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { reference } from './bank.mjs';
import { loadBundle } from './bundle.mjs';
import { check, json, name, publish, sha256, write } from './core.mjs';
import { inspectMotion } from './inspect-motion.mjs';

function seconds(value) {
  check(/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(value)) && Number.isFinite(Number(value)), 'Use nonnegative seconds.');
  return Number(value);
}

// Match the elapsed time between two observed beats. Keep all pose values intact
// and preserve travel per stride by compensating the controller's ground speed.
export function retime(ws, id, options) {
  const revision = name(options.name, 'Retimed revision'), clip = name(options.clip, 'Clip');
  const ref = reference(ws, name(options.ref, 'Motion reference'));
  check(ref.role === 'motion' && ref.media.type === 'video', 'Select a banked motion video.');
  const from = seconds(options.from ?? 0), to = seconds(options.to ?? ref.media.seconds);
  check(to > from && to <= ref.media.seconds + .000001, 'Select an increasing time window inside the reference video.');
  const { path, rig, guide, clips, audit, fingerprint, atlas } = loadBundle(ws, id);
  check(Object.hasOwn(clips, clip), 'Unknown clip for ' + id);
  const meta = clips[clip], duration = to - from, factor = duration / meta.duration;
  check(duration * rig.skeleton.fps >= 1, 'Select at least one frame at the authored frame rate.');
  const rescale = time => time === meta.duration ? duration : time * factor;
  const anim = rig.animations[clip];
  for (const track of [...Object.values(anim.bones), ...Object.values(anim.slots ?? {})]) {
    for (const keys of Object.values(track)) for (const key of keys) key.time = rescale(key.time);
  }
  const plan = guide.clips?.[clip];
  if (plan) {
    for (const keys of Object.values(plan.tracks)) for (const key of keys) key.time = rescale(key.time);
    if (plan.groundSpeed) plan.groundSpeed /= factor;
  }
  for (const c of guide.review?.contacts ?? []) if (c.clip === clip) {
    c.from = rescale(c.from);
    c.to = rescale(c.to);
    if (c.speed !== undefined) c.speed /= factor;
  }
  const timing = { base: id, baseFingerprint: fingerprint, clip, previousDuration: meta.duration,
    reference: ref.id, sha256: ref.media.sha256, from, to };
  if (meta.groundSpeed) meta.groundSpeed /= factor;
  if (meta.loopWindow) meta.loopWindow = [0, Math.round(duration * rig.skeleton.fps)];
  meta.duration = duration;
  meta.timing = timing;
  inspectMotion(rig, clips, guide.review);
  const dest = ws.path('rigs', revision);
  return publish(dest, stage => {
    for (const slot of rig.slots) {
      const file = 'images/' + slot.name + '.png';
      const bytes = readFileSync(path(file));
      check(sha256(bytes) === audit.parts[slot.name].sha256, 'Source texture changed during retiming.');
      write(join(stage, file), bytes);
    }
    write(join(stage, 'rig.json'), rig);
    write(join(stage, 'rig.atlas'), atlas);
    write(join(stage, 'clips.json'), clips);
    write(join(stage, 'guide.json'), guide);
    if (audit.equipment) write(join(stage, 'loadout.json'), readFileSync(path('loadout.json')));
    write(join(stage, 'audit.json'), { ...audit, id: revision, timing, rigSha256: sha256(json(rig)), clipsSha256: sha256(json(clips)),
      atlasSha256: sha256(atlas), bundleGuideSha256: sha256(json(guide)) });
    return { directory: dest, timing, duration, factor, clips,
      next: 'Compare the same two beats, then check contacts and controller speed. Pose values are unchanged.' };
  });
}
