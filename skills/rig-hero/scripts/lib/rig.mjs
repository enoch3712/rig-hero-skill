import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { check, integer, json, name, publish, read, sha256, write } from './core.mjs';
import { alphaRange, encodePng, inspect, pixels } from './media.mjs';
import { output } from './jobs.mjs';
import { reference } from './bank.mjs';
import { inspectMotion } from './inspect-motion.mjs';

function point(value, width, height) {
  check(Array.isArray(value) && value.length === 2 && value.every(Number.isFinite) &&
    value[0] >= 0 && value[0] <= width && value[1] >= 0 && value[1] <= height,
  'Use [x,y] within the master canvas. The top left corner is [0,0].');
  return value;
}

// Sample pixel centers with a half-open scanline rule. Already claimed pixels belong to the closer part.
function claim(owners, index, vertices, width, height) {
  check(Array.isArray(vertices) && vertices.length >= 3 && vertices.length <= 4096, 'Use 3–4096 vertices per polygon.');
  const points = vertices.map(p => point(p, width, height));
  const ys = points.map(p => p[1]);
  for (let y = Math.floor(Math.min(...ys)), end = Math.ceil(Math.max(...ys)); y < end; y++) {
    const row = y + .5;
    const crossings = [];
    let [x1, y1] = points.at(-1);
    for (const [x2, y2] of points) {
      if ((y1 > row) !== (y2 > row)) crossings.push(x1 + (row - y1) * (x2 - x1) / (y2 - y1));
      x1 = x2; y1 = y2;
    }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i < crossings.length; i += 2) {
      const stop = Math.ceil(crossings[i + 1] - .5);
      for (let x = Math.ceil(crossings[i] - .5); x < stop; x++) owners[y * width + x] ||= index;
    }
  }
}

function cutPlan(guide, width, height) {
  check(Array.isArray(guide.parts) && guide.parts.length >= 1 && guide.parts.length <= 128,
    'Guide requires 1–128 parts in front-to-back order.');
  const owners = new Uint8Array(width * height);
  const names = new Set();
  for (const [i, part] of guide.parts.entries()) {
    const id = name(part.name, 'Part name');
    check(!names.has(id), 'Duplicate part ' + id);
    names.add(id);
    if (i === guide.parts.length - 1) {
      check(part.polygon === undefined, 'The last part receives unclaimed pixels. Omit its polygon.');
      for (let j = 0; j < owners.length; j++) owners[j] ||= i + 1;
    } else claim(owners, i + 1, part.polygon, width, height);
  }
  return owners;
}

function skeleton(guide, width, height) {
  const root = point(guide.root ?? [width / 2, height], width, height);
  const pivots = new Map([['root', root]]);
  const bones = [{ name: 'root' }];
  check(Array.isArray(guide.bones) && guide.bones.length, 'Define the guide bones, parents first.');
  for (const bone of guide.bones) {
    const id = name(bone.name, 'Bone name');
    const parent = bone.parent ?? 'root';
    check(!pivots.has(id) && pivots.has(parent), 'Duplicate bone or missing earlier parent for ' + id);
    const pivot = point(bone.pivot, width, height);
    const [px, py] = pivots.get(parent);
    pivots.set(id, pivot);
    bones.push({ name: id, parent, x: pivot[0] - px, y: py - pivot[1] });
  }
  const fps = integer(guide.fps ?? 24, 1, 120, 'Rig fps');
  const data = {
    skeleton: { spine: '4.2.00', x: -root[0], y: root[1] - height, width, height, fps, images: './images/' },
    bones, slots: [], skins: [{ name: 'default', attachments: {} }], animations: {},
  };
  return { data, pivots };
}

