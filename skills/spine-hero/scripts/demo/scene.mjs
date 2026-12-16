import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { read, sha256 } from '../lib/core.mjs';
import { inspectMotion } from '../lib/inspect-motion.mjs';
import { attach } from '../lib/equip.mjs';
import { buildMotion } from './motion.mjs';

export const assets = fileURLToPath(new URL('../../assets/demo/', import.meta.url));
export const art = id => readFileSync(join(assets, id + '.png'));
export const drawing = bone => bone.replace(/^(near|far)-/, '');

const limb = (side, names) => names.map(name => side + '-' + name);
const arms = ['arm', 'forearm', 'hand'], legs = ['thigh', 'shin', 'foot'];
const order = [...limb('far', arms), ...limb('far', legs), ...limb('near', legs), 'torso', 'head', ...limb('near', arms)];

function mounted(skin, bone, scale) {
  const part = drawing(bone), region = skin[part];
  const { x, rotation } = region;
  // Register both soles to the same contact plane, allowing for one sampling pixel.
  const y = part === 'foot' ? region.height / 2 - 23.5 * scale - 1 : region.y;
  return { name: bone, bone, x, y, rotation };
}

export function demoScene() {
  const sheet = read(join(assets, 'regions.json')), capture = read(join(assets, 'capture.json'));
  const { scale } = sheet;
  const { bones, clips, animations, review } = buildMotion(capture, scale);
  review.seams = [{ a: 'torso', b: 'head', bone: 'head', radius: 32 * scale }];
  for (const prefix of ['near-', 'far-']) {
    for (const chain of [arms, legs]) for (let i = 0; i < chain.length; i++) {
      const b = prefix + chain[i];
      review.seams.push({ a: i ? prefix + chain[i - 1] : 'torso', b, bone: b, radius: 29 * scale });
    }
  }
  const skeleton = { spine: '4.2.00', x: -250 * scale, y: -20 * scale, width: 500 * scale, height: 576 * scale,
    fps: 60, images: './images/' };
  const dummy = { skeleton, bones, slots: [], skins: [{ name: 'default', attachments: {} }], animations };
  for (const bone of order) {
    const { width, height } = sheet.mannequin[drawing(bone)];
    const { x, y, rotation } = mounted(sheet.mannequin, bone, scale);
    dummy.slots.push({ name: bone, bone, attachment: bone, ...(bone.startsWith('far-') ? { color: 'a4acbbff' } : {}) });
    dummy.skins[0].attachments[bone] = { [bone]: { type: 'region', x, y, width, height, ...(rotation ? { rotation } : {}) } };
  }
  const loadout = { items: [...order, 'scarf'].map(bone => ({
    ...mounted(sheet.armor, bone, scale), ref: 'armor-' + drawing(bone),
    ...(bone === 'scarf' ? { above: 'far-hand' } : { replace: true }),
  })) };
  loadout.review = { seams: [{ a: 'torso', b: 'scarf', bone: 'scarf', radius: 35 * scale }] };
  const armoredReview = { ...review, seams: [...review.seams, ...loadout.review.seams] };
  const relay = structuredClone(dummy);
  for (const item of loadout.items) {
    const { width, height } = sheet.armor[drawing(item.bone)];
    attach(relay, item, width, height);
  }
  const scans = { dummy: inspectMotion(dummy, clips, review), relay: inspectMotion(relay, clips, armoredReview) };
  return { dummy, relay, clips, review, armoredReview, scans, sheet, capture, loadout, scale };
}

export function bankedImage(id, region, png) {
  const media = { type: 'image', ext: 'png', mime: 'image/png', width: region.width, height: region.height,
    format: 'rgba', sha256: sha256(png) };
  return { schema: 1, id, role: 'part', tags: ['demo', 'relay'], rights: 'licensed',
    source: 'Spine Hero · Relay · original armor sheet', note: 'MIT demonstration artwork',
    originalSha256: media.sha256, crop: null, media };
}
