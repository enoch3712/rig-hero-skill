import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { invoke, project, fixture, setup } from './helpers.mjs';
import { workspace, read, sha256, write } from '../skills/rig-hero/scripts/lib/core.mjs';
import { demoScene } from '../skills/rig-hero/scripts/demo/scene.mjs';
import { applyTransfer } from '../skills/rig-hero/scripts/lib/transfer.mjs';
import { inspectMotion } from '../skills/rig-hero/scripts/lib/inspect-motion.mjs';
import { worldTransforms, pose } from '../skills/rig-hero/scripts/lib/pose.mjs';

function example(t) {
  return workspace(invoke(project(t), ['demo']).directory);
}
const transfer = ['transfer', 'relay', '--ref', 'casting', '--guide', 'magic-guide.json', '--name', 'study'];

test('Flow Veo 3.1 Lite is an explicit 8-second video handoff, with no paid generation or fallback', async t => {
  const ws = await setup(t, { video: 'flow', 'video-model': 'veo-3.1-lite' });
  assert.equal(invoke(ws, ['doctor']).videoModel, 'Veo 3.1 - Lite');
  invoke(ws, ['create', 'master', '--brief', 'Synthetic fixture']);
  const result = invoke(ws, ['import', 'master', fixture(ws, 'seed.png', 2048)]);
  invoke(ws, ['approve', 'master', '--sha256', result.media.sha256]);
  const args = ['motion', 'study', '--from', 'master', '--brief', 'Raise a hand'];
  assert.match(invoke(ws, [...args, '--seconds', '6'], 2).error, /8-second/);
  const { request } = invoke(ws, args);
  assert.equal(request.supplier, 'flow');
  assert.equal(request.model, 'Veo 3.1 - Lite');
  assert.equal(request.seconds, 8);
  assert.equal(request.from.sha256, result.media.sha256);
  assert.match(invoke(ws, ['generate', 'study', '--allow-paid'], 2).error, /gemini/i);
  for (const supplier of ['off', 'file', 'gemini', 'skill:other']) {
    assert.match(invoke(ws, ['init', '--yes', '--video', supplier, '--video-model', 'veo-3.1-lite'], 2).error, /requires --video flow/);
  }
  assert.equal(invoke(ws, ['init', '--yes', '--video', 'file']).config.videoModel, undefined);
});

test('trace extracts native frames and an agent can turn the completed guide into a different clip', t => {
  const ws = example(t);
  const base = ['trace', 'relay', '--ref', 'casting', '--fps', '24', '--name', 'wave'];
  const chain = ['--chain', 'near-arm,near-forearm,near-hand'];
  for (const at of ['0', '8,6', '1,192', '1,2.1']) {
    assert.ok(invoke(ws, [...base, ...chain, '--at', at], 2).error);
  }
  assert.match(invoke(ws, [...base, '--chain', 'near-arm,far-hand', '--at', '0,1'], 2).error, /consecutive/);
  assert.ok(!existsSync(ws.path('traces', 'relay', 'wave')));
  const sample = invoke(ws, [...base, ...chain, '--at', '0,30,56,78,126,144,191']);
  const spec = read(sample.guide);
  assert.deepEqual([sample.width, sample.height], [720, 1280]);
  assert.deepEqual(spec.bindings.map(b => b.axis), [-90, -90, -90]);
  assert.equal(sample.samples[3].seconds, 3.25);
  for (const s of sample.samples) assert.equal(sha256(readFileSync(join(sample.directory, s.file))), s.sha256);
  const args = ['transfer', 'relay', '--ref', 'casting', '--guide', sample.guide, '--name', 'waving'];
  assert.match(invoke(ws, args, 2).error, /pixel landmarks/);
  assert.ok(!existsSync(ws.path('rigs', 'waving')));
  const measured = read(join(ws.root, 'magic-guide.json'));
  spec.frames = spec.frames.map(([frame]) => measured.frames.find(r => r[0] === frame));
  write(sample.guide, spec, true);
  const done = invoke(ws, args);
  assert.equal(done.clips.wave.duration, 191 / 24);
  assert.equal(done.timing.samples, 7);
  assert.deepEqual(done.review.issues, []);
  const meta = ws.path('references', 'casting', 'record.json');
  write(meta, { ...read(meta), rights: 'review-only' }, true);
  assert.match(invoke(ws, args, 2).error, /owned or licensed/);
});

