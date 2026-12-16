#!/usr/bin/env node
// Maintainer tool. Cut registered rigid regions from the original 2K Flow sheets.
// Coordinates below use a 512 × 512 measurement grid. Each tuple contains the
// source pivot, the scale to stage units and the rotation needed to align the joint.
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { inspect, pixels, encodePng } from '../skills/rig-hero/scripts/lib/media.mjs';
import { check, json } from '../skills/rig-hero/scripts/lib/core.mjs';

const source = fileURLToPath(new URL('../examples/source/', import.meta.url));
const dest = fileURLToPath(new URL('../skills/rig-hero/assets/demo/', import.meta.url));
const config = {
  mannequin: {
    torso: [88, 144, 1.05, 0], arm: [260, 54, .82, 9], forearm: [415, 57, .77, -21],
    hand: [74, 226, .47, -21], thigh: [260, 209, .90, 2], shin: [431, 214, .94, 8],
    foot: [62, 424, .672, 0], head: [247, 470, .73, 0],
  },
  armor: {
    torso: [86, 141, 1.03, 0], arm: [258, 56, .80, 14], forearm: [414, 49, .69, -21],
    hand: [73, 228, .49, -19], thigh: [253, 210, 1.02, 0], shin: [435, 211, 1.02, 11],
    foot: [64, 431, .707, 0], head: [244, 458, .84, 0], scarf: [473, 420, .94, 0],
  },
};

function run(args, input) {
  const cmd = spawnSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-threads', '1', '-filter_threads', '1', ...args],
    { input, maxBuffer: 8 * 1024 * 1024, timeout: 50000 });
  check(cmd.status === 0, 'FFmpeg failed. ' + cmd.stderr);
  return cmd.stdout;
}

function cut(sheet, cell, cols = 3) {
  const x = Math.round((cell % cols) * 2048 / cols), y = Math.round(Math.floor(cell / cols) * 2048 / cols);
  const side = Math.floor(2048 / cols), size = side * side;
  const matte = new Uint8Array(size);
  const todo = new Uint32Array(size);
  let start = 0, end = 0;
  const pixel = i => ((Math.floor(i / side) + y) * 2048 + x + (i % side)) * 4;
  // Remove only exterior paper. Enclosed highlights in the helmet must survive.
  function visit(i) {
    if (i < 0 || i >= size || matte[i]) return;
    const k = pixel(i), lowest = Math.min(sheet[k], sheet[k + 1], sheet[k + 2]);
    if (lowest < 205 || Math.max(sheet[k], sheet[k + 1], sheet[k + 2]) - lowest > 22) return;
    matte[i] = 1;
    todo[end++] = i;
  }
  visit(0);
  // The six negative spaces inside the star's frame are paper, too.
  if (cols === 2 && cell === 0) for (const [u, v] of [[450, 190], [570, 190], [410, 298],
    [612, 298], [482, 375], [540, 375]]) visit(u + side * v);
  while (start < end) {
    const i = todo[start++];
    if (i % side) visit(i - 1);
    if ((i + 1) % side) visit(i + 1);
    visit(i - side);
    visit(i + side);
  }
  let x0 = side, y0 = side, x1 = 0, y1 = 0;
  for (let i = 0; i < size; i++) if (!matte[i]) {
    const u = i % side, v = Math.floor(i / side);
    x0 = Math.min(x0, u); x1 = Math.max(x1, u);
    y0 = Math.min(y0, v); y1 = Math.max(y1, v);
  }
  check(x0 > 2 && y0 > 2 && x1 < side - 3 && y1 < side - 3, 'Unexpected overlap in cell ' + cell);
  x0 -= 2; y0 -= 2;
  const width = x1 - x0 + 3, height = y1 - y0 + 3;
  const bytes = Buffer.alloc(width * height * 4);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) {
    const off = (j + y0) * side + i + x0;
    if (!matte[off]) bytes.writeUInt32LE(sheet.readUInt32LE(pixel(off)), (j * width + i) * 4);
  }
  return { bytes, width, height, left: x + x0, top: y + y0 };
}
function resize(src, width, height) {
  const rgba = run(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', src.width + 'x' + src.height, '-i', 'pipe:0',
    '-vf', 'scale=' + width + ':' + height + ':flags=lanczos', '-pix_fmt', 'rgba', '-f', 'rawvideo', 'pipe:1'], src.bytes);
  return encodePng(rgba, width, height);
}

