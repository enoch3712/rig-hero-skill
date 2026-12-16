import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundleLicense, check, inside, json, publish, sha256, workspace, write } from '../lib/core.mjs';
import { page } from '../lib/rig.mjs';
import { demoPage } from './page.mjs';
import { assets, art, bankedImage, demoScene, drawing } from './scene.mjs';
import { demonstrations } from './faults.mjs';

function saveRig(ws, id, rig, scene) {
  const path = (...files) => ws.path('rigs', id, ...files);
  const armored = id !== 'dummy', skin = armored ? 'armor' : 'mannequin';
  const magic = id === 'magic' && scene.magic, clips = magic ? magic.clips : scene.clips;
  const pages = [], parts = {};
  for (const { name } of rig.slots) {
    const overlay = magic && scene.gesture.items.find(item => item.name === name);
    const png = art(overlay ? overlay.ref : skin + '-' + drawing(name));
    const { width, height } = rig.skins[0].attachments[name][name];
    parts[name] = { sha256: sha256(png), ...(overlay ? { overlay: true } : { equipment: armored }) };
    write(path('images', name + '.png'), png);
    pages.push(page(name, width, height));
  }
  const atlas = pages.join('\n');
  const guide = magic ? magic.guide : { source: 'separate demo regions', review: armored ? scene.armoredReview : scene.review };
  const audit = { id, sourceKind: 'regions', rigSha256: sha256(json(rig)), clipsSha256: sha256(json(clips)),
    atlasSha256: sha256(atlas), bundleGuideSha256: sha256(json(guide)), parts,
    rest: { changedPixels: null, comparison: 'Separate source pieces. No single-painting reconstruction claim.' } };
  if (armored) {
    audit.equipment = { base: 'dummy', items: scene.loadout.items };
    write(path('loadout.json'), scene.loadout);
  }
  if (magic) audit.transfer = { base: 'relay', clip: 'magic', timing: clips.magic.timing };
  write(path('guide.json'), guide);
  write(path('rig.json'), rig);
  write(path('rig.atlas'), atlas);
  write(path('clips.json'), clips);
  write(path('audit.json'), audit);
}

export function demo(ws, options) {
  const directory = inside(ws.root, options.out ?? 'rig-hero-demo');
  return publish(directory, stage => {
    const sample = workspace(stage), scene = demoScene();
    write(join(stage, 'index.html'), demoPage(scene));
    write(join(stage, 'index.md'), readFileSync(new URL('../../references/demo.md', import.meta.url)));
    write(join(stage, 'LICENSE'), bundleLicense());
    write(sample.path('.gitignore'), '*\n');
    write(sample.path('config.json'), { schema: 1, harness: 'both', scope: 'plugin', agentModel: 'inherit',
      image: 'manual', imageModel: '3', quality: '2K', aspect: '2:3', video: 'file', reviewRounds: 3 });
    for (const skin of ['armor', 'prop']) for (const [part, region] of Object.entries(scene.sheet[skin])) {
      const id = skin + '-' + part, png = art(id);
      write(sample.path('references', id, 'media.png'), png);
      write(sample.path('references', id, 'record.json'), bankedImage(id, region, png));
    }
    write(join(stage, 'loadout.json'), scene.loadout);
    for (const [id, { item, pin, seam, separate }] of Object.entries(scene.weapons)) {
      write(join(stage, id + '-loadout.json'), { items: [...scene.loadout.items, item],
        review: { seams: [...scene.loadout.review.seams, seam], pins: [pin], separate: [separate] } });
    }
    const footage = readFileSync(join(assets, 'gesture.mp4'));
    check(sha256(footage) === scene.motion.media.sha256, 'The original motion study changed.');
    write(sample.path('references', 'casting', 'media.mp4'), footage);
    write(sample.path('references', 'casting', 'record.json'), scene.motion);
    write(join(stage, 'reference-magic.mp4'), footage);
    write(join(stage, 'magic-guide.json'), scene.gesture);
    write(join(stage, 'comparison.json'), readFileSync(join(assets, 'comparison.json')));
    write(join(stage, 'reference-run.mp4'), readFileSync(join(assets, 'reference-run.mp4')));
    write(join(stage, 'checks.json'), { motion: scene.scans, seededFaults: demonstrations(scene).map(f => f.issue),
      note: 'Geometry only. Run review to sample painted seams, then inspect the drawings and playback.' });
    saveRig(sample, 'dummy', scene.dummy, scene);
    saveRig(sample, 'relay', scene.relay, scene);
    saveRig(sample, 'magic', scene.magic.rig, scene);
    return { directory, player: join(directory, 'index.html'), rigs: join(directory, '.rig-hero', 'rigs'),
      bones: scene.dummy.bones.length, clips: Object.keys(scene.clips), equipment: Object.keys(scene.sheet.armor),
      weapons: Object.keys(scene.weapons), transferred: { rig: 'magic', clip: 'magic', reference: 'casting' },
      next: 'Open index.html locally. Run review magic or preview dummy --clip run from the example directory.' };
  });
}
