import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bundleLicense } from '../lib/core.mjs';
import { art, assets } from './scene.mjs';
import { demonstrations } from './faults.mjs';
import { controls, markup, style } from './interface.mjs';

// Inline the same pose math and drawings for offline playback, including file://.
// All inputs to this page are built-in examples. Never interpolate project data.
function inline(file) {
  return readFileSync(new URL(file, import.meta.url), 'utf8').replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
}

export function demoPage(scene) {
  const { dummy, relay, clips, scale, capture, sheet, loadout } = scene;
  const images = {};
  for (const id of ['courier', 'helmet']) {
    images[id] = 'data:image/jpeg;base64,' + readFileSync(join(assets, id + '.jpg')).toString('base64');
  }
  for (const skin of ['armor', 'mannequin']) for (const name of Object.keys(sheet[skin])) {
    const key = skin + '-' + name;
    images[key] = 'data:image/png;base64,' + art(key).toString('base64');
  }
  const faults = demonstrations(scene);
  const comparison = JSON.parse(readFileSync(join(assets, 'comparison.json'))).results[0];
  const input = JSON.stringify({ dummy, relay, clips, scale, capture, images, faults, comparison, loadout }).replaceAll('<', '\\u003c');
  return ['<!doctype html><html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="md-twin" content="index.md">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'">',
    '<!--', bundleLicense().replaceAll('>', '&gt;').replaceAll('<', '&lt;'),
    'Motion data from mocap.cs.cmu.edu, CMU Graphics Lab sequences 07_01 and 09_01.',
    'The database was created with funding from NSF EIA-0196217.', '-->',
    '<title>Spine Hero · Relay</title><style>', style, '</style></head>',
    '<body>', markup,
    '<script type="module">', inline('../lib/pose.mjs'), inline('draw.mjs'),
    'const input = ' + input + ';',
    'const render = await makeStage(document.querySelector("canvas"), input);',
    'window.motionLab = (' + controls.toString() + ')(input, render);',
    '</script></body></html>'].join('\n');
}
