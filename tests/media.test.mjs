import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fixture, invoke, matrix, setup } from './helpers.mjs';
import { read, write } from '../skills/spine-hero/scripts/lib/core.mjs';
import { addReference, reference } from '../skills/spine-hero/scripts/lib/bank.mjs';
import { compare } from '../skills/spine-hero/scripts/lib/compare.mjs';
import { ASPECTS, canvas, encodePng, inspect, pixels, qualityReport } from '../skills/spine-hero/scripts/lib/media.mjs';

test('bank preserves private originals, tag filters, lossless crops, hashes, archive and restore', async t => {
  const ws = await setup(t);
  const input = fixture(ws, '-a; [1].png');
  const source = invoke(ws, ['ref', 'add', 'full', input, '--role', 'identity', '--source', 'studio']);
  assert.equal(source.rights, 'review-only');
  assert.equal(source.originalSha256, source.media.sha256);
  const first = invoke(ws, ['ref', 'show', 'full']);
  assert.deepEqual(readFileSync(input), readFileSync(first.file));
  const detail = invoke(ws, ['ref', 'add', 'badge', input, '--role', 'part', '--crop', '61,68,99,47', '--tags', 'a,b', '--rights', 'owned']);
  assert.equal(detail.originalSha256, source.media.sha256);
  assert.notEqual(detail.media.sha256, detail.originalSha256);
  assert.deepEqual([detail.media.width, detail.media.height], [99, 47]);
  const stored = reference(ws, 'badge');
  assert.deepEqual(pixels(stored.file, stored.media), pixels(input, source.media, { crop: detail.crop }));
  assert.deepEqual(invoke(ws, ['ref', 'list', '--tag', 'b', '--role', 'part']).map(r => r.id), ['badge']);
  assert.deepEqual(invoke(ws, ['ref', 'verify']).verified, ['badge', 'full']);
  assert.ok(invoke(ws, ['ref', 'archive', 'badge']).archived);
  assert.equal(invoke(ws, ['ref', 'list']).length, 1);
  assert.match(invoke(ws, ['ref', 'add', 'badge', input, '--role', 'style'], 2).error, /archived/);
  assert.equal(invoke(ws, ['ref', 'restore', 'badge']).archived, false);
  assert.equal(invoke(ws, ['ref', 'show', 'badge']).media.sha256, detail.media.sha256);
  assert.match(invoke(ws, ['ref', 'add', 'full', input, '--role', 'identity'], 2).error, /exists/);
  writeFileSync(first.file, encodePng(matrix(320, 320, { blue: true }), 320, 320));
  assert.match(invoke(ws, ['ref', 'verify'], 2).error, /changed/);
  assert.match(invoke(ws, ['compare', input, '--refs', 'full'], 2).error, /changed/);
});

test('rejects mislabeled input, empty or out-of-frame crops and restricted generation', async t => {
  const ws = await setup(t);
  const input = fixture(ws);
  const bad = join(ws.root, 'bad.png');
  write(bad, 'not a picture');
  assert.throws(() => addReference(ws, 'bad', bad, { role: 'style' }), /Unsupported/);
  assert.throws(() => addReference(ws, 'bad', input, { role: 'motion' }), /Videos/);
  assert.throws(() => addReference(ws, 'bad', input, { role: 'part', crop: '319,0,2,2' }), /inside/);
  assert.throws(() => addReference(ws, 'bad', input, { role: 'part', crop: '1,1,1,1' }), /visible/);
  assert.equal(existsSync(ws.path('references', 'bad')), false);
  addReference(ws, 'local', input, { role: 'style' });
  assert.match(invoke(ws, ['create', 'job', '--refs', 'local', '--brief', 'test'], 2).error, /review-only/);
  assert.equal(existsSync(ws.path('jobs', 'job')), false);
});

test('distinguishes score, evidence, and exact registration including a single changed pixel', async t => {
  const ws = await setup(t);
  const file = fixture(ws);
  const color = fixture(ws, 'other.png', 320, 320, { blue: true });
  addReference(ws, 'face', file, { role: 'identity' });
  addReference(ws, 'swatch', file, { role: 'palette', crop: '50,60,30,40' });
  addReference(ws, 'other', color, { role: 'palette' });
  const a = compare(ws, file, { refs: 'face,other', 'min-score': '75' });
  assert.equal(a.results[0].similarity, 100);
  assert.equal(a.results[0].confidence.band, 'high');
  assert.equal(a.results[1].similarity, 0);
  assert.equal(a.results[1].confidence.band, 'high');
  assert.equal(a.pass, false);
  assert.deepEqual(read(a.report).results, a.results);
  const crop = invoke(ws, ['compare', file, '--refs', 'swatch', '--crop', '50,60,30,40', '--min-confidence', '70'], 1);
  assert.equal(crop.results[0].similarity, 100);
  assert.equal(crop.results[0].confidence.band, 'low');
  assert.equal(compare(ws, file, { refs: 'face', registered: true }).pass, true);
  const altered = matrix(320, 320);
  altered[(200 * 320 + 51) * 4] -= 1;
  altered[0] = 100; // fully transparent RGB is immaterial
  writeFileSync(file, encodePng(altered, 320, 320));
  const result = invoke(ws, ['compare', file, '--refs', 'face', '--registered'], 1).results[0];
  assert.deepEqual(result.registration, { exact: false, changedPixels: 1, maxChannelDelta: 1, bounds: [51, 200, 1, 1] });
  assert.throws(() => compare(ws, file, { refs: 'swatch', registered: true }), /identical/);
});

