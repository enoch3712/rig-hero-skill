import { appendFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { check, integer, name, publish, read, sha256, write } from './core.mjs';
import { encodePng, inspect, MAX_PIXELS, pixels } from './media.mjs';

// This preview covers just the exporter’s linear rotation/translation tracks and rigid regions.
function value(keys, time, channel) {
  if (!keys) return 0;
  let previous = keys[0];
  for (let i = 1; i < keys.length; i++) {
    const next = keys[i];
    if (time <= next.time) {
      const t = (time - previous.time) / (next.time - previous.time);
      return previous[channel] + (next[channel] - previous[channel]) * t;
    }
    previous = next;
  }
  return previous[channel];
}

export function pose(rig, clip, time) {
  const transforms = new Map();
  const tracks = clip ? rig.animations[clip].bones : {};
  for (const bone of rig.bones) {
    const parent = transforms.get(bone.parent) ?? { x: 0, y: 0, angle: 0, cos: 1, sin: 0 };
    const track = tracks[bone.name];
    const x = (bone.x ?? 0) + value(track?.translate, time, 'x');
    const y = (bone.y ?? 0) + value(track?.translate, time, 'y');
    const angle = parent.angle + value(track?.rotate, time, 'value') * Math.PI / 180;
    transforms.set(bone.name, {
      x: parent.x + x * parent.cos - y * parent.sin,
      y: parent.y + x * parent.sin + y * parent.cos,
      cos: Math.cos(angle), sin: Math.sin(angle), angle,
    });
  }
  return rig.slots.map(slot => {
    const t = transforms.get(slot.bone);
    const a = rig.skins[0].attachments[slot.name][slot.attachment];
    const cx = t.x + a.x * t.cos - a.y * t.sin;
    const cy = t.y + a.x * t.sin + a.y * t.cos;
    const dx = (Math.abs(t.cos) * a.width + Math.abs(t.sin) * a.height) / 2;
    const dy = (Math.abs(t.sin) * a.width + Math.abs(t.cos) * a.height) / 2;
    return { id: slot.name, cx, cy, cos: t.cos, sin: t.sin, width: a.width, height: a.height,
      left: cx - dx, right: cx + dx, bottom: cy - dy, top: cy + dy };
  });
}

function camera(rest, frames, height) {
  const extent = layers => layers.reduce((box, r) => ({
    left: Math.min(box.left, r.left), right: Math.max(box.right, r.right),
    bottom: Math.min(box.bottom, r.bottom), top: Math.max(box.top, r.top),
  }), { left: Infinity, bottom: Infinity, right: -Infinity, top: -Infinity });
  const setup = extent(rest);
  const box = extent(frames.flat());
  const scale = height / (setup.top - setup.bottom);
  const width = 2 * Math.ceil((box.right - box.left) * scale / 2) + 16;
  const h = 2 * Math.ceil((box.top - box.bottom) * scale / 2) + 16;
  check(width > 0 && h > 0 && width * h <= 2_000_000, 'Preview is too large. Reduce --height and check the keys.');
  return { width, height: h, scale, left: box.left - 8 / scale, top: box.top + 8 / scale };
}

// Interpolate premultiplied samples so RGB in fully transparent padding cannot tint the silhouette.
function render(layers, textures, view) {
  const { width, height, scale, left, top } = view;
  const frame = Buffer.alloc(width * height * 4);
  for (let i = 0; i < frame.length; i += 4) frame.writeUInt32BE(0x454954ff, i);
  for (const layer of layers) {
    const { width: w, height: h, cos, sin, cx, cy } = layer;
    const src = textures.get(layer.id);
    const x0 = Math.max(0, Math.floor((layer.left - left) * scale));
    const x1 = Math.min(width, Math.ceil((layer.right - left) * scale));
    const y0 = Math.max(0, Math.floor((top - layer.top) * scale));
    const y1 = Math.min(height, Math.ceil((top - layer.bottom) * scale));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const dx = left + (x + .5) / scale - cx;
      const dy = top - (y + .5) / scale - cy;
      const u = dx * cos + dy * sin + w / 2 - .5;
      const v = dx * sin - dy * cos + h / 2 - .5;
      if (u < -.5 || u >= w - .5 || v < -.5 || v >= h - .5) continue;
      const ix = Math.floor(u), iy = Math.floor(v);
      const fx = u - ix, fy = v - iy;
      let red = 0, green = 0, blue = 0, alpha = 0;
      for (let i = 0; i < 4; i++) {
        const col = i & 1, row = i >> 1;
        const sx = Math.min(w - 1, Math.max(0, ix + col)), sy = Math.min(h - 1, Math.max(0, iy + row));
        const p = (sy * w + sx) * 4;
        const opacity = (col ? fx : 1 - fx) * (row ? fy : 1 - fy) * src[p + 3] / 255;
        red += opacity * src[p];
        green += opacity * src[p + 1];
        blue += opacity * src[p + 2];
        alpha += opacity;
      }
      const k = (y * width + x) * 4;
      frame[k] = Math.round(red + (1 - alpha) * frame[k]);
      frame[k + 1] = Math.round(green + (1 - alpha) * frame[k + 1]);
      frame[k + 2] = Math.round(blue + (1 - alpha) * frame[k + 2]);
    }
  }
  return frame;
}

