import { readFileSync } from 'node:fs';
import { check, json, name, read, sha256 } from './core.mjs';

// Hash input bytes, including every slot, before a local review or equipment change.
// The original 1.0 exporter did not hash its reserialized guide or atlas.
export function loadBundle(ws, id) {
  const path = (...segments) => ws.path('rigs', name(id), ...segments);
  const audit = read(path('audit.json'));
  const verified = (file, digest) => {
    const bytes = readFileSync(path(file));
    check(sha256(bytes) === digest, 'Changed ' + file + '. Rebuild under a new name before review.');
    return bytes;
  };
  const rig = JSON.parse(verified('rig.json', audit.rigSha256));
  const clips = JSON.parse(verified('clips.json', audit.clipsSha256));
  const atlas = audit.atlasSha256 ? verified('rig.atlas', audit.atlasSha256) : readFileSync(path('rig.atlas'));
  const guide = audit.bundleGuideSha256 ? JSON.parse(verified('guide.json', audit.bundleGuideSha256)) : read(path('guide.json'));
  check(audit.rest.changedPixels === 0 || (audit.sourceKind === 'regions' && audit.rest.changedPixels === null),
    'Existing registration audit failed.');
  for (const slot of rig.slots) verified('images/' + name(slot.name) + '.png', audit.parts[slot.name]?.sha256);
  const fingerprint = sha256(json([audit, sha256(atlas), guide]));
  return { path, rig, clips, guide, atlas, audit, fingerprint };
}
