import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync as readFile, symlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fixture, invoke, project, setup } from './helpers.mjs';
import { read, workspace, write } from '../skills/rig-hero/scripts/lib/core.mjs';
import { inspectMotion } from '../skills/rig-hero/scripts/lib/inspect-motion.mjs';
import { worldTransforms } from '../skills/rig-hero/scripts/lib/pose.mjs';
import { demoScene } from '../skills/rig-hero/scripts/demo/scene.mjs';
import { review } from '../skills/rig-hero/scripts/lib/review.mjs';
import { demo } from '../skills/rig-hero/scripts/demo/project.mjs';


test('default three rounds survive a v1 config, overrides retain the three core challenges', t => {
  const parent = project(t);
  const ws = workspace(demo(parent, {}).directory);
  const config = ws.config();
  assert.equal(config.reviewRounds, 3);
  delete config.reviewRounds;
  write(ws.path('config.json'), config, true);
  assert.equal(invoke(ws, ['init', '--yes', '--dry-run']).config.reviewRounds, 3);
  assert.equal(invoke(ws, ['init', '--yes', '--review-rounds', '5']).config.reviewRounds, 5);
  for (const n of ['0', '11', '3.2', 'NaN']) {
    assert.match(invoke(ws, ['init', '--yes', '--review-rounds', n], 2).error, /Review rounds/);
    assert.throws(() => review(ws, 'dummy', { rounds: n }), /Review rounds/);
  }
  const plan = invoke(ws, ['review', 'dummy', '--require-clear'], 1);
  assert.equal(plan.status, 'needs-review');
  assert.equal(plan.rounds, 5);
  assert.equal(plan.pending, 35);
  const one = review(ws, 'dummy', { rounds: 1 });
  const challenge = read(one.template).rounds[0].challenge;
  assert.match(challenge, /Placement.*Continuity.*Context/);
  assert.equal(one.pending, 7);
  assert.equal(read(one.record).humanApproval, false);
  assert.notEqual(plan.record, one.record);
});

test('job review requires a real capture and unique observations, never grants approval', async t => {
  const ws = await setup(t);
  const file = fixture(ws, 'candidate.png', 2048);
  invoke(ws, ['create', 'runner', '--brief', 'A character for review']);
  const result = invoke(ws, ['import', 'runner', file]);
  assert.equal(result.review.rounds, 3);
  assert.equal(result.review.pending, 3);
  const sheet = read(result.review.template);
  const evidence = join(ws.root, 'review.json');
  const submit = (body, code) => {
    write(evidence, body, true);
    return invoke(ws, ['review', 'runner', '--job', '--evidence', evidence, '--require-clear'], code);
  };
  assert.equal(submit(sheet, 1).status, 'needs-review');
  const missing = { ...sheet, rounds: sheet.rounds.slice(0, 2) };
  assert.match(submit(missing, 2).error, /per round/);
  assert.match(submit({ ...sheet, fingerprint: 'old-revision' }, 2).error, /different subject/);
  const checks = sheet.rounds.map(r => r.checks[0]);
  for (const c of checks) { c.observed = 'Full silhouette, consistent left edge.'; c.verdict = 'clear'; }
  assert.match(submit(sheet, 2).error, /own observation/);
  checks[1].observed = 'Inspected the upper border at double scale.';
  checks[2].observed = 'Checked framing around the lower right corner.';
  checks[2].verdict = 'issue';
  assert.equal(submit(sheet, 1).status, 'blocked');
  checks[2].verdict = 'unverified';
  assert.equal(submit(sheet, 1).pending, 1);
  checks[2].verdict = 'clear';
  checks[2].file = '../outside.png';
  assert.match(submit(sheet, 2).error, /Invalid project path/);
  symlinkSync(file, join(ws.root, 'shortcut.png'));
  checks[2].file = 'shortcut.png';
  assert.match(submit(sheet, 2).error, /link/);
  checks[2].file = relative(ws.root, file);
  const accepted = submit(sheet, 0), record = read(accepted.record);
  assert.equal(accepted.status, 'reviewed');
  assert.equal(invoke(ws, ['review', 'runner', '--job', '--require-clear']).record, accepted.record);
  assert.ok(record.rounds.every(r => r.checks[0].sha256 === result.media.sha256));
  assert.equal(record.humanApproval, false);
  assert.equal(invoke(ws, ['status', 'runner']).state, 'review');
  fixture(ws, 'candidate.png', 2048, 2048, { blue: true });
  assert.match(invoke(ws, ['review', 'runner', '--job', '--require-clear'], 2).error, /Capture has changed/);
  assert.match(submit(record, 2).error, /Capture has changed/);
  assert.equal(read(result.review.template).rounds[0].checks[0].verdict, 'pending');
});

test('later changes to a rig, guide, part, clip or atlas invalidate review', t => {
  const ws = workspace(demo(project(t), {}).directory);
  for (const file of ['rig.json', 'clips.json', 'rig.atlas', 'guide.json', 'images/head.png']) {
    const path = ws.path('rigs', 'dummy', file);
    const original = readFile(path);
    writeFileSync(path, 'changed');
    assert.throws(() => review(ws, 'dummy'), /Changed/);
    writeFileSync(path, original);
  }
  assert.ok(!existsSync(ws.path('reviews')));
});