mkdirSync(dest, { recursive: true });
const out = { scale: 3 };
for (const [skin, parts] of Object.entries(config)) {
  const file = join(source, skin + '.jpg'), media = inspect(file);
  check(media.width === 2048 && media.height === 2048, 'Use the original square 2K sheets.');
  out[skin] = {};
  const sheet = pixels(file, media);
  for (const [i, [name, [px, py, size, rotation]]] of Object.entries(parts).entries()) {
    const src = cut(sheet, i);
    const width = Math.round(src.width * out.scale * size / 4);
    const height = Math.round(src.height * out.scale * size / 4);
    const dx = (.5 - (px * 4 - src.left) / src.width) * width;
    const dy = ((py * 4 - src.top) / src.height - .5) * height;
    const a = rotation * Math.PI / 180;
    const x = +(dx * Math.cos(a) - dy * Math.sin(a)).toFixed(4);
    const y = +(dx * Math.sin(a) + dy * Math.cos(a)).toFixed(4);
    // Clip hidden joint extensions in bone coordinates before resampling.
    // On the wooden figure the socket ball belongs to the child drawing.
    if (skin === 'mannequin' || name === 'shin') {
      for (let v = 0; v < src.height; v++) for (let u = 0; u < src.width; u++) {
        const rx = (src.left + u - 4 * px) * size / 4;
        const ry = (4 * py - src.top - v) * size / 4;
        const across = rx * Math.cos(a) - ry * Math.sin(a);
        const down = -rx * Math.sin(a) - ry * Math.cos(a);
        const end = (pos, radius) => down > pos && Math.hypot(across, down - pos) > radius;
        const start = radius => down < 0 && Math.hypot(across, down) > radius;
        if (skin === 'armor') {
          // The calf on the study flares below the boot opening. Taper it
          // inside the cuff and keep a round socket for the ankle roll.
          const inset = Math.min(1, Math.max(0, (down - 62) / 21));
          const radius = 28 - 16 * inset * inset * (3 - 2 * inset);
          if ((down > 62 && Math.abs(across) > radius) || end(96, 12)) {
            src.bytes.writeUInt32LE(0, (v * src.width + u) * 4);
          }
        } else if ((name === 'arm' && end(60, 11)) || (name === 'forearm' && start(11)) ||
            (name === 'thigh' && (end(94, 15) || start(23))) || (name === 'shin' && start(17)) ||
            (name === 'foot' && start(10)) || (name === 'hand' && start(6))) {
          src.bytes.writeUInt32LE(0, (v * src.width + u) * 4);
        }
      }
    }
    const png = resize(src, width, height);
    writeFileSync(join(dest, skin + '-' + name + '.png'), png);
    out[skin][name] = { width, height, x, y, rotation };
  }
}
const file = join(source, 'props.jpg'), media = inspect(file);
check(media.width === 2048 && media.height === 2048, 'Expected the original accessory sheet.');
const sheet = pixels(file, media);
// The black panel touches the two neighboring cells. Ignore its JPEG boundary.
for (let i = 0; i < 2048; i++) {
  for (let j = 1013; j < 1024; j++) {
    sheet.writeUInt32LE(0xffffffff, (j * 2048 + i) * 4);
    sheet.writeUInt32LE(0xffffffff, (i * 2048 + j) * 4);
  }
}
out.prop = {};
for (const [i, id] of ['star', 'moon', 'palm'].entries()) {
  const src = cut(sheet, i, 2);
  const ratio = i === 2 ? 150 / src.width : 513 / src.height;
  const width = Math.round(src.width * ratio), height = Math.round(src.height * ratio);
  out.prop[id] = { width, height };
  writeFileSync(join(dest, 'prop-' + id + '.png'), resize(src, width, height));
}
// Convert the glow painted against black to straight alpha, preserving the cyan halo.
const side = 800, bytes = Buffer.alloc(side * side * 4);
for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
  const p = ((y + 1136) * 2048 + x + 1136) * 4, q = (y * side + x) * 4;
  const a = Math.max(sheet[p], sheet[p + 1], sheet[p + 2]);
  if (a < 6) continue;
  bytes[q + 3] = a;
  for (let c = 0; c < 3; c++) bytes[q + c] = Math.round(sheet[p + c] * 255 / a);
}
out.prop.spark = { width: 339, height: 339 };
writeFileSync(join(dest, 'prop-spark.png'), resize({ bytes, width: side, height: side }, 339, 339));
writeFileSync(join(dest, 'regions.json'), json(out));
// A pair of contact sheets gives the offline player deterministic frame seeking
// without relying on H.264 playback, a server, or a particular browser decoder.
const movie = join(dest, 'gesture.mp4');
writeFileSync(join(dest, 'gesture-media.json'), json(inspect(movie)));
for (let i = 0; i < 2; i++) {
  writeFileSync(join(dest, 'gesture-' + i + '.jpg'), run(['-ss', String(i * 4), '-i', movie,
    '-vf', 'crop=720:1080:0:100,scale=312:468:flags=lanczos,tile=12x8', '-frames:v', '1',
    '-q:v', '3', '-f', 'mjpeg', 'pipe:1']));
}
for (const name of ['helmet', 'courier']) {
  writeFileSync(join(dest, name + '.jpg'), run(['-i', join(source, name + '.jpg'), '-vf', 'scale=-2:768',
    '-map_metadata', '-1', '-frames:v', '1', '-q:v', '3', '-f', 'mjpeg', 'pipe:1']));
}
