import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { check, entries, integer, list, name, oneOf, publish, read, sha256, write } from './core.mjs';
import { reference } from './bank.mjs';
import { targetCanvas, fileFormat, inspect, MODELS, pixels, qualityReport } from './media.mjs';
import { settings, videoPreset } from './setup.mjs';
import { callGoogle, payload } from './google.mjs';

const now = () => new Date().toISOString();
const jobPath = (ws, id, ...paths) => ws.path('jobs', name(id), ...paths);

function subject(value) {
  check(typeof value === 'string' && value.trim() && value.length <= 12000, 'Supply a character or motion brief with --brief (up to 12000 characters).');
  return value.trim();
}

export function targetFor(config, options) {
  const model = options['image-model'] ?? config.imageModel;
  const quality = (options.quality ?? config.quality).toUpperCase();
  return { ...targetCanvas(config.image, model, quality, options.aspect ?? config.aspect), transparent: !!options.transparent };
}

export function measure(file, target) {
  const media = inspect(file);
  check(media.type === 'image', 'Quality presets apply to still masters.');
  return qualityReport(media, target, pixels(file, media));
}

function saveRequest(ws, request) {
  const dir = jobPath(ws, request.id);
  return publish(dir, stage => {
    write(join(stage, 'request.json'), request);
    if (request.type === 'beats') {
      write(join(stage, 'beats.json'), { source: { kind: 'manual', master: request.from.id },
        fps: 24, seconds: request.seconds, action: request.prompt, beats: [], assumptions: [] });
    }
    const next = request.type === 'beats' ? 'Author contacts and timing in beats.json. No video requested.' :
      request.supplier === 'gemini' ? 'Review request.json and attachments. Only generate with explicit cost and upload approval.' :
      'Use the selected supplier, then import ' + request.id + ' FILE. No API call was made.';
    return { request, path: join(dir, 'request.json'), next };
  });
}

export function create(ws, id, options) {
  const config = settings(ws.config());
  const imageModel = options['image-model'] ?? config.imageModel;
  const target = targetFor(config, options);
  check(!(config.image === 'gemini' && imageModel === '2.1' && target.transparent),
    'Gemini 2.1 has no native transparency. Use an opaque master and register a separately prepared cutout, or choose 3.');
  const ids = list(options.refs);
  check(config.image !== 'gemini' || ids.length <= 14, 'Gemini accepts up to 14 reference images.');
  const refs = ids.map(id => {
    const ref = reference(ws, id);
    check(ref.media.type === 'image', 'Motion references are for timing. Select still references for a master.');
    check(ref.rights !== 'review-only', id + ' is review-only. Use it for local comparison only.');
    return { id, role: ref.role, sha256: ref.media.sha256, attachment: 'references/' + id + '/media.' + ref.media.ext };
  });
  const google = ['gemini', 'flow'].includes(config.image);
  const request = { schema: 1, id: name(id), type: 'image', created: now(), supplier: config.image,
    imageModel: google ? imageModel : null, model: google ? MODELS[imageModel] : null, target, refs, prompt: subject(options.brief) };
  return saveRequest(ws, request);
}

export function loadJob(ws, id) {
  const request = read(jobPath(ws, id, 'request.json'));
  check(request.schema === 1 && request.id === id, 'Invalid request for ' + id);
  oneOf(request.type, ['image', 'video', 'beats'], 'Job type');
  return request;
}

export function output(ws, id, approved = false) {
  const result = read(jobPath(ws, id, 'result', 'result.json'));
  const ext = oneOf(result.media?.ext, ['png', 'jpg', 'webp', 'mp4', 'mov', 'webm'], 'Output format');
  const file = jobPath(ws, id, 'result', 'master.' + ext);
  check(fileFormat(file) === ext && sha256(readFileSync(file)) === result.media.sha256, 'Output changed after import for ' + id);
  if (approved) {
    check(existsSync(jobPath(ws, id, 'approval.json')), 'Review and approve ' + id + ' first.');
    const approval = read(jobPath(ws, id, 'approval.json'));
    check(result.quality.pass && approval.sha256 === result.media.sha256, 'Approval does not match the output.');
  }
  return { ...result, file };
}

export function motion(ws, id, options) {
  const config = settings(ws.config()), { video } = config;
  const master = output(ws, name(options.from, 'Master job id'), true);
  check(master.media.type === 'image', 'Use an approved still as the motion source.');
  const google = ['flow', 'gemini'].includes(video);
  const veo = config.videoModel === 'veo-3.1-lite';
  const seconds = integer(options.seconds ?? (veo ? 8 : 4), google ? 3 : 1, google ? 15 : 600, 'Duration');
  check(!veo || seconds === 8, 'Veo 3.1 Lite in Flow requires an 8-second clip.');
  return saveRequest(ws, { schema: 1, id: name(id), created: now(), type: video === 'off' ? 'beats' : 'video',
    from: { id: options.from, sha256: master.media.sha256, attachment: 'jobs/' + options.from + '/result/master.' + master.media.ext },
    supplier: video, model: videoPreset(config), seconds,
    prompt: subject(options.brief) });
}

