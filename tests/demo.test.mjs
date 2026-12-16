import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { project, invoke } from './helpers.mjs';
import { workspace, read, write, json, sha256 } from '../skills/rig-hero/scripts/lib/core.mjs';
import { demoScene } from '../skills/rig-hero/scripts/demo/scene.mjs';
import { demonstrations } from '../skills/rig-hero/scripts/demo/faults.mjs';
import { inspectMotion } from '../skills/rig-hero/scripts/lib/inspect-motion.mjs';
import { pose } from '../skills/rig-hero/scripts/lib/pose.mjs';
import { inspect } from '../skills/rig-hero/scripts/lib/media.mjs';

function example(t) {
  const parent = project(t);
  const result = invoke(parent, ['demo', '--out', 'Motion lab']);
  assert.ok(!existsSync(parent.path()));
  return { ws: workspace(result.directory), result, parent };
}

test('standalone demo needs no init, no external scripts and never overwrites an existing folder', t => {
  const { ws, result, parent } = example(t);
  assert.equal(result.bones, 17);
  assert.equal(result.clips.length, 6);
  assert.equal(result.equipment.length, 9);
  const html = readFileSync(result.player, 'utf8');
  assert.ok(html.includes(readFileSync(join(result.directory, 'LICENSE'), 'utf8')));
  assert.match(html, /mocap\.cs\.cmu\.edu/);
  assert.match(html, /data:image\/png;base64,/);
  assert.match(html, /Content-Security-Policy/);
  assert.doesNotMatch(html, /\b(?:fetch|eval)\(|<script[^>]+src=|\bhttps?:\/\//);
  assert.ok(existsSync(join(result.directory, 'index.md')));
  assert.equal(invoke(ws, ['ref', 'verify']).verified.length, 14);
  assert.match(invoke(parent, ['demo', '--out', 'Motion lab'], 2).error, /Already exists/);
  assert.match(invoke(parent, ['demo', '--out', '../outside'], 2).error, /Invalid project path/);
  assert.equal(readFileSync(result.player, 'utf8'), html);
});

test('both rigs share keys and pass all declared geometry checks, with three reproducible counterexamples', () => {
  const scene = demoScene();
  assert.deepEqual(scene.relay.animations, scene.dummy.animations);
  assert.deepEqual(scene.relay.bones, scene.dummy.bones);
  for (const scan of Object.values(scene.scans)) {
    assert.ok(scan.samples > 1000 && scan.contacts && scan.pins);
    assert.deepEqual(scan.issues, []);
  }
  const hash = sha256(json(scene.relay));
  const faults = demonstrations(scene);
  assert.deepEqual(faults.map(f => [f.issue.round, f.issue.frame, f.issue.code]),
    [[1, 17, 'joint-drift'], [2, 11, 'rotation-pop'], [3, 4, 'foot-slide']]);
  assert.equal(sha256(json(scene.relay)), hash);
  for (const [id, meta] of Object.entries(scene.clips)) {
    assert.deepEqual(pose(scene.relay, id, 0), pose(scene.relay, id, meta.duration));
  }
});

test('equip rebuilds the exact courier from banked pieces and checks painted seams in setup and all clips', t => {
  const { ws, result } = example(t);
  const path = (...args) => ws.path('rigs', ...args);
  const input = join(result.directory, 'loadout.json');
  const hash = sha256(readFileSync(path('dummy', 'rig.json')));
  const arm = invoke(ws, ['equip', 'dummy', '--loadout', input, '--name', 'armored']);
  assert.equal(arm.review.status, 'needs-review');
  assert.equal(arm.review.rounds, 3);
  assert.equal(arm.review.pending, 21);
  const report = read(arm.review.record);
  assert.equal(report.seams, 14);
  assert.deepEqual(report.paintedFloor, ['near-foot', 'far-foot']);
  assert.ok(report.samples > 1000);
  assert.equal(report.engineVerified, false);
  for (const file of ['rig.json', 'rig.atlas', 'clips.json']) {
    assert.deepEqual(readFileSync(path('armored', file)), readFileSync(path('relay', file)));
  }
  assert.equal(sha256(readFileSync(path('dummy', 'rig.json'))), hash);
  const lowered = read(input);
  lowered.items.find(i => i.name === 'far-foot').y -= 9;
  const probe = join(result.directory, 'lowered.json');
  write(probe, lowered);
  const rear = invoke(ws, ['equip', 'dummy', '--loadout', probe, '--name', 'lowered'], 1);
  assert.ok(rear.review.issues.some(f => f.code === 'below-floor' && f.clip === null && f.bone === 'far-foot'));
  assert.ok(!rear.review.issues.some(f => f.code === 'below-floor' && f.bone === 'near-foot'));
  const preview = invoke(ws, ['preview', 'armored', '--clip', 'run', '--height', '180', '--mp4']);
  assert.equal(preview.frameCount, 44);
  assert.equal(inspect(preview.video).type, 'video');
  const recipe = read(input);
  const glove = recipe.items.find(i => i.name === 'near-hand');
  glove.x += 350;
  const boot = recipe.items.find(i => i.name === 'near-foot');
  boot.y -= 9;
  write(input, recipe, true);
  const broken = invoke(ws, ['equip', 'dummy', '--loadout', input, '--name', 'detached'], 1);
  assert.equal(broken.review.status, 'blocked');
  assert.ok(broken.review.issues.some(f => f.code === 'open-seam' && f.bone.includes('near-hand')));
  assert.ok(broken.review.issues.some(f => f.code === 'below-floor' && f.bone === 'near-foot'));
  assert.match(invoke(ws, ['equip', 'armored', '--loadout', input, '--name', 'duplicate'], 2).error, /original base/);
  const metadata = ws.path('references', 'armor-hand', 'record.json');
  write(metadata, { ...read(metadata), rights: 'review-only' }, true);
  assert.match(invoke(ws, ['equip', 'dummy', '--loadout', input, '--name', 'denied'], 2).error, /reusable/);
  assert.equal(existsSync(path('denied')), false);
});

test('both directions of every mixed armor and mannequin seam stay covered through all clips', t => {
  const { ws } = example(t);
  const source = read(join(ws.root, 'loadout.json'));
  const base = read(ws.path('rigs', 'dummy', 'rig.json'));
  // Alternate adjacent parts in the skeleton, then reverse all switches.
  for (const [id, enabled] of [['one', ['torso', 'forearm', 'shin']],
    ['two', ['arm', 'hand', 'thigh', 'foot', 'head', 'scarf']]]) {
    const items = source.items.filter(i => enabled.includes(i.ref.slice('armor-'.length)));
    const file = join(ws.root, id + '.json');
    write(file, { items, ...(enabled.includes('scarf') && { review: source.review }) });
    const result = invoke(ws, ['equip', 'dummy', '--loadout', file, '--name', id]);
    assert.deepEqual(result.review.issues, []);
    assert.equal(read(result.review.record).seams, id === 'one' ? 13 : 14);
    const rig = read(ws.path('rigs', id, 'rig.json'));
    assert.deepEqual(rig.animations, base.animations);
    for (const slot of rig.slots) {
      const item = items.find(i => i.name === slot.name);
      const input = item ? ws.path('references', item.ref, 'media.png') :
        ws.path('rigs', 'dummy', 'images', slot.name + '.png');
      assert.deepEqual(readFileSync(ws.path('rigs', id, 'images', slot.name + '.png')), readFileSync(input));
    }
  }
});

test('a banked film changes timing and ground speed together, without borrowing frames or changing poses', t => {
  const { ws, result } = example(t);
  const video = join(result.directory, 'reference-run.mp4');
  const source = invoke(ws, ['ref', 'add', 'stride', video, '--role', 'motion']);
  assert.ok(Math.abs(source.media.seconds - 2.2) < .001);
  const cmd = ['retime', 'relay', '--clip', 'run', '--ref', 'stride', '--name', 'slower'];
  for (const window of [['2', '1'], ['1', '3'], ['-1', '1'], ['0', 'NaN'], ['1', '1.0001']]) {
    assert.ok(invoke(ws, [...cmd, '--from=' + window[0], '--to=' + window[1]], 2).error);
  }
  const slow = invoke(ws, [...cmd, '--from', '.2', '--to', '1.3']);
  assert.equal(slow.duration, 1.1);
  const old = read(ws.path('rigs', 'relay', 'clips.json')).run;
  assert.ok(Math.abs(slow.clips.run.groundSpeed * slow.duration - old.groundSpeed * old.duration) < .001);
  const one = read(ws.path('rigs', 'relay', 'rig.json')), two = read(ws.path('rigs', 'slower', 'rig.json'));
  assert.deepEqual(one.bones, two.bones);
  assert.deepEqual(one.skins, two.skins);
  assert.deepEqual(one.animations.walk, two.animations.walk);
  for (const t of [0, .13, .5, .76, .9, 1]) {
    const a = pose(one, 'run', t * old.duration), b = pose(two, 'run', t * slow.duration);
    for (let i = 0; i < a.length; i++) assert.ok(Math.hypot(a[i].cx - b[i].cx, a[i].cy - b[i].cy) < .001);
  }
  assert.equal(slow.review.status, 'needs-review');
  assert.equal(slow.timing.sha256, source.media.sha256);
  writeFileSync(ws.path('references', 'stride', 'media.mp4'), 'changed');
  assert.match(invoke(ws, cmd, 2).error, /changed|unsupported/i);
});

test('demo attachments and alpha match official Spine 4.2 through every loop and equipment swap',
  { skip: !process.env.SPINE_CORE_MODULE }, async t => {
    const { ws } = example(t);
    const spine = await import(pathToFileURL(process.env.SPINE_CORE_MODULE));
    let samples = 0;
    for (const id of ['star', 'moon']) {
      invoke(ws, ['equip', 'dummy', '--name', id, '--loadout', join(ws.root, id + '-loadout.json')]);
    }
    for (const id of ['dummy', 'relay', 'magic', 'star', 'moon']) {
      const file = name => ws.path('rigs', id, name);
      const atlas = new spine.TextureAtlas(readFileSync(file('rig.atlas'), 'utf8'));
      const rig = read(file('rig.json')), clips = read(file('clips.json'));
      const loader = new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas));
      const data = loader.readSkeletonData(rig);
      const skeleton = new spine.Skeleton(data);
      assert.equal(data.bones.length, 17);
      assert.equal(data.animations.length, id === 'magic' ? 7 : 6);
      assert.equal(atlas.pages.length, rig.slots.length);
      const vertices = new Float32Array(8);
      for (const [clip, meta] of Object.entries(clips)) {
        const action = data.findAnimation(clip);
        assert.ok(Math.abs(action.duration - meta.duration) < 1e-5);
        for (let i = 0; i <= Math.round(meta.duration * 60); i++) {
          const time = i / 60;
          skeleton.setToSetupPose();
          action.apply(skeleton, 0, time, false, [], 1, spine.MixBlend.setup, spine.MixDirection.mixIn);
          skeleton.updateWorldTransform(spine.Physics.update);
          for (const region of pose(rig, clip, time)) {
            const slot = skeleton.findSlot(region.id);
            assert.ok(Math.abs(slot.color.a - region.alpha) < .0001, [id, clip, i, region.id, 'alpha'].join(' '));
            slot.getAttachment().computeWorldVertices(slot, vertices, 0, 2);
            const xs = vertices.filter((_, n) => n % 2 === 0), ys = vertices.filter((_, n) => n % 2 === 1);
            const err = Math.max(Math.abs(Math.max(...xs) - region.right), Math.abs(Math.min(...xs) - region.left),
              Math.abs(Math.max(...ys) - region.top), Math.abs(Math.min(...ys) - region.bottom));
            assert.ok(err < .02, [id, clip, i, region.id, err].join(' '));
            samples++;
          }
        }
      }
      assert.equal(inspectMotion(rig, clips, read(file('guide.json')).review).issues.length, 0);
    }
    assert.ok(samples > 50000);
  });