function addClips(data, pivots, clips = {}) {
  const table = {};
  check(clips && !Array.isArray(clips) && typeof clips === 'object', 'Clips must be keyed by clip id.');
  for (const [id, clip] of Object.entries(clips)) {
    name(id, 'Clip name');
    const bones = {};
    let duration = 0;
    check(typeof clip.loop === 'boolean' && Object.keys(clip.tracks ?? {}).length, 'Define loop and bone tracks for ' + id);
    for (const [bone, keys] of Object.entries(clip.tracks)) {
      check(pivots.has(bone) && Array.isArray(keys) && keys.length >= 2, 'Use a known bone with at least two keys for ' + id);
      const rotate = [], translate = [];
      let last = -1;
      for (const key of keys) {
        const { time, x = 0, y = 0, angle = 0 } = key;
        check(Object.keys(key).every(k => ['time', 'x', 'y', 'angle'].includes(k)), 'Unknown key property for ' + bone);
        check([time, x, y, angle].every(Number.isFinite) && time > last && (last !== -1 || time === 0),
          'Use finite key values and increasing times in seconds starting at zero for ' + bone);
        rotate.push({ time, value: angle });
        translate.push({ time, x, y });
        last = time;
      }
      if (clip.loop) check(rotate[0].value === rotate.at(-1).value &&
        translate[0].x === translate.at(-1).x && translate[0].y === translate.at(-1).y, 'Open loop on ' + bone);
      bones[bone] = { rotate, translate };
      duration = Math.max(last, duration);
    }
    data.animations[id] = { bones };
    table[id] = { duration, loop: clip.loop };
    if (clip.groundSpeed !== undefined) {
      check(Number.isFinite(clip.groundSpeed) && clip.groundSpeed > 0, 'groundSpeed must be positive.');
      table[id].groundSpeed = clip.groundSpeed;
      table[id].loopWindow = [0, Math.round(duration * data.skeleton.fps)];
    }
  }
  return table;
}

function bounds(owners, src, width, height, count) {
  const boxes = Array.from({ length: count }, () =>
    ({ left: width, top: height, right: -1, bottom: -1, visible: 0, hidden: 0 }));
  for (let i = 0; i < owners.length; i++) {
    if (!src[i * 4 + 3]) continue;
    const box = boxes[owners[i] - 1];
    expand(box, i % width, Math.floor(i / width));
    box.visible++;
  }
  return boxes;
}

function expand(box, x, y) {
  box.left = Math.min(box.left, x); box.top = Math.min(box.top, y);
  box.right = Math.max(box.right, x); box.bottom = Math.max(box.bottom, y);
}

function hiddenFill(ws, id, media, owners, index, src, box) {
  const ref = reference(ws, id);
  check(ref.role === 'part' && ref.rights !== 'review-only' && ref.media.ext === 'png' &&
    ref.media.width === media.width && ref.media.height === media.height,
  'A fill needs a reusable part PNG on the exact master canvas.');
  const fill = pixels(ref.file, ref.media);
  for (let i = 0; i < owners.length; i++) {
    // At rest every added pixel must be completely hidden by a closer, opaque source pixel.
    if (owners[i] >= index || src[i * 4 + 3] !== 255) fill[i * 4 + 3] = 0;
    if (!fill[i * 4 + 3]) continue;
    expand(box, i % media.width, Math.floor(i / media.width));
    box.hidden++;
  }
  check(box.hidden, 'No fully occluded fill pixels in ' + id);
  box.fillSha256 = ref.media.sha256;
  return fill;
}

function applyMask(src, media, file) {
  const mask = inspect(file);
  check(mask.ext === 'png' && mask.width === media.width && mask.height === media.height,
    'Provide a grayscale PNG mask at the exact master dimensions.');
  const pixelsMask = pixels(file, mask);
  for (let i = 0; i < src.length; i += 4) {
    check(pixelsMask[i] === pixelsMask[i + 1] && pixelsMask[i] === pixelsMask[i + 2] && pixelsMask[i + 3] === 255,
      'Use an opaque grayscale mask. White keeps the source and black removes it.');
    src[i + 3] = Math.round(src[i + 3] * pixelsMask[i] / 255);
  }
  return mask.sha256;
}

export function page(id, width, height) {
  return ['images/' + id + '.png', 'size: ' + width + ',' + height, 'filter: Linear,Linear', 'pma: false', id,
    'bounds: 0,0,' + width + ',' + height, ''].join('\n');
}

