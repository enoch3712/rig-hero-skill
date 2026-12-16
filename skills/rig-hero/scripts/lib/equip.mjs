import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { check, json, name, publish, read, sha256, write } from './core.mjs';
import { alphaRange, inspect, pixels } from './media.mjs';
import { reference } from './bank.mjs';
import { loadBundle } from './bundle.mjs';
import { page } from './rig.mjs';
import { inspectMotion } from './inspect-motion.mjs';

// Insert a new overlay or replace a named drawing without touching the animation.
export function attach(rig, item, width, height) {
  check(item && Object.keys(item).every(k => ['name', 'ref', 'bone', 'above', 'replace', 'x', 'y', 'rotation'].includes(k)),
    'Equipment requires name, ref, bone, above or replace, x and y. Rotation is optional.');
  const part = name(item.name, 'Equipment slot');
  const replace = item.replace === true;
  const index = rig.slots.findIndex(slot => slot.name === (replace ? part : item.above));
  check(index >= 0 && (replace ? item.above === undefined :
    item.replace === undefined && !rig.slots.some(slot => slot.name === part) && rig.slots.length < 128),
  'Use replace:true for an existing slot or above for a unique overlay. Maximum 128 slots.');
  check(rig.bones.some(b => b.name === item.bone) && Number.isFinite(item.x) && Number.isFinite(item.y) &&
    (item.rotation === undefined || Number.isFinite(item.rotation)),
  'Specify an existing bone and local center x, y in rig pixels. Use degrees for rotation.');
  const slot = { name: part, bone: item.bone, attachment: part };
  if (replace) rig.slots[index] = { ...rig.slots[index], ...slot };
  else rig.slots.splice(index + 1, 0, slot);
  rig.skins[0].attachments[part] = { [part]: { type: 'region', x: item.x, y: item.y, width, height,
    ...(item.rotation ? { rotation: item.rotation } : {}) } };
}

export function reusablePNG(ws, id) {
  const ref = reference(ws, id);
  check(ref.rights !== 'review-only' && ['part', 'outfit', 'prop', 'weapon'].includes(ref.role) && ref.media.ext === 'png',
    'Use a reusable part, outfit, prop or cosmetic weapon PNG from the reference bank.');
  const media = inspect(ref.file);
  const alpha = alphaRange(pixels(ref.file, media));
  check(alpha.min === 0 && alpha.max > 0, 'Equipment requires a visible part on a transparent background.');
  const bytes = readFileSync(ref.file);
  check(sha256(bytes) === ref.media.sha256 && media.sha256 === ref.media.sha256, 'Equipment changed during export.');
  return { bytes, width: media.width, height: media.height, sha256: ref.media.sha256 };
}

export function equip(ws, id, options) {
  const revision = name(options.name, 'Equipped revision');
  check(options.loadout, 'Supply a loadout with --loadout FILE.');
  const loadout = read(options.loadout);
  const base = loadBundle(ws, id);
  const { rig, clips, audit, guide } = base;
  check(!audit.equipment, 'Equip the original base rig so earlier armor cannot show through.');
  check(Object.keys(loadout).every(k => ['items', 'review'].includes(k)) &&
    Array.isArray(loadout.items) && loadout.items.length && loadout.items.length <= 128 &&
    new Set(loadout.items.map(item => item?.name)).size === loadout.items.length,
  'Supply 1–128 distinct items and optional review rules.');
  const dest = ws.path('rigs', revision);
  const equipment = { base: id, baseFingerprint: base.fingerprint, items: [] };
  const tracks = sha256(json(rig.animations));
  return publish(dest, stage => {
    const replaced = new Set(loadout.items.filter(item => item?.replace === true).map(item => item.name));
    for (const slot of rig.slots) {
      if (replaced.has(slot.name)) continue;
      const file = 'images/' + slot.name + '.png';
      const bytes = readFileSync(base.path(file));
      check(sha256(bytes) === audit.parts[slot.name].sha256, 'Base texture changed during equip.');
      write(join(stage, file), bytes);
    }
    for (const item of loadout.items) {
      const part = name(item?.name, 'Equipment slot');
      const { width, height, bytes, sha256: hash } = reusablePNG(ws, item.ref);
      attach(rig, item, width, height);
      write(join(stage, 'images', part + '.png'), bytes);
      equipment.items.push({ ...item, sha256: hash });
      audit.parts[part] = { equipment: true, sha256: hash };
    }
    if (loadout.review !== undefined) {
      const original = guide.review ?? {};
      const extra = loadout.review;
      check(extra && Object.keys(extra).every(k => ['pins', 'seams', 'separate', 'bounds'].includes(k)) &&
        ['pins', 'seams', 'separate'].every(k => extra[k] === undefined || Array.isArray(extra[k])),
      'Equipment review supports extra pins, seams, separated pairs and optional new bounds.');
      guide.review = { ...original, ...extra, pins: [...(original.pins ?? []), ...(extra.pins ?? [])],
        separate: [...(original.separate ?? []), ...(extra.separate ?? [])],
        seams: [...(original.seams ?? []), ...(extra.seams ?? [])] };
    }
    inspectMotion(rig, clips, guide.review);
    const atlas = rig.slots.map(({ name }) => {
      const a = rig.skins[0].attachments[name][name];
      return page(name, a.width, a.height);
    }).join('\n');
    check(tracks === sha256(json(rig.animations)), 'A loadout cannot change the animation keys.');
    audit.id = revision;
    audit.equipment = equipment;
    audit.rest.comparison = 'base only, before equipment overlays';
    audit.rigSha256 = sha256(json(rig));
    audit.atlasSha256 = sha256(atlas);
    audit.bundleGuideSha256 = sha256(json(guide));
    write(join(stage, 'rig.json'), rig);
    write(join(stage, 'rig.atlas'), atlas);
    write(join(stage, 'guide.json'), guide);
    write(join(stage, 'clips.json'), clips);
    write(join(stage, 'audit.json'), audit);
    write(join(stage, 'loadout.json'), loadout);
    return { directory: dest, equipment, tracksSha256: tracks, clips,
      next: 'Inspect the new silhouette, joints and depth order in setup and every clip. The registration audit covers the base only.' };
  });
}