test('motion transfer reproduces the gesture, the original keys, the painted seams and the video fingerprint', t => {
  const ws = example(t);
  const original = read(ws.path('rigs', 'relay', 'rig.json'));
  const out = invoke(ws, transfer);
  const hash = sha256(readFileSync(join(ws.root, 'reference-magic.mp4')));
  assert.equal(out.timing.sha256, hash);
  assert.equal(out.timing.method, 'marked landmarks');
  assert.equal(out.timing.end, 192);
  assert.equal(out.review.pending, 24);
  assert.equal(out.review.rounds, 3);
  assert.equal(read(out.review.record).seams, 15);
  assert.deepEqual(out.review.issues, []);
  for (const file of ['rig.json', 'rig.atlas', 'clips.json', 'guide.json', 'images/spark.png', 'images/open-palm.png']) {
    assert.deepEqual(readFileSync(ws.path('rigs', 'magic', file)), readFileSync(join(out.directory, file)));
  }
  const rig = read(join(out.directory, 'rig.json'));
  assert.deepEqual(original, read(ws.path('rigs', 'relay', 'rig.json')));
  for (const [id, anim] of Object.entries(original.animations)) {
    assert.deepEqual(rig.animations[id], anim);
    assert.deepEqual(pose(rig, id, .25).filter(layer => layer.alpha), pose(original, id, .25));
  }
  const alpha = frame => Object.fromEntries(pose(rig, 'magic', frame / 24).map(l => [l.id, l.alpha]));
  assert.equal(alpha(30)['near-hand'], 1);
  assert.equal(alpha(56)['open-palm'], 1);
  assert.equal(alpha(78)['near-hand'], 0);
  assert.equal(alpha(78).spark, 1);
  assert.equal(alpha(126).spark, 0);
  assert.deepEqual(pose(rig, 'magic', 0), pose(rig, 'magic', 8));
  const retimed = invoke(ws, ['retime', 'study', '--clip', 'magic', '--ref', 'casting', '--to', '6', '--name', 'quick']);
  const faster = read(join(retimed.directory, 'rig.json'));
  for (const layer of pose(faster, 'magic', 78 / 24 * .75)) {
    assert.ok(Math.abs(alpha(78)[layer.id] - layer.alpha) < 1e-6);
  }
  const preview = invoke(ws, ['preview', 'study', '--clip', 'magic', '--height', '180', '--fps', '6']);
  assert.ok(existsSync(preview.sheet));
  writeFileSync(ws.path('references', 'casting', 'media.mp4'), 'changed');
  assert.match(invoke(ws, transfer, 2).error, /changed|unsupported/i);
});

test('all marked screen directions survive parent rotation, target proportions and the 180 degree crossing', () => {
  const { gesture, magic } = demoScene();
  for (const [frame, ...points] of gesture.frames) {
    const world = worldTransforms(magic.rig, 'magic', frame / gesture.fps);
    for (const { bone, axis, from, to } of gesture.bindings) {
      const expected = Math.atan2(points[from][1] - points[to][1], points[to][0] - points[from][0]);
      const actual = world.get(bone).angle + axis * Math.PI / 180;
      assert.ok(Math.cos(actual - expected) > .9999999999);
    }
    const a = world.get('near-arm'), b = world.get('near-forearm');
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 189) < .001);
  }
  for (const { rotate } of Object.values(magic.rig.animations.magic.bones)) {
    assert.ok(rotate.slice(1).every(({ value }, i) => Math.abs(value - rotate[i].value) < 90));
  }
});

test('rejects stale footage, out-of-frame marks, coincident joints, key collisions and malformed opacity', () => {
  const { gesture, motion, relay, clips, sheet } = demoScene();
  const attempt = edit => {
    const spec = structuredClone(gesture);
    edit(spec);
    applyTransfer({ rig: structuredClone(relay), clips: structuredClone(clips), guide: {} },
      spec, motion, id => sheet.prop[id.slice(5)]);
  };
  for (const [edit, match] of [
    [s => s.sourceSha256 = 'wrong', /different video/],
    [s => s.clip = 'walk', /new clip/],
    [s => s.frames[4][1][0] = 720, /pixel landmarks/],
    [s => s.frames[4][0] = 8, /increasing/],
    [s => s.frames.at(-1)[0] = 193, /increasing/],
    [s => s.frames[0][1] = s.frames[0][2], /Coincident/],
    [s => s.bindings[1].bone = 'near-arm', /distinct bone/],
    [s => s.rotate['near-forearm'] = [], /auxiliary/],
    [s => s.alpha.spark[2][1] = -1, /opacity/],
    [s => s.items[0].replace = true, /opacity track/],
    [s => s.review.contacts[0].clip = 'walk', /new clip/],
    [s => s.review.spacing[0].clip = 'idle', /new clip/],
  ]) assert.throws(() => attempt(edit), match);
});