export function buildRig(ws, id, options) {
  const { media, file } = output(ws, id, true);
  check(media.type === 'image', 'Rig an approved image master.');
  const { width, height } = media;
  const guide = read(options.guide);
  const { data, pivots } = skeleton(guide, width, height);
  const clips = addClips(data, pivots, guide.clips);
  const dest = ws.path('rigs', name(options.name ?? id, 'Bundle name'));
  const src = pixels(file, media);
  const mask = options.mask ? applyMask(src, media, options.mask) : null;
  const alpha = alphaRange(src);
  check(alpha.min === 0 && alpha.max > 0, 'The character needs a transparent background. Supply a registered grayscale --mask for an opaque master.');
  const owners = cutPlan(guide, width, height);
  const boxes = bounds(owners, src, width, height, guide.parts.length);
  const audit = { id, masterSha256: media.sha256, maskSha256: mask, guideSha256: sha256(readFileSync(options.guide)),
    width, height, parts: {}, rest: { changedPixels: 0, comparison: 'visible RGBA before runtime filtering' } };
  return publish(dest, stage => {
    const pages = [];
    const rebuilt = Buffer.alloc(src.length);
    // Spine draws back-to-front, the reverse of the ownership order.
    for (let i = guide.parts.length - 1; i >= 0; i--) {
      const part = guide.parts[i], box = boxes[i];
      check(pivots.has(part.bone), 'Missing bone for ' + part.name);
      const [px, py] = pivots.get(part.bone);
      const fill = part.fill ? hiddenFill(ws, part.fill, media, owners, i + 1, src, box) : null;
      check(box.visible || box.hidden, 'Part owns no visible or hidden pixels: ' + part.name);
      const w = box.right - box.left + 1, h = box.bottom - box.top + 1;
      const cut = Buffer.alloc(w * h * 4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = (box.top + y) * width + box.left + x;
        const source = owners[p] === i + 1 ? src : fill;
        if (source && source[p * 4 + 3]) cut.writeUInt32LE(source.readUInt32LE(p * 4), (y * w + x) * 4);
      }
      const png = encodePng(cut, w, h);
      const path = join(stage, 'images', part.name + '.png');
      write(path, png);
      const decoded = pixels(path, { ext: 'png', width: w, height: h });
      check(decoded.equals(cut), 'Lossy cut detected for ' + part.name);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const k = (y * w + x) * 4;
        if (decoded[k + 3]) rebuilt.writeUInt32LE(decoded.readUInt32LE(k), ((box.top + y) * width + box.left + x) * 4);
      }
      audit.parts[part.name] = { ...box, sha256: sha256(png) };
      pages.push(page(part.name, w, h));
      data.slots.push({ name: part.name, bone: part.bone, attachment: part.name });
      data.skins[0].attachments[part.name] = { [part.name]: {
        type: 'region', x: box.left + w / 2 - px, y: py - box.top - h / 2, width: w, height: h,
      }};
    }
    for (let i = 0; i < src.length; i += 4) {
      if ((src[i + 3] || rebuilt[i + 3]) && src.readUInt32LE(i) !== rebuilt.readUInt32LE(i)) audit.rest.changedPixels++;
    }
    check(!audit.rest.changedPixels, 'Export changed visible pixels. Correct registration before proceeding.');
    inspectMotion(data, clips, guide.review);
    write(join(stage, 'rig.json'), data);
    write(join(stage, 'rig.atlas'), pages.join('\n'));
    write(join(stage, 'clips.json'), clips);
    audit.rigSha256 = sha256(json(data));
    audit.clipsSha256 = sha256(json(clips));
    audit.bundleGuideSha256 = sha256(json(guide));
    audit.atlasSha256 = sha256(pages.join('\n'));
    write(join(stage, 'guide.json'), guide);
    write(join(stage, 'audit.json'), audit);
    return { directory: dest, parts: data.slots.length, bones: data.bones.length, clips, rest: audit.rest,
      next: 'Review the setup pose and capture the clips in the target runtime. Check seams at extreme poses.' };
  });
}
