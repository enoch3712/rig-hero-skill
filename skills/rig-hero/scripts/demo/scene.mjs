import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { read, sha256 } from '../lib/core.mjs';
import { inspectMotion } from '../lib/inspect-motion.mjs';
import { attach } from '../lib/equip.mjs';
import { applyTransfer } from '../lib/transfer.mjs';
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
  // Align each drawing to its ankle. The far leg carries the depth offset.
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
  // The foreground glove covers the middle of the wand. Both variants have
  // the same painted centerline and the same offset from the wrist.
  const weapons = {};
  for (const id of ['star', 'moon']) {
    const rotation = -99, a = rotation * Math.PI / 180;
    const item = { name: 'weapon', bone: 'near-hand', ref: 'prop-' + id, above: 'near-forearm',
      x: 3 - 145 * Math.sin(a), y: -64 + 145 * Math.cos(a), rotation };
    const pin = { slot: 'weapon', point: [0, -145], target: 'near-hand', to: [3, -64], tolerance: .01 };
    const seam = { a: 'near-hand', b: 'weapon', bone: 'near-hand', radius: 78 };
    const rig = structuredClone(relay);
    const { width, height } = sheet.prop[id];
    attach(rig, item, width, height);
    const separate = ['scarf', 'head', 'near-foot', 'far-foot'].map(part => [part, 'weapon']);
    weapons[id] = { rig, item, pin, seam, separate };
    scans[id] = inspectMotion(rig, clips, { ...armoredReview, seams: [...armoredReview.seams, seam],
      pins: [...armoredReview.pins, pin], separate });
  }
  const movie = read(join(assets, 'gesture-media.json')), gesture = read(join(assets, 'gesture.json'));
  const motion = { schema: 1, id: 'casting', role: 'motion', tags: ['demo', 'relay'], rights: 'licensed',
    source: 'Rig Hero · Relay · Google Flow · Veo 3.1 Lite', note: 'Original eight-second motion study',
    originalSha256: movie.sha256, crop: null, media: movie };
  const magic = structuredClone({ rig: relay, clips, guide: { source: 'separate demo regions', review: armoredReview } });
  applyTransfer(magic, gesture, motion, id => sheet.prop[id.slice(5)]);
  scans.magic = inspectMotion(magic.rig, magic.clips, magic.guide.review);
  return { dummy, relay, clips, review, armoredReview, scans, sheet, capture, loadout, scale, weapons, gesture, motion, magic };
}

export function bankedImage(id, region, png) {
  const media = { type: 'image', ext: 'png', mime: 'image/png', width: region.width, height: region.height,
    format: 'rgba', sha256: sha256(png) };
  const role = ['prop-star', 'prop-moon'].includes(id) ? 'weapon' : id === 'prop-spark' ? 'prop' : 'part';
  return { schema: 1, id, role, tags: ['demo', 'relay'], rights: 'licensed',
    source: 'Rig Hero · Relay · original ' + (id.startsWith('prop-') ? 'accessory' : 'armor') + ' sheet', note: 'MIT demonstration artwork',
    originalSha256: media.sha256, crop: null, media };
}