function encodeVideo(raw, out, view, fps) {
  const result = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba',
    '-s', view.width + 'x' + view.height, '-framerate', String(fps), '-i', raw, '-an', '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p', '-threads', '2', '-crf', '16', '-movflags', '+faststart', out], { timeout: 120000, windowsHide: true });
  check(result.status === 0, 'MP4 preview needs FFmpeg with libx264. Omit --mp4 for a PNG sheet.');
  rmSync(raw);
}

export function preview(ws, id, options) {
  const path = (...parts) => ws.path('rigs', name(id), ...parts);
  const rig = read(path('rig.json')), audit = read(path('audit.json')), clips = read(path('clips.json'));
  check(sha256(readFileSync(path('rig.json'))) === audit.rigSha256 &&
    sha256(readFileSync(path('clips.json'))) === audit.clipsSha256, 'Rig changed after export. Rebuild under a new name.');
  const clip = options.clip === undefined ? null : name(options.clip, 'Clip');
  check(!clip || Object.hasOwn(clips, clip), 'Unknown clip. Available clips: ' + Object.keys(clips).join(', '));
  check(clip || !options.mp4, 'Choose a clip before requesting a video.');
  const height = integer(options.height ?? 350, 64, 1024, 'Preview height');
  const fps = integer(options.fps ?? rig.skeleton.fps, 1, 120, 'Preview fps');
  const duration = clip ? clips[clip].duration : 0;
  const count = clip ? Math.max(1, Math.ceil(duration * fps)) : 1;
  check(count <= 1200, 'Use a lower preview rate or shorter clip (1200 frames maximum).');
  const dest = ws.path('previews', id, name(options.name ?? clip ?? 'setup'));
  return publish(dest, stage => {
    const textures = new Map();
    let total = 0;
    for (const slot of rig.slots) {
      const file = path('images', name(slot.name) + '.png');
      const info = inspect(file);
      check(info.sha256 === audit.parts[slot.name].sha256, 'Changed texture for ' + slot.name);
      total += info.width * info.height;
      check(total <= 96 * 1024 * 1024, 'Preview exceeds the decoded texture budget. Use your target runtime.');
      textures.set(slot.name, pixels(file, info));
    }
    const frames = Array.from({ length: count }, (_, i) => pose(rig, clip, i / fps));
    const view = camera(pose(rig, null, 0), frames, height);
    const samples = Math.min(count, 8);
    const indices = Array.from({ length: samples }, (_, i) => Math.round(i * (count - 1) / Math.max(1, samples - 1)));
    const columns = Math.min(samples, 4), rows = Math.ceil(samples / columns);
    const w = view.width * columns, h = view.height * rows;
    check(w * h <= MAX_PIXELS, 'Contact sheet is too large. Reduce --height.');
    check(!options.mp4 || view.width * view.height * count * 4 <= 512 * 1024 * 1024, 'Reduce preview size or fps (512 MiB temporary video limit).');
    const sheet = Buffer.alloc(w * h * 4);
    const raw = join(stage, 'frames.rgba');
    for (let i = 0; i < count; i++) {
      const cell = indices.indexOf(i);
      if (cell < 0 && !options.mp4) continue;
      const frame = render(frames[i], textures, view);
      if (options.mp4) appendFileSync(raw, frame);
      if (cell < 0) continue;
      const x = cell % columns * view.width;
      const y = Math.floor(cell / columns) * view.height;
      for (let r = 0; r < view.height; r++) {
        frame.copy(sheet, ((y + r) * w + x) * 4, r * view.width * 4, (r + 1) * view.width * 4);
      }
    }
    write(join(stage, 'sheet.png'), encodePng(sheet, w, h));
    if (options.mp4) encodeVideo(raw, join(stage, 'preview.mp4'), view, fps);
    const report = { id, clip, fps, duration, frameCount: count, view, columns,
      samples: indices.map(frame => ({ frame, seconds: frame / fps })),
      renderer: 'local rigid regions', engineVerified: false };
    write(join(stage, 'preview.json'), report);
    return { ...report, sheet: join(dest, 'sheet.png'), video: options.mp4 ? join(dest, 'preview.mp4') : null };
  });
}