test('review detects double hands, an absent glove, unclosed opacity and misplaced accessories', () => {
  const { magic, weapons, clips } = demoScene();
  const rig = structuredClone(magic.rig);
  const slots = rig.animations.magic.slots;
  slots['open-palm'].alpha[1].value = 1;
  slots['open-palm'].alpha[2].value = 0;
  slots.spark.alpha.at(-1).value = .5;
  const { issues } = inspectMotion(rig, magic.clips, magic.guide.review);
  assert.ok(issues.some(i => i.code === 'slot-visibility' && i.value === 1));
  assert.ok(issues.some(i => i.code === 'loop-opacity' && i.bone === 'spark'));
  const { rig: variant, pin } = weapons.moon;
  variant.skins[0].attachments.weapon.weapon.x += 60;
  assert.ok(inspectMotion(variant, clips, { pins: [pin] }).issues.some(i => i.code === 'pin-miss' && i.bone === 'weapon'));
});

test('a misplaced ornament can pass its pin and still fail the scarf overlap check', t => {
  const ws = example(t);
  const original = read(join(ws.root, 'star-loadout.json'));
  const item = original.items.at(-1), angle = 63 * Math.PI / 180;
  Object.assign(item, { bone: 'torso', above: 'far-foot', rotation: 63, x: -60 - 145 * Math.sin(angle), y: 45 + 145 * Math.cos(angle) });
  Object.assign(original.review.pins[0], { target: 'torso', to: [-60, 45] });
  original.review.seams[1] = { a: 'torso', b: 'weapon', bone: 'torso', radius: 102 };
  original.review.separate = [['scarf', 'weapon']];
  write(join(ws.root, 'old-placement.json'), original);
  const bad = invoke(ws, ['equip', 'dummy', '--loadout', 'old-placement.json', '--name', 'crowded'], 1);
  assert.equal(bad.review.issues.length, 7);
  assert.ok(bad.review.issues.every(i => i.code === 'paint-overlap' && i.bone === 'scarf/weapon'));
  for (const id of ['star', 'moon']) {
    const result = invoke(ws, ['equip', 'dummy', '--loadout', id + '-loadout.json', '--name', id]);
    assert.deepEqual(result.review.issues, []);
    assert.equal(read(result.review.record).separate, 4);
    assert.equal(read(join(result.directory, 'audit.json')).id, id);
  }
});

test('both wands switch in the same foreground hand between the bracer and glove on every clip', () => {
  const { relay, clips, weapons } = demoScene();
  for (const { rig, item, pin, seam } of Object.values(weapons)) {
    assert.equal(item.bone, 'near-hand');
    assert.deepEqual(rig.slots.slice(-3).map(s => s.name), ['near-forearm', 'weapon', 'near-hand']);
    assert.equal(pin.target, 'near-hand');
    assert.equal(seam.a, 'near-hand');
    assert.deepEqual(rig.animations, relay.animations);
    assert.deepEqual(rig.bones, relay.bones);
    assert.deepEqual(inspectMotion(rig, clips, { pins: [pin] }).issues, []);
    const wrong = structuredClone(rig);
    wrong.slots.find(s => s.name === 'weapon').bone = 'hip';
    const failures = inspectMotion(wrong, clips, { pins: [pin] }).issues.filter(i => i.code === 'pin-miss');
    assert.deepEqual(new Set(failures.map(f => f.clip)), new Set([null, ...Object.keys(clips)]));
  }
  assert.deepEqual(weapons.star.pin, weapons.moon.pin);
  const { ref, ...mount } = weapons.star.item;
  assert.equal(ref, 'prop-star');
  assert.deepEqual({ ...mount, ref: 'prop-moon' }, weapons.moon.item);
});

test('a decorative weapon is optional, banked, swappable and compatible with partial armor', t => {
  const ws = example(t);
  assert.deepEqual(invoke(ws, ['ref', 'list', '--role', 'weapon']).map(r => r.id).sort(), ['prop-moon', 'prop-star']);
  const full = read(join(ws.root, 'moon-loadout.json'));
  const dummy = read(ws.path('rigs', 'dummy', 'rig.json'));
  const loadout = { items: full.items.filter(i => i.name === 'weapon'),
    review: { pins: full.review.pins, seams: full.review.seams.filter(r => r.b === 'weapon') } };
  write(join(ws.root, 'only.json'), loadout);
  const run = ['equip', 'dummy', '--loadout', 'only.json', '--name', 'moon'];
  const { directory, review } = invoke(ws, run);
  assert.deepEqual(review.issues, []);
  assert.equal(read(review.record).seams, 14);
  const rig = read(join(directory, 'rig.json'));
  assert.deepEqual(rig.animations, dummy.animations);
  assert.equal(rig.slots.filter(s => s.name === 'weapon').length, 1);
  const metadata = ws.path('references', 'prop-moon', 'record.json');
  write(metadata, { ...read(metadata), rights: 'review-only' }, true);
  assert.match(invoke(ws, [...run.slice(0, -1), 'denied'], 2).error, /reusable/);
  assert.ok(!existsSync(ws.path('rigs', 'denied')));
});
