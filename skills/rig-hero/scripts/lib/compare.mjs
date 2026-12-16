import { randomUUID } from 'node:crypto';
import { check, integer, list, write } from './core.mjs';
import { cropRect, inspect, pixels } from './media.mjs';
import { reference } from './bank.mjs';

const SIDE = 96;
const round = value => Math.round(value * 100) / 100;
const percent = score => round(100 * Math.max(0, Math.min(1, score)));
const mean = xs => xs.reduce((sum, n) => sum + n, 0) / xs.length;

// The default is a coarse visual comparison, not a learned identity or style classifier.
const WEIGHTS = {
  palette: { palette: 1 },
  style: { palette: .65, detail: .35 },
  pose: { silhouette: .55, edges: .35, layout: .1 },
  composition: { silhouette: .25, edges: .35, layout: .4 },
  motion: { silhouette: .4, edges: .35, layout: .25 },
  default: { palette: .2, silhouette: .25, layout: .35, edges: .2 },
};

function describe(bytes) {
  const size = SIDE * SIDE;
  const colors = new Float64Array(512);
  const light = new Float64Array(size);
  const edges = new Float64Array(size);
  let count = 0, edgeSum = 0, transparent = false, variance = 0, sum = 0;
  for (let i = 0; i < size; i++) {
    const j = i * 4;
    const a = bytes[j + 3] / 255;
    const r = bytes[j], g = bytes[j + 1], b = bytes[j + 2];
    const y = (.2126 * r + .7152 * g + .0722 * b) / 255;
    colors[((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5)] += a;
    count += a;
    if (a < .99) transparent = true;
    light[i] = y * a + .5 * (1 - a);
    variance += light[i] ** 2;
    sum += light[i];
    const dx = i % SIDE ? Math.abs(light[i] - light[i - 1]) : 0;
    const dy = i >= SIDE ? Math.abs(light[i] - light[i - SIDE]) : 0;
    const ax = i % SIDE ? Math.abs(a - bytes[j - 1] / 255) : 0;
    const ay = i >= SIDE ? Math.abs(a - bytes[j + 3 - SIDE * 4] / 255) : 0;
    edges[i] = Math.max(dx, dy, ax, ay);
    edgeSum += edges[i];
  }
  check(count > 0, 'No visible pixels to compare. Choose a visible element.');
  return { bytes, colors, edges, count, edgeSum, transparent, contrast: Math.sqrt(Math.max(0, variance / size - (sum / size) ** 2)) };
}

function frameMatch(a, b, role) {
  const weights = WEIGHTS[role] ?? WEIGHTS.default;
  let palette = 0, intersection = 0, union = 0, loss = 0, gradient = 0;
  for (let i = 0; i < a.colors.length; i++) {
    palette += Math.min(a.colors[i] / a.count, b.colors[i] / b.count);
  }
  for (let i = 0; i < a.edges.length; i++) {
    const j = i * 4;
    const x = a.bytes[j + 3] / 255, y = b.bytes[j + 3] / 255;
    intersection += Math.min(x, y);
    union += Math.max(x, y);
    gradient += Math.min(a.edges[i], b.edges[i]);
    let delta = 0;
    for (let c = 0; c < 3; c++) delta += Math.abs(a.bytes[j + c] - b.bytes[j + c]) / (3 * 255);
    loss += Math.abs(x - y) + delta * Math.min(x, y);
  }
  const metrics = { palette, layout: 1 - loss / union };
  if (a.transparent || b.transparent) metrics.silhouette = intersection / union;
  if (a.edgeSum + b.edgeSum > 0) {
    metrics.edges = 2 * gradient / (a.edgeSum + b.edgeSum);
    metrics.detail = Math.min(a.edgeSum, b.edgeSum) / Math.max(a.edgeSum, b.edgeSum);
  }
  const used = Object.entries(weights).filter(([id]) => metrics[id] !== undefined);
  const total = used.reduce((sum, [, w]) => sum + w, 0);
  const score = used.reduce((sum, [id, w]) => sum + metrics[id] * w, 0) / total;
  return { score: percent(score), metrics: Object.fromEntries(used.map(([id]) => [id, percent(metrics[id])])) };
}

// Confidence grades the evidence available for these measurements, independently of similarity.
function evidence(candidate, anchor, a, b, role) {
  let score = 100;
  const reasons = [];
  function deduct(amount, reason) { score -= amount; reasons.push({ reason, penalty: amount }); }
  const short = Math.min(candidate.width, candidate.height, anchor.width, anchor.height);
  if (short < 96) deduct(50, 'short side under 96 px');
  else if (short < 256) deduct(20, 'short side under 256 px');
  if (role !== 'palette') {
    const aspect = (candidate.width * anchor.height) / (candidate.height * anchor.width);
    if (Math.max(aspect, 1 / aspect) > 1.15) deduct(20, 'different framing ratios');
    if (Math.min(a.contrast, b.contrast) < .04 && Math.min(a.edgeSum, b.edgeSum) < SIDE)
      deduct(30, 'little visible structure');
    if (a.transparent !== b.transparent) deduct(20, 'one source has a background mask');
    else if (!a.transparent && role !== 'style') deduct(15, 'opaque canvases include the background');
  }
  if (Math.min(a.count, b.count) < SIDE * SIDE * .05) deduct(25, 'very little visible area');
  if (role === 'style') deduct(25, 'palette and detail cannot establish stylistic identity');
  if (role === 'motion') deduct(25, 'sparse frames cannot establish continuous motion');
  score = Math.max(0, score);
  return { score, band: score >= 80 ? 'high' : score >= 55 ? 'medium' : 'low', reasons };
}

function registration(a, b, width) {
  let changed = 0, max = 0, left = width, top = Infinity, right = -1, bottom = -1;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3] && !b[i + 3]) continue;
    const diff = Math.max(...[0, 1, 2, 3].map(c => Math.abs(a[i + c] - b[i + c])));
    if (!diff) continue;
    changed++;
    max = Math.max(diff, max);
    const x = (i / 4) % width, y = Math.floor(i / 4 / width);
    left = Math.min(x, left); top = Math.min(y, top);
    right = Math.max(x, right); bottom = Math.max(y, bottom);
  }
  return { exact: changed === 0, changedPixels: changed, maxChannelDelta: max,
    bounds: changed ? [left, top, right - left + 1, bottom - top + 1] : null };
}