test('JPEG and WebP based on actual format, not a filename', async t => {
  const ws = await setup(t);
  const file = fixture(ws);
  for (const ext of ['jpg', 'webp']) {
    const target = join(ws.root, 'example-' + ext + '.bin');
    // A one-pixel codec fixture. FFmpeg has a built-in WebP decoder but may lack the optional libwebp encoder.
    if (ext === 'webp') write(target, Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64'));
    else execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-frames:v', '1', '-c:v', 'mjpeg', '-f', 'image2', target]);
    const entry = addReference(ws, ext, target, { role: 'outfit' });
    assert.equal(entry.media.ext, ext);
    assert.equal(compare(ws, target, { refs: ext, registered: true }).pass, true);
  }
});

test('compares short motion files at eight matched phases and rejects mixing media', async t => {
  const ws = await setup(t);
  const png = fixture(ws, 'frame.png', 96);
  const movie = join(ws.root, 'clip.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-loop', '1', '-i', png, '-t', '1', '-r', '8', '-pix_fmt', 'yuv420p', '-c:v', 'mpeg4', movie]);
  addReference(ws, 'clip', movie, { role: 'motion' });
  const result = compare(ws, movie, { refs: 'clip' }).results[0];
  assert.equal(result.similarity, 100);
  assert.equal(result.samples.length, 8);
  assert.equal(result.durationRatio, 1);
  assert.ok(result.confidence.score < 80);
  assert.throws(() => compare(ws, png, { refs: 'clip' }), /same media type/);
});

test('presets keep distinct model geometry, alpha and resolution independent of quality review', async t => {
  assert.equal(ASPECTS.length, 14);
  for (const model of ['2.1', '3']) for (const aspect of ASPECTS) {
    const normal = canvas(model, '2K', aspect), large = canvas(model, '4K', aspect);
    assert.equal(large.width, normal.width * 2);
    assert.equal(large.height, normal.height * 2);
    const ok = qualityReport(normal, { ...normal, transparent: false }, Buffer.from([1, 2, 3, 255]));
    assert.ok(ok.pass);
    assert.ok(!qualityReport(normal, large, Buffer.from([1, 2, 3, 255])).pass);
  }
  assert.equal(canvas('3', '4K', '9:16').height, 5440);
  assert.equal(canvas('2.1', '4K', '9:16').height, 5504);
  const ws = await setup(t);
  const small = fixture(ws, 'low.png', 128, 128, { opaque: true });
  const report = invoke(ws, ['quality', small, '--transparent'], 1);
  assert.deepEqual(report.checks, { resolution: false, aspect: true, visible: true, transparency: false });
  invoke(ws, ['create', 'small', '--brief', 'Test']);
  const imported = invoke(ws, ['import', 'small', small], 1);
  assert.equal(invoke(ws, ['status', 'small'], 1).state, 'quality-failed');
  assert.equal(imported.media.sha256, inspect(small).sha256);
  assert.match(invoke(ws, ['approve', 'small', '--sha256', imported.media.sha256], 2).error, /quality/);
  assert.match(invoke(ws, ['import', 'small', small], 2).error, /exists/);
});

test('the 4K path decodes a complete RGBA master and detects an undersized or misframed supplier export', async t => {
  const ws = await setup(t, { quality: '4K', image: 'manual' });
  const image = fixture(ws, '4k.png', 4096);
  assert.equal(invoke(ws, ['quality', image, '--transparent']).pass, true);
  assert.equal(invoke(ws, ['quality', image, '--aspect', '3:4'], 1).checks.aspect, false);
  const local = invoke(ws, ['create', 'custom', '--aspect', '5:7', '--brief', 'A text-only request']);
  assert.deepEqual(local.request.target, { quality: '4K', aspect: '5:7', width: 2926, height: 4096, transparent: false });
  assert.equal(local.request.model, null);
  const first = invoke(ws, ['create', 'large', '--brief', 'An approved source', '--transparent']);
  assert.deepEqual(first.request.refs, []);
  const imported = invoke(ws, ['import', 'large', image]);
  assert.ok(imported.quality.pass);
  assert.equal(imported.media.width, 4096);
  assert.equal(imported.media.sha256, inspect(image).sha256);
});