export function storeMedia(ws, request, bytes, origin) {
  const dir = jobPath(ws, request.id, 'result');
  check(request.type !== 'beats', 'Video is off. Edit beats.json directly.');
  return publish(dir, stage => {
    const ext = origin.ext;
    const dest = join(stage, 'master.' + ext);
    write(dest, bytes);
    const media = inspect(dest);
    check(media.type === request.type && media.ext === ext, 'Output type does not match request.');
    const frame = pixels(dest, media, { side: media.type === 'video' ? 96 : undefined });
    const quality = media.type === 'image' ? qualityReport(media, request.target, frame) :
      { pass: true, seconds: media.seconds, requestedSeconds: request.seconds, timingReviewRequired: true };
    const result = { id: request.id, received: now(), source: origin.source, interaction: origin.interaction ?? null,
      media, quality };
    write(join(stage, 'result.json'), result);
    return { ...result, file: join(dir, 'master.' + ext), next: quality.pass ?
      'Inspect the output and compare the selected references before approval.' :
      'Quality checks failed. The original is retained for review. Use another id for a revision.' };
  });
}

export function importMedia(ws, id, file) {
  const request = loadJob(ws, id);
  const ext = fileFormat(file);
  return storeMedia(ws, request, readFileSync(file), { source: 'local', ext });
}

function resolveInputs(ws, request) {
  if (request.type === 'video') {
    const source = output(ws, request.from.id, true);
    check(source.media.sha256 === request.from.sha256 && source.media.type === 'image', 'Starting frame changed.');
    return [source];
  }
  return request.refs.map(item => {
    const ref = reference(ws, item.id);
    check(ref.rights !== 'review-only' && ref.media.sha256 === item.sha256 && ref.role === item.role,
      'Reference ' + ref.id + ' changed or is restricted. No upload.');
    return ref;
  });
}

export async function generate(ws, id, options, transport) {
  const request = loadJob(ws, id);
  check(options['allow-paid'] === true, 'Generation sends media and may incur costs. Explicit approval and --allow-paid are required.');
  check(request.supplier === 'gemini' && settings(ws.config())[request.type] === 'gemini',
    'This job and the current provider must both select gemini. No automatic fallback.');
  check(!existsSync(jobPath(ws, id, 'result')), 'A result already exists. No paid call made.');
  const attempt = jobPath(ws, id, 'attempt.json');
  check(!existsSync(attempt), 'Already attempted. Check the provider and import any existing result. Use a new id for another paid request.');
  const key = process.env.GEMINI_API_KEY?.trim();
  check(key, 'Set GEMINI_API_KEY in the environment. No paid call made.');
  const body = payload(request, resolveInputs(ws, request));
  // An exclusive, durable marker prevents retries after a timeout, crash or simultaneous invocation.
  write(attempt, { at: now(), model: request.model, payloadSha256: sha256(body) });
  const { bytes, interaction } = await callGoogle(body, request.type, key, transport);
  return storeMedia(ws, request, bytes, { source: 'gemini', ext: request.type === 'image' ? 'png' : 'mp4', interaction });
}

export function approve(ws, id, options) {
  const result = output(ws, id);
  check(result.quality.pass, 'Resolve quality failures before approval.');
  check(options.sha256 === result.media.sha256, 'Record the human decision with --sha256 matching the reviewed output.');
  const approval = { id, approved: now(), sha256: options.sha256, note: options.note ?? null };
  write(jobPath(ws, id, 'approval.json'), approval);
  return approval;
}

export function status(ws, id) {
  if (!id) return entries(ws.path('jobs')).map(key => status(ws, key));
  const job = loadJob(ws, id);
  const state = { id, type: job.type, supplier: job.supplier, path: jobPath(ws, id, 'request.json') };
  if (job.type === 'beats') return { ...state, state: 'manual-timing', file: jobPath(ws, id, 'beats.json') };
  if (!existsSync(jobPath(ws, id, 'result'))) {
    return { ...state, state: existsSync(jobPath(ws, id, 'attempt.json')) ? 'check-provider' : 'planned' };
  }
  const approved = existsSync(jobPath(ws, id, 'approval.json'));
  const result = output(ws, id, approved);
  return { ...state, state: approved ? 'approved' : result.quality.pass ? 'review' : 'quality-failed',
    file: result.file, sha256: result.media.sha256, quality: result.quality };
}
