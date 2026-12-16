import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fixture, setup } from './helpers.mjs';
import { addReference, reference } from '../skills/spine-hero/scripts/lib/bank.mjs';
import { approve, create, generate, importMedia, motion, status } from '../skills/spine-hero/scripts/lib/jobs.mjs';
import { callGoogle, googleFileId } from '../skills/spine-hero/scripts/lib/google.mjs';
import { initialize } from '../skills/spine-hero/scripts/lib/setup.mjs';

const key = 'fixture-token';
const allowed = { 'allow-paid': true };
const response = block => Response.json({
  id: 'interaction-test', status: 'completed',
  steps: [{ type: 'user_input', content: [{ type: 'image', data: 'ignored' }] },
    { type: 'thought', content: [{ type: 'image', data: 'ignored' }] },
    { type: 'model_output', content: [block] }],
});

function testKey(t, value = key) {
  const prior = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = value;
  t.after(() => {
    if (prior === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prior;
  });
}

for (const model of ['2.1', '3']) test('one explicit Google request for Nano Banana ' + model, async t => {
  testKey(t);
  const ws = await setup(t, { image: 'gemini', 'image-model': model, quality: '4K', aspect: '2:3' });
  const a = fixture(ws, 'a.png', 96), b = fixture(ws, 'b.png', 128);
  addReference(ws, 'a', a, { role: 'style', rights: 'licensed' });
  addReference(ws, 'b', b, { role: 'identity', rights: 'owned' });
  const plan = create(ws, 'new', { brief: 'A traveler', refs: 'a,b', transparent: model === '3' });
  assert.equal(plan.request.model, 'gemini-nano-banana-' + model);
  let count = 0;
  const transport = {
    async send(url, options) {
      count++;
      assert.equal(options.method, 'POST');
      assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/interactions');
      assert.equal(options.redirect, 'error');
      assert.equal(options.headers['x-goog-api-key'], key);
      assert.equal(options.headers['Api-Revision'], '2026-05-20');
      const body = JSON.parse(options.body);
      assert.equal(body.store, false);
      assert.equal(body.model, plan.request.model);
      assert.deepEqual(body.response_format, { type: 'image', image_size: '4K', aspect_ratio: '2:3',
        mime_type: 'image/png', ...(model === '3' ? { background: 'transparent' } : {}) });
      assert.deepEqual(body.input.map(block => block.type), ['image', 'image', 'text']);
      assert.deepEqual(Buffer.from(body.input[0].data, 'base64'), readFileSync(a));
      assert.deepEqual(Buffer.from(body.input[1].data, 'base64'), readFileSync(b));
      assert.equal(body.input[2].text, 'A traveler');
      return response({ type: 'image', mime_type: 'image/png', data: readFileSync(b).toString('base64') });
    },
  };
  await assert.rejects(generate(ws, 'new', {}, transport), /allow-paid/);
  assert.equal(count, 0);
  const result = await generate(ws, 'new', allowed, transport);
  assert.equal(result.quality.pass, false); // a preview never counts as a 4K master
  assert.equal(result.interaction, 'interaction-test');
  assert.equal(count, 1);
  assert.ok(!readFileSync(ws.path('jobs', 'new', 'attempt.json'), 'utf8').includes(key));
  await assert.rejects(generate(ws, 'new', allowed, transport), /already exists/);
  assert.equal(count, 1);
});

test('missing key, changed files, wrong provider and unsupported features cannot trigger a request', async t => {
  testKey(t, '');
  const ws = await setup(t, { image: 'gemini', 'image-model': '2.1' });
  const transport = { send: () => assert.fail('Unexpected call') };
  assert.throws(() => create(ws, 'bad', { brief: 'Test', transparent: true }), /transparency/);
  const file = fixture(ws);
  addReference(ws, 'ref', file, { role: 'pose', rights: 'owned' });
  create(ws, 'test', { brief: 'test', refs: 'ref' });
  await assert.rejects(generate(ws, 'test', allowed, transport), /GEMINI_API_KEY/);
  process.env.GEMINI_API_KEY = key;
  writeFileSync(reference(ws, 'ref').file, 'modified');
  await assert.rejects(generate(ws, 'test', allowed, transport), /changed|Unsupported/);
  assert.equal(existsSync(ws.path('jobs', 'test', 'attempt.json')), false);
  await initialize(ws, { image: 'flow', yes: true });
  create(ws, 'manual', { brief: 'test' });
  await assert.rejects(generate(ws, 'manual', allowed, transport), /must both select/);
  await assert.rejects(generate(ws, 'test', allowed, transport), /must both select/);
});

test('prevents duplicate paid submissions after a time-out, quota error, or concurrent invocation', async t => {
  testKey(t);
  const ws = await setup(t, { image: 'gemini' });
  for (const id of ['quota', 'timeout']) {
    create(ws, id, { brief: 'An original character' });
    let count = 0;
    const transport = { async send(url, options) {
      assert.deepEqual(JSON.parse(options.body).input, [{ type: 'text', text: 'An original character' }]);
      count++;
      if (id === 'timeout') throw new Error('timeout');
      return Response.json({ error: { message: 'do not echo' } }, { status: 429 });
    }};
    const one = generate(ws, id, allowed, transport);
    const two = generate(ws, id, allowed, transport);
    const results = await Promise.allSettled([one, two]);
    assert.match(results[0].reason.message, /429|timeout/);
    assert.doesNotMatch(results[0].reason.message, /do not echo/);
    assert.match(results[1].reason.message, /Already attempted/);
    await assert.rejects(generate(ws, id, allowed, transport), /Already attempted/);
    assert.equal(count, 1);
    assert.equal(status(ws, id).state, 'check-provider');
  }
});

test('video supports a confirmed master, a bounded file poll, and no repeated generation', async t => {
  testKey(t);
  const ws = await setup(t, { video: 'gemini' });
  const image = fixture(ws, 'start.png', 2048);
  create(ws, 'master', { brief: 'Test' });
  const imported = importMedia(ws, 'master', image);
  const args = { from: 'master', brief: 'Walk in profile', seconds: '4' };
  assert.throws(() => motion(ws, 'walk', args), /approve/);
  approve(ws, 'master', { sha256: imported.media.sha256 });
  assert.throws(() => motion(ws, 'bad', { ...args, seconds: '20' }), /Duration/);
  const request = motion(ws, 'walk', args).request;
  assert.equal(request.model, 'gemini-omni-1.2-flash');
  const movie = join(ws.root, 'out.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-loop', '1', '-i', image, '-vf', 'scale=64:64',
    '-t', '4', '-r', '8', '-c:v', 'mpeg4', movie]);
  const calls = [];
  const result = await generate(ws, 'walk', allowed, {
    sleep: async () => {},
    async send(url, options) {
      assert.equal(options.headers['x-goog-api-key'], key);
      assert.equal(options.redirect, 'error');
      calls.push(url);
      if (calls.length === 1) {
        const body = JSON.parse(options.body);
        assert.equal(body.model, request.model);
        assert.equal(body.input[0].mime_type, 'image/png');
        assert.equal(body.input[1].text, args.brief);
        assert.deepEqual(body.response_format, { type: 'video', duration: '4s', delivery: 'uri' });
        return response({ type: 'video', uri: 'https://generativelanguage.googleapis.com/v1beta/files/test-123:download?alt=media' });
      }
      if (url.endsWith('test-123')) return Response.json({ state: calls.length === 2 ? 'PROCESSING' : 'ACTIVE' });
      return new Response(readFileSync(movie));
    },
  });
  assert.equal(calls.length, 4);
  assert.equal(calls.at(-1), 'https://generativelanguage.googleapis.com/v1beta/files/test-123:download?alt=media');
  assert.equal(result.media.seconds, 4);
  assert.ok(result.quality.timingReviewRequired);
});

test('rejects hostile file URIs, redirects, absent media and provider errors without retrying', async () => {
  assert.equal(googleFileId('files/test2'), 'test2');
  for (const uri of ['https://invalid.example/files/a', 'files/../secret', 'files/x?key=none', 'files/a/b', 'file:///tmp/test'])
    assert.throws(() => googleFileId(uri), /Unrecognized/);
  for (const [factory, reason] of [
    [() => response({ type: 'image', uri: 'https://invalid.example/test' }), /Unrecognized/],
    [() => Response.redirect('https://invalid.example/test'), /HTTP 302/],
    [() => Response.json({ status: 'failed' }), /did not complete/],
    [() => Response.json({ steps: [] }), /Expected one/],
    [() => response({ type: 'image', data: 'invalid!' }), /Malformed/],
  ]) {
    let count = 0;
    await assert.rejects(callGoogle('{}', 'image', key, { send: async () => { count++; return factory(); } }), reason);
    assert.equal(count, 1);
  }
});
