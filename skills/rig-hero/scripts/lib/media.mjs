import { spawnSync } from 'node:child_process';
import { closeSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { check, integer, oneOf, sha256 } from './core.mjs';

export const MAX_BYTES = 128 * 1024 * 1024;
export const MAX_PIXELS = 24 * 1024 * 1024;
const FORMATS = {
  png: ['image/png', 'png_pipe'], jpg: ['image/jpeg', 'jpeg_pipe'], webp: ['image/webp', 'webp_pipe'],
  mp4: ['video/mp4', 'mov'], mov: ['video/quicktime', 'mov'], webm: ['video/webm', 'matroska'],
};

export function fileFormat(file) {
  const stat = statSync(file);
  check(stat.isFile() && stat.size > 0 && stat.size <= MAX_BYTES, 'Expected a non-empty media file up to 128 MiB.');
  const bytes = Buffer.alloc(16);
  const fd = openSync(file, 'r');
  try { readSync(fd, bytes); } finally { closeSync(fd); }
  const header = bytes.toString('hex');
  if (header.startsWith('89504e470d0a1a0a')) return 'png';
  if (header.startsWith('ffd8ff')) return 'jpg';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (bytes.toString('ascii', 4, 8) === 'ftyp') return bytes.toString('ascii', 8, 12) === 'qt  ' ? 'mov' : 'mp4';
  if (header.startsWith('1a45dfa3')) return 'webm';
  throw new Error('Unsupported media. Use PNG, JPEG, WebP, MP4, MOV or WebM.');
}

function run(binary, args, input) {
  const result = spawnSync(binary, ['-v', 'error', ...args], {
    input, timeout: 60_000, maxBuffer: MAX_BYTES, windowsHide: true,
  });
  check(result.error?.code !== 'ENOENT', 'Install FFmpeg with ffprobe and put both on PATH.');
  check(!result.error && result.status === 0, binary + ' could not process this file. ' +
    (result.error?.code || result.stderr?.toString().slice(-300) || 'Check the media format.'));
  return result.stdout;
}

function source(file, ext) {
  return ['-protocol_whitelist', 'file', '-f', FORMATS[ext][1], '-i', resolve(file)];
}

export function inspect(file) {
  const ext = fileFormat(file);
  const mime = FORMATS[ext][0];
  const type = mime.split('/')[0];
  const info = JSON.parse(run('ffprobe', [
    '-select_streams', 'v:0', '-show_entries', 'stream=width,height,pix_fmt:format=duration', '-of', 'json',
    ...source(file, ext),
  ]));
  const { width, height, pix_fmt: format } = info.streams?.[0] ?? {};
  check(width > 0 && height > 0 && width * height <= MAX_PIXELS && Math.max(width, height) <= 16384,
    'Missing frame or dimensions outside the 24 megapixel / 16384 px limit.');
  const data = { type, ext, mime, width, height, format, sha256: sha256(readFileSync(file)) };
  if (type === 'video') {
    data.seconds = Number(info.format?.duration);
    check(data.seconds > 0 && data.seconds <= 600, 'Use a seekable reference clip of up to ten minutes.');
  }
  return data;
}

export function cropRect(value, media) {
  if (value === undefined) return null;
  const rect = value.split(',').map(s => integer(s.trim(), 0, 16384, 'Crop coordinate'));
  const [x, y, w, h] = rect;
  check(rect.length === 4 && w && h && x + w <= media.width && y + h <= media.height,
    'Use a crop x,y,width,height inside the original image, in source pixels.');
  return rect;
}

// Use a fixed input format and argv, never evaluate a filename or a filter supplied by the project.
export function pixels(file, media, { crop, side, phase } = {}) {
  const width = side ?? crop?.[2] ?? media.width;
  const height = side ?? crop?.[3] ?? media.height;
  const filters = ['format=rgba'];
  if (crop) filters.push('crop=' + [crop[2], crop[3], crop[0], crop[1]].join(':') + ':exact=1');
  if (side) filters.push('scale=' + side + ':' + side + ':flags=area');
  const seek = phase === undefined ? [] : ['-ss', String(phase * media.seconds)];
  const data = run('ffmpeg', ['-xerror', '-threads', '1', '-filter_threads', '1', '-noautorotate', ...seek, ...source(file, media.ext),
    '-frames:v', '1', '-vf', filters.join(','), '-threads', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1']);
  check(data.length === width * height * 4, 'Incomplete decoded frame. Check image or clip timing.');
  return data;
}

export function encodePng(rgba, width, height) {
  check(rgba.length === width * height * 4 && width * height <= MAX_PIXELS, 'Invalid PNG size.');
  return run('ffmpeg', ['-filter_threads', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', width + 'x' + height, '-i', 'pipe:0',
    '-frames:v', '1', '-c:v', 'png', '-threads', '1', '-f', 'image2pipe', 'pipe:1'], rgba);
}

export function alphaRange(rgba) {
  let min = 255, max = 0;
  for (let i = 3; i < rgba.length; i += 4) {
    min = Math.min(min, rgba[i]);
    max = Math.max(max, rgba[i]);
  }
  return { min, max };
}

export const MODELS = { '2.1': 'gemini-nano-banana-2.1', '3': 'gemini-nano-banana-3' };
export const OMNI = 'gemini-omni-1.2-flash';
// Google Gemini image generation guide, "Aspect ratios and image size". Keep the two grids separate.
// Each row holds the two 2K canvases in model order 2.1, 3. Their 4K canvases double both axes.
const GRID = {
  '1:1': [[2048, 2048], [2048, 2048]], '1:4': [[1024, 4096], [1024, 4096]],
  '1:8': [[768, 6144], [704, 5632]], '2:3': [[1696, 2528], [1664, 2496]],
  '3:4': [[1792, 2400], [1752, 2336]], '4:5': [[1856, 2304], [1817, 2272]],
  '9:16': [[1536, 2752], [1530, 2720]], '21:9': [[3168, 1344], [3061, 1312]],
};
for (const [ratio, sizes] of Object.entries(GRID)) {
  if (ratio !== '1:1' && ratio !== '21:9') GRID[ratio.split(':').reverse().join(':')] = sizes.map(([w, h]) => [h, w]);
}
export const ASPECTS = Object.keys(GRID);
export function canvas(model, quality, aspect) {
  oneOf(model, Object.keys(MODELS), 'Image model');
  oneOf(quality, ['2K', '4K'], 'Quality');
  oneOf(aspect, ASPECTS, 'Aspect ratio');
  const [width, height] = GRID[aspect][model === '3' ? 1 : 0].map(n => n * (quality === '4K' ? 2 : 1));
  return { quality, aspect, width, height };
}

// Other suppliers can use their own aspect ratios and pixel grids.
export function targetCanvas(supplier, model, quality, aspect) {
  oneOf(model, Object.keys(MODELS), 'Image model');
  oneOf(quality, ['2K', '4K'], 'Quality');
  if (['gemini', 'flow'].includes(supplier)) return canvas(model, quality, aspect);
  check(typeof aspect === 'string' && /^[1-9]\d{0,3}:[1-9]\d{0,3}$/.test(aspect), 'Use a width:height aspect ratio.');
  const [w, h] = aspect.split(':').map(Number);
  check(Math.max(w / h, h / w) <= 8, 'Use an aspect ratio between 1:8 and 8:1.');
  const edge = quality === '4K' ? 4096 : 2048;
  const factor = edge / Math.max(w, h);
  return { quality, aspect, width: Math.round(w * factor), height: Math.round(h * factor) };
}

export function qualityReport(media, target, rgba) {
  const { width, height } = media;
  const aspectError = Math.abs((width / height) / (target.width / target.height) - 1);
  const alpha = alphaRange(rgba);
  const checks = {
    resolution: width >= target.width && height >= target.height,
    aspect: aspectError <= 0.02,
    visible: alpha.max > 0,
    ...(target.transparent ? { transparency: media.ext === 'png' && alpha.min === 0 && alpha.max === 255 } : {}),
  };
  return { pass: Object.values(checks).every(Boolean), target, actual: { width, height, alpha }, checks };
}
