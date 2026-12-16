import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { check, integer, oneOf, sha256 } from './core.mjs';
import { canvas, MAX_BYTES, MODELS, OMNI } from './media.mjs';

const API = 'https://generativelanguage.googleapis.com/v1beta';
const MAX_INLINE = 20 * 1024 * 1024;

export function payload(request, files) {
  check(request.supplier === 'gemini', 'Only explicit Gemini jobs can use the Google API.');
  const video = request.type === 'video';
  oneOf(request.type, ['image', 'video'], 'Job type');
  check(Array.isArray(files) && (video ? files.length === 1 : files.length <= 14), 'Invalid reference count.');
  check(typeof request.prompt === 'string' && request.prompt.trim(), 'Missing prompt.');
  const model = video ? OMNI : MODELS[request.imageModel];
  check(model && model === request.model, 'Unsupported Gemini model.');
  let response_format;
  if (video) {
    response_format = { type: 'video', duration: integer(request.seconds, 3, 15, 'Duration') + 's', delivery: 'uri' };
  } else {
    const { quality, aspect, transparent } = request.target;
    const target = canvas(request.imageModel, quality, aspect);
    check(request.target.width === target.width && request.target.height === target.height, 'Modified image size in request.');
    check(!transparent || request.imageModel === '3', 'Native transparency needs Nano Banana 3.');
    response_format = { type: 'image', image_size: quality, aspect_ratio: aspect, mime_type: 'image/png' };
    if (transparent) response_format.background = 'transparent';
  }
  let size = 0;
  const input = files.map(({ file, media }) => {
    const data = readFileSync(file);
    size += Math.ceil(data.length / 3) * 4;
    check(size < MAX_INLINE, 'Inline input exceeds the 20 MiB request budget. Select fewer or smaller references.');
    check(sha256(data) === media.sha256, 'Input changed after planning. Prepare another job.');
    return { type: 'image', mime_type: oneOf(media.mime, ['image/png', 'image/jpeg', 'image/webp'], 'Reference type'),
      data: data.toString('base64') };
  });
  input.push({ type: 'text', text: request.prompt });
  const body = JSON.stringify({ model, input, response_format, store: false });
  check(Buffer.byteLength(body) <= MAX_INLINE, 'Request exceeds 20 MiB. Select smaller references.');
  return body;
}

async function limited(response, limit) {
  check(response.ok, 'Gemini returned HTTP ' + response.status +
    '. Check model access, input size, quota and billing before starting another job.');
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    check(size <= limit, 'Google response exceeded the size limit.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function decode(bytes) {
  try { return JSON.parse(bytes.toString('utf8')); }
  catch { throw new Error('Invalid response from the Google API.'); }
}

// Accept only a Files API id. Never forward the key to a URL or redirect from a response.
export function googleFileId(uri) {
  const match = /^(?:https:\/\/generativelanguage\.googleapis\.com\/v1beta\/)?files\/([a-zA-Z0-9_-]+)(?::download\?alt=media)?$/.exec(uri);
  check(match, 'Unrecognized Google file URI. No download attempted.');
  return match[1];
}

export async function callGoogle(body, type, key, { send = fetch, sleep = delay } = {}) {
  const headers = { 'x-goog-api-key': key };
  const signal = AbortSignal.timeout(600_000);
  const options = { headers, signal, redirect: 'error' };
  const response = await send(API + '/interactions', {
    ...options, method: 'POST', body,
    headers: { ...headers, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
  });
  const data = decode(await limited(response, 2 * MAX_BYTES));
  check(!data.status || data.status === 'completed', 'Google generation did not complete. Check the provider before retrying.');
  const outputs = (data.steps ?? []).filter(step => step.type === 'model_output')
    .flatMap(step => step.content ?? []).filter(item => item.type === type);
  check(outputs.length === 1, 'Expected one ' + type + ' from Google. Review the provider response or safety status.');
  const item = outputs[0];
  const mime = type === 'image' ? 'image/png' : 'video/mp4';
  check(!item.mime_type || item.mime_type === mime, 'Unexpected output media type.');
  let bytes;
  if (item.data) {
    check(typeof item.data === 'string' && /^[a-zA-Z0-9+/]+={0,2}$/.test(item.data), 'Malformed inline media.');
    bytes = Buffer.from(item.data, 'base64');
  } else {
    const file = API + '/files/' + googleFileId(item.uri);
    for (let poll = 0; poll < 60; poll++) {
      const status = decode(await limited(await send(file, options), 1024 * 1024));
      if (status.state === 'ACTIVE') {
        bytes = await limited(await send(file + ':download?alt=media', options), MAX_BYTES);
        break;
      }
      check(status.state === 'PROCESSING', 'Google file is unavailable. Check the provider before retrying.');
      await sleep(5000, undefined, { signal });
    }
  }
  check(bytes?.length && bytes.length <= MAX_BYTES, 'No usable output from Google within the time and size limits.');
  return { bytes, interaction: data.id ?? null, mime };
}
