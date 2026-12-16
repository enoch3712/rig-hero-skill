import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundleLicense, inside, json, publish, sha256, workspace, write } from '../lib/core.mjs';
import { page } from '../lib/rig.mjs';
import { demoPage } from './page.mjs';
import { assets, art, bankedImage, demoScene, drawing } from './scene.mjs';
import { demonstrations } from './faults.mjs';

function saveRig(ws, id, rig, scene) {
  const path = (...files) => ws.path('rigs', id, ...files);
  const armored = id === 'relay', skin = armored ? 'armor' : 'mannequin';
  const pages = [], parts = {};
  for (const { name } of rig.slots) {
    const png = art(skin + '-' + drawing(name));
    const { width, height } = rig.skins[0].attachments[name][name];
    parts[name] = { sha256: sha256(png), equipment: armored };
    write(path('images', name + '.png'), png);
    pages.push(page(name, width, height));
  }
  const atlas = pages.join('\n');
  const guide = { source: 'separate demo regions', review: armored ? scene.armoredReview : scene.review };
  const audit = { id, sourceKind: 'regions', rigSha256: sha256(json(rig)), clipsSha256: sha256(json(scene.clips)),
    atlasSha256: sha256(atlas), bundleGuideSha256: sha256(json(guide)), parts,
    rest: { changedPixels: null, comparison: 'Separate source pieces. No single-painting reconstruction claim.' } };
  if (armored) {
    audit.equipment = { base: 'dummy', items: scene.loadout.items };
    write(path('loadout.json'), scene.loadout);
  }
  write(path('guide.json'), guide);
  write(path('rig.json'), rig);
  write(path('rig.atlas'), atlas);
  write(path('clips.json'), scene.clips);
  write(path('audit.json'), audit);
}

export function demo(ws, options) {
  const directory = inside(ws.root, options.out ?? 'spine-hero-demo');
  return publish(directory, stage => {
    const sample = workspace(stage), scene = demoScene();
    write(join(stage, 'index.html'), demoPage(scene));
    write(join(stage, 'index.md'), readFileSync(new URL('../../references/demo.md', import.meta.url)));
    write(join(stage, 'LICENSE'), bundleLicense());
    write(sample.path('.gitignore'), '*\n');
    write(sample.path('config.json'), { schema: 1, harness: 'both', scope: 'plugin', agentModel: 'inherit',
      image: 'manual', imageModel: '3', quality: '2K', aspect: '2:3', video: 'file', reviewRounds: 3 });
    for (const [part, region] of Object.entries(scene.sheet.armor)) {
      const id = 'armor-' + part, png = art(id);
      write(sample.path('references', id, 'media.png'), png);
      write(sample.path('references', id, 'record.json'), bankedImage(id, region, png));
    }
    write(join(stage, 'loadout.json'), scene.loadout);
    write(join(stage, 'comparison.json'), readFileSync(join(assets, 'comparison.json')));
    write(join(stage, 'reference-run.mp4'), readFileSync(join(assets, 'reference-run.mp4')));
    write(join(stage, 'checks.json'), { motion: scene.scans, seededFaults: demonstrations(scene).map(f => f.issue),
      note: 'Geometry only. Run review to sample painted seams, then inspect the drawings and playback.' });
    saveRig(sample, 'dummy', scene.dummy, scene);
    saveRig(sample, 'relay', scene.relay, scene);
    return { directory, player: join(directory, 'index.html'), rigs: join(directory, '.spine-hero', 'rigs'),
      bones: scene.dummy.bones.length, clips: Object.keys(scene.clips), equipment: Object.keys(scene.sheet.armor),
      next: 'Open index.html locally. Run review relay or preview dummy --clip run from the example directory.' };
  });
}