test('a contact, pin, seam, range or free-bone typo cannot disable a check silently', () => {
  const { dummy, clips } = demoScene();
  for (const rules of [
    { bounds: [20, 10, 5, 0] }, { contacts: [{}] }, { pin: [] }, { pins: [{}] }, { free: ['missing'] },
    { pins: [{ bone: 'hip', target: 'hip', point: [0, 0], to: [0, 0], tolerance: 2 }] },
    { seams: [{ a: 'head', b: 'nonexistent', bone: 'head', radius: 2 }] },
    { floor: { slots: ['far-foot'], y: 0, levels: { typo: 21 }, tolerance: 1 } },
    { floor: { slots: ['far-foot'], y: 0, levels: { 'far-foot': Infinity }, tolerance: 1 } },
    { spacing: [{ clip: null, a: 'near-foot', b: 'far-foot', x: [95, 78] }] },
    { spacing: [{ clip: 'unknown', a: 'near-foot', b: 'far-foot', y: [18, 24] }] },
    { spacing: [{ clip: 'run', a: 'near-foot', b: 'far-foot' }] },
    { spacing: [{ clip: 'run', a: 'near-foot', b: 'wrong', x: [0, 5] }] },
    { contacts: [{ clip: 'run', bone: 'near-foot', point: [0, 0], from: 0, to: 12, floor: 0, tolerance: 1 }] },
  ]) assert.throws(() => inspectMotion(dummy, clips, rules), /Review guide/);
});

test('a planted but reversed stance from the original gesture fails the ankle and knee spacing check', () => {
  const { magic } = demoScene();
  const { rig, clips, guide } = magic;
  const spacing = guide.review.spacing.filter(s => s.clip === 'magic');
  assert.equal(spacing.length, 2);
  assert.deepEqual(inspectMotion(rig, clips, { spacing }).issues, []);
  // Reproduce the reported pose. Both boots still have level, stationary soles.
  const bone = id => rig.bones.find(b => b.name === id);
  bone('hip').y = 634.5;
  for (const [side, x, thigh, foot] of [['near', 9, 18.44858, 1.01226], ['far', -9, .91045, 18.55039]]) {
    Object.assign(bone(side + '-thigh'), { x, y: 0, rotation: thigh });
    bone(side + '-shin').rotation = -19.46084;
    bone(side + '-foot').rotation = foot;
  }
  const contacts = guide.review.contacts.filter(c => c.clip === 'magic').map(c => ({ ...c, floor: 0 }));
  const result = inspectMotion(rig, { magic: clips.magic }, { contacts, spacing });
  assert.ok(result.issues.every(i => i.code.startsWith('pose-spacing-') && i.clip === 'magic'));
  assert.deepEqual(result.issues.filter(i => i.code === 'pose-spacing-x').map(i => i.bone).sort(),
    ['near-foot/far-foot', 'near-shin/far-shin']);
});

test('contact checks preserve nearby starts even at a rounded sample boundary', () => {
  const { dummy, clips, review } = demoScene();
  const contacts = review.contacts.filter(c => c.clip === 'idle').map((c, i) => ({ ...c, from: (i + 1) * 1e-12 }));
  assert.deepEqual(inspectMotion(dummy, clips, { contacts }).issues, []);
  contacts[0].speed = 100;
  const error = inspectMotion(dummy, clips, { contacts }).issues.find(i => i.code === 'foot-slide');
  assert.equal(error.bone, contacts[0].bone);
  assert.equal(error.value, 240);
});

test('scan includes midpoints, attachment offsets, boundaries, loop endpoints and sudden translations', () => {
  const { relay, clips } = demoScene();
  const id = 'near-hand';
  const track = relay.animations.run.bones[id];
  track.translate = [{ time: 0, x: 0, y: 0 }, { time: .001, x: 400, y: 0 },
    { time: .002, x: 0, y: 0 }, { time: clips.run.duration, x: 50, y: 0 }];
  const rules = { bounds: [-80, -100, 160, 1050],
    pins: [{ slot: 'head', point: [0, 0], target: 'head', to: [0, 0], tolerance: 1 }] };
  const report = inspectMotion(relay, clips, rules);
  const codes = report.issues.map(i => i.code);
  for (const expected of ['joint-drift', 'part-gap', 'position-pop', 'pin-miss', 'outside-bounds', 'loop-position']) {
    assert.ok(codes.includes(expected), expected);
  }
  assert.equal(report.issues.find(i => i.code === 'joint-drift').time, .001);
  // The moving parent can make either half of the same key span faster.
  // Check the actual speed at each half-step as well as the reported time.
  const at = time => worldTransforms(relay, 'run', time).get(id);
  const fastest = [.0005, .001, .0015, .002].map(time => {
    const a = at(time - .0005), b = at(time);
    return { time, speed: Math.hypot(b.x - a.x, b.y - a.y) / .0005 };
  }).sort((a, b) => b.speed - a.speed)[0];
  const pop = report.issues.find(i => i.code === 'position-pop');
  assert.equal(pop.time, fastest.time);
  assert.equal(pop.value, Number(fastest.speed.toFixed(6)));
  relay.animations.run.bones[id].rotate.at(-1).value += 36;
  assert.ok(inspectMotion(relay, clips).issues.some(i => i.code === 'loop-angle'));
});

test('quality failures and unresolved media cannot be excused by the number of rounds', async t => {
  const ws = await setup(t);
  const file = fixture(ws, 'too-small.png', 64);
  invoke(ws, ['create', 'small', '--brief', 'Small sample']);
  const result = invoke(ws, ['import', 'small', file], 1);
  assert.equal(result.review.status, 'blocked');
  assert.equal(review(ws, 'small', { job: true, rounds: 1 }).issues[0].code, 'quality');
  assert.equal(review(ws, 'small', { job: true, rounds: 4 }).pass, false);
});