export function compare(ws, file, options) {
  const ids = list(options.refs);
  check(ids.length > 0, 'Select one or more bank entries with --refs id[,id].');
  const media = inspect(file);
  const video = media.type === 'video';
  const crop = cropRect(options.crop, media);
  const registered = !!options.registered;
  check(!video || !registered, 'Registered comparison needs still images.');
  const size = crop ? { width: crop[2], height: crop[3] } : media;
  const phases = video ? Array.from({ length: 8 }, (_, i) => i / 8) : [undefined];
  const frames = phases.map(phase => describe(pixels(file, media, { crop, side: SIDE, phase })));
  const full = registered ? pixels(file, media, { crop }) : null;
  const minScore = integer(options['min-score'] ?? 0, 0, 100, 'Minimum score');
  const minConfidence = integer(options['min-confidence'] ?? 0, 0, 100, 'Minimum confidence');
  const results = ids.map(id => {
    const ref = reference(ws, id);
    check(ref.media.type === media.type, 'Use the same media type as ' + id + '.');
    const anchors = phases.map(phase => describe(pixels(ref.file, ref.media, { side: SIDE, phase })));
    const matches = frames.map((frame, i) => frameMatch(frame, anchors[i], ref.role));
    const confidence = frames.map((frame, i) => evidence(size, ref.media, frame, anchors[i], ref.role))
      .sort((a, b) => a.score - b.score)[0];
    const result = {
      id, role: ref.role, sha256: ref.media.sha256, similarity: round(mean(matches.map(m => m.score))),
      confidence, identicalFile: !crop && media.sha256 === ref.media.sha256,
    };
    if (video) {
      result.durationRatio = round(media.seconds / ref.media.seconds);
      result.samples = matches.map((m, i) => ({ phase: phases[i], ...m }));
      result.weakestPhase = phases[matches.findIndex(m => m.score === Math.min(...matches.map(x => x.score)))];
    } else result.metrics = matches[0].metrics;
    if (registered) {
      check(size.width === ref.media.width && size.height === ref.media.height,
        'Registered comparison requires identical canvas sizes. Do not resize a source to force a pass.');
      result.registration = registration(full, pixels(ref.file, ref.media), size.width);
    }
    result.pass = result.similarity >= minScore && confidence.score >= minConfidence && (!registered || result.registration.exact);
    return result;
  });
  const report = { schema: 1, method: 'visual-v1', candidate: media, crop, minScore, minConfidence, registered,
    pass: results.every(r => r.pass), results, reviewRequired: true,
    note: 'Pass covers requested thresholds only. Confidence grades the evidence for these measurements. Inspect subject, pose and style by eye.' };
  const path = ws.path('reports', randomUUID() + '.json');
  write(path, report);
  return { ...report, report: path };
}
