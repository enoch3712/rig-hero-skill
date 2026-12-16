import { regions, worldTransforms } from '../lib/pose.mjs';

export async function makeStage(canvas, data) {
  const { dummy, relay, clips, scale, capture, images } = data;
  const ctx = canvas.getContext('2d', { alpha: false });
  const ink = '#152437', accent = '#ed5428', red = '#b7301b', muted = '#506173', paper = '#faf7ef';
  const w = 1200, h = 675, mid = w / 2, floor = 560;
  const art = {};
  await Promise.all(Object.entries(images).map(async ([name, src]) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    art[name] = img;
    // Match the far slot's RGB multiplier in the 4.2 files and local preview.
    if (!/^(armor|mannequin)-/.test(name)) return;
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const bytes = g.getImageData(0, 0, c.width, c.height), colors = [164, 172, 187];
    for (let k = 0; k < bytes.data.length; k += 4) {
      for (let j = 0; j < 3; j++) bytes.data[k + j] = Math.round(bytes.data[k + j] * colors[j] / 255);
    }
    g.putImageData(bytes, 0, 0);
    art['far-' + name] = c;
  }));

  const text = (value, x, y, size, weight = 700, fill = ink, align = 'left', style = '') => {
    ctx.fillStyle = fill;
    ctx.font = style + ' ' + weight + ' ' + size + 'px Arial, sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y);
  };
  const rect = (x, y, width, height, fill, r = 0) => {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.roundRect(x, y, width, height, r); ctx.fill();
  };
  const line = (x1, y1, x2, y2, stroke, linewidth = 1) => {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.strokeStyle = stroke; ctx.lineWidth = linewidth; ctx.stroke();
  };
  const oval = (x, y, rx, ry, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI); ctx.fill();
  };
  const section = (value, x, y, align = 'left', color = muted) => {
    ctx.letterSpacing = '1.9px';
    text(value, x, y, 16, 700, color, align);
    ctx.letterSpacing = '0px';
  };

  function mark(x, y) {
    ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, -.38, 1, 0, 0);
    for (let i = 0; i < 3; i++) rect(i * 12 - 13, -12, 8, 24, accent, 1);
    ctx.restore();
  }

  function header(title, index) {
    mark(48, 41);
    text('RIG HERO', 82, 43, 26, 900, ink, 'left', 'italic');
    line(32, 80, 1168, 80, '#243346', 1.7);
    if (index) {
      const x = 1164;
      section(index, x, 42, 'right', red);
      text(title, x - 68, 42, 25, 700, ink, 'right');
    } else text(title, 1164, 42, 25, 700, ink, 'right');
  }

  function backdrop(x, color, offset) {
    const y = 329, radius = 175;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI); ctx.clip();
    rect(x - radius, y - radius, radius * 2, radius * 2, color);
    for (let i = 0; i < 8; i++) rect(x - 180, y + 71 + i * 14, 360, 2 + i * 1.6, paper);
    ctx.restore();
    for (const [k, d] of [[-1, 0], [1, 38]]) {
      const x0 = x + k * (199 + 2 * Math.sin(offset));
      for (let i = 0; i < 3; i++) line(x0 - k * i * 10, y + d - i * 11,
        x0 + k * (i === 1 ? 42 : 13), y + d - i * 11, color, i === 1 ? 5 : 2);
    }
  }

  function field(x, travel, grid) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x - 270, 95, 540, 492); ctx.clip();
    if (grid) {
      for (let i = -5; i <= 5; i++) for (let j = 0; j < 10; j++) {
        const a = i * 50 + x, b = 110 + j * 50;
        line(a - 3, b, a + 3, b, '#ccd0ca', 1.4);
        line(a, b - 3, a, b + 3, '#ccd0ca', 1.4);
      }
    }
    line(x - 253, floor, x + 253, floor, '#89908e', 1.35);
    const spacing = travel ? travel.distance / Math.max(2, Math.round(travel.distance / 58)) : 54;
    const shift = travel ? travel.offset % spacing : 0;
    for (let a = x - 260 - shift; a < x + 260; a += spacing) {
      line(a, floor + 7, a - 7, floor + 13, '#aeb4b1', 1.4);
    }
    ctx.restore();
  }

  function arrow() {
    line(mid, 110, mid, 290, '#c5c8c0');
    line(mid, 371, mid, 551, '#c5c8c0');
    oval(mid, 330, 27, 27, ink);
    line(587, 330, 612, 330, paper, 3.2);
    line(602, 320, 612, 330, paper, 3.2);
    line(602, 340, 612, 330, paper, 3.2);
  }

  function label(x, title, sub) {
    text(title, x, 606, 27, 700, ink, 'center');
    section(sub, x, 640, 'center');
  }

  const ease = (v, a, b) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const equipment = ['thigh', 'shin', 'foot', 'torso', 'arm', 'forearm', 'hand', 'scarf', 'head'];
  const props = { 'open-palm': 'prop-palm', spark: 'prop-spark' };
  function puppet(rig, clip, phase, x, zoom, options) {
    const armor = rig !== dummy;
    const time = (clip === 'magic' ? 8 : clips[clip].duration) * phase;
    const world = worldTransforms(rig, clip, time, options.weight);
    const body = regions(rig, world, clip, time);
    const base = options.equipped && new Map(regions(dummy, world).map(r => [r.id, r]));
    const jump = clip === 'jump' ? Math.max(0, (world.get('hip').y / scale - 210) / 85) : 0;
    const mul = zoom / scale;
    const origin = floor;
    const assembly = options.assembly ?? 1;
    const overlay = options.overlay ?? (options.bones ? 1 : 0);
    oval(x + 5, origin, 102 * (1 - .3 * jump) * zoom, 7 * zoom, 'rgba(24,38,47,' + .14 * assembly + ')');
    // Both feet have their own projected ground line. A contact shadow stays
    // under each planted sole and fades when the foot rises.
    for (const id of ['far-foot', 'near-foot']) {
      const ankle = world.get(id), ground = data.floor.levels[id] ?? data.floor.y;
      const lift = (ankle.y - ground) / scale - 23.5;
      const opacity = .23 * (1 - ease(lift, 0, 40)) * assembly;
      oval(x + ankle.x * mul + 14 * zoom, origin - ground * mul, 36 * zoom, 3 * zoom, 'rgba(24,38,47,' + opacity + ')');
    }
    ctx.save();
    ctx.translate(x, origin); ctx.scale(mul, mul);
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = 1 - .44 * overlay;
    for (let layer of body) {
      const { id } = layer;
      const name = id.replace(/^(near|far)-/, '');
      const equipped = armor && (!base || options.equipped.includes(name));
      if (base && !equipped && id !== 'weapon') layer = base.get(id);
      if (!layer?.alpha) continue;
      const asset = id === 'weapon' ? 'prop-' + options.weapon : props[id] ??
        (id.startsWith('far-') ? 'far-' : '') + (equipped ? 'armor-' : 'mannequin-') + name;
      ctx.save();
      ctx.globalAlpha *= layer.alpha;
      const angle = -Math.atan2(layer.sin, layer.cos);
      if (assembly < 1) {
        const i = equipment.indexOf(name), s = Math.min(1, 115 / (Math.max(layer.width, layer.height) * mul));
        const amount = ease(assembly, i * .027, .77 + i * .027);
        const u = (i % 3 - 1) * 157, v = 179 + Math.floor(i / 3) * 145 - origin;
        if (id.startsWith('far-')) ctx.globalAlpha *= amount;
        ctx.translate(mix(u / mul, layer.cx, amount), mix(v / mul, -layer.cy, amount));
        ctx.rotate(angle * amount);
        ctx.scale(mix(s, 1, amount), mix(s, 1, amount));
      } else {
        ctx.translate(layer.cx, -layer.cy);
        ctx.rotate(angle);
      }
      ctx.drawImage(art[asset], -layer.width / 2, -layer.height / 2);
      ctx.restore();
    }
    if (overlay) {
      ctx.globalAlpha = overlay;
      for (const bone of rig.bones) {
        if (!bone.parent || bone.parent === 'root') continue;
        const a = world.get(bone.parent), b = world.get(bone.name);
        line(a.x, -a.y, b.x, -b.y, ink, 5 / mul);
        line(a.x, -a.y, b.x, -b.y, '#81f0e2', 2.4 / mul);
      }
      for (const [name, a] of world) {
        if (name === 'root') continue;
        oval(a.x, -a.y, 6 / mul, 6 / mul, ink);
        oval(a.x, -a.y, 3 / mul, 3 / mul, '#affff0');
      }
    }
    ctx.restore();
    return { world, body, mul, x, origin };
  }

  function motion(clip, phase, options) {
    const ids = Object.keys(clips);
    const title = clip.charAt(0).toUpperCase() + clip.slice(1);
    header(title, '0' + (ids.indexOf(clip) + 1));
    const x = 309, y = 891;
    const zoom = (clip === 'jump' || clip === 'cheer') ? .88 : 1.035;
    const distance = (clips[clip].groundSpeed ?? 0) * clips[clip].duration * zoom / scale;
    const travel = distance ? { distance, offset: distance * phase } : null;
    field(x, travel, true);
    backdrop(y, '#ffd4b6', phase * Math.PI * 2);
    field(y, travel, false);
    arrow();
    puppet(dummy, clip, phase, x, zoom, options);
    const dressed = data.gear[options.weapon]?.rig ?? relay;
    puppet(options.armor === false || options.rig ? dummy : dressed, clip, phase, y, zoom, options.rig ? { bones: true } : options);
    label(x, 'Mannequin', options.rig ? 'RIGID PARTS' : '17 BONES');
    label(y, options.rig ? 'Joint overlay' : options.armor === false ? 'Mannequin' : 'Relay',
      options.rig ? '17 BONES' : options.armor === false ? 'ARMOR OFF' : 'ARMOR ON');
  }

  function reference(clip, phase, options) {
    const track = capture[clip];
    header(clip === 'run' ? 'Run timing' : 'Walk timing');
    const x = 309, y = 891, zoom = 1.035;
    const distance = clips[clip].groundSpeed * clips[clip].duration * zoom / scale;
    const travel = { distance, offset: distance * phase };
    const f = phase * track.frames.length;
    const row = track.frames[Math.floor(f) % track.frames.length];
    const next = track.frames[(Math.floor(f) + 1) % track.frames.length];
    const points = {};
    const unit = clip === 'run' ? 13.9 : 14.6;
    for (const [i, name] of track.names.entries()) {
      const [u, v] = row[i].map((n, k) => (n + (next[i][k] - n) * (f % 1)) * unit);
      points[name] = [x + u, floor - v];
    }
    const connect = (a, b, color, size) => line(...points[a], ...points[b], color, size);
    const dot = (id, r, color) => oval(...points[id], r, r, color);
    field(x, travel, true);
    backdrop(y, '#e3e7dd', phase * Math.PI * 2);
    field(y, travel, false);
    if (!options.sourceOnly) arrow();
    const half = phase % 1 >= .5 ? 'l' : 'r';
    for (const side of ['l', 'r']) {
      const color = side === 'r' ? ink : '#93a7b3';
      if (side === 'r') {
        connect('root', 'thorax', ink, 19);
        connect('thorax', 'head', ink, 12);
        dot('head', 24, ink);
        const [u, v] = points.head;
        line(u + 6, v - 4, u + 20, v - 4, '#a4eae7', 5);
        dot('root', 14, accent);
      }
      for (const chain of [['root', 'hipjoint', 'femur', 'tibia', 'toes'], ['thorax', 'clavicle', 'humerus', 'radius']]) {
        let last = chain[0];
        for (const name of chain.slice(1)) {
          connect(last, side + name, color, 12);
          last = side + name;
        }
        for (const name of chain.slice(1)) {
          dot(side + name, 12, color);
          dot(side + name, 6, side === 'r' ? '#fa7748' : paper);
        }
      }
    }
    if (phase % .5 < (clip === 'run' ? .21 : .41)) {
      const [cx] = points[half + 'tibia'];
      line(cx - 16, floor, cx + 42, floor, accent, 5);
    }
    if (options.sourceOnly) return;
    puppet(dummy, clip, phase, y, zoom, options);
    label(x, 'Motion capture', track.source.replace('_', ' / ') + '   ·   120 HZ');
    label(y, 'Keyed mannequin', Math.round(clips[clip].duration * 60) + ' FRAMES   ·   60 FPS');
  }

  function loadout(clip, phase, options) {
    const progress = options.progress ?? phase;
    const equipped = options.selection ?? equipment.slice(0, options.parts ?? Math.min(9, Math.max(0, Math.floor((progress - .07) * 15))));
    const count = equipped.length;
    header('Equip armor');
    arrow();
    for (let i = 0; i < equipment.length; i++) {
      const u = 150 + (i % 3) * 158, v = 179 + Math.floor(i / 3) * 145;
      const image = art['armor-' + equipment[i]], s = 105 / Math.max(image.width, image.height);
      const active = equipped.includes(equipment[i]);
      rect(u - 72, v - 66, 144, 132, active ? '#f9dfca' : '#f0eee7', 16);
      if (active) {
        oval(u + 52, v - 47, 10, 10, accent);
        line(u + 48, v - 47, u + 51, v - 44, paper, 2.4);
        line(u + 51, v - 44, u + 56, v - 50, paper, 2.4);
      }
      ctx.drawImage(image, u - image.width * s / 2, v - image.height * s / 2, image.width * s, image.height * s);
    }
    backdrop(891, '#ffd4b6', phase * Math.PI * 2);
    const zoom = (clip === 'jump' || clip === 'cheer') ? .88 : 1.035;
    const distance = (clips[clip].groundSpeed ?? 0) * clips[clip].duration * zoom / scale;
    field(891, distance ? { distance, offset: distance * phase } : null, false);
    puppet(data.gear[options.weapon]?.rig ?? relay, clip, phase, 891, zoom, { ...options, equipped });
    label(309, 'Equipment bank', count + ' OF 9 EQUIPPED');
    label(891, count === 9 ? 'Relay' : 'Mannequin', 'SAME ANIMATION KEYS');
  }

  // Landmarks measured on the 512 × 768 portrait. Hidden joints are inferred
  // separately when fitting the two-sided skeleton on the right.
  const sourceJoints = [[252,128], [235,193], [224,233], [209,326], [235,403], [248,442],
    [249,365], [245,526], [227,662], [283,703], [265,522], [252,641], [299,674],
    [190,201], [137,216], [294,400], [302,434], [264,235], [274,323]];
  const edges = [[0,1],[1,2],[2,3],[3,4],[4,5],[1,6],[6,7],[7,8],[8,9],
    [6,10],[10,11],[11,12],[1,13],[13,14],[1,17],[17,18],[18,15],[15,16]];
  function trace(points, links, amount, radius) {
    for (const [i, [a, b]] of links.entries()) {
      const t = Math.min(1, Math.max(0, amount * links.length - i));
      if (!t) continue;
      const [x,y] = points[a], [u,v] = points[b];
      const end = [mix(x, u, t), mix(y, v, t)];
      line(x, y, ...end, ink, radius * 1.15);
      line(x, y, ...end, '#81f0e2', radius * .55);
      for (const [cx, cy] of [[x,y], end]) {
        oval(cx, cy, radius, radius, ink);
        oval(cx, cy, radius * .54, radius * .54, '#affff0');
      }
    }
  }

  function build(phase, options) {
    header('Image to skeleton');
    const assembly = ease(phase, .27, .53);
    const overlay = options.bones ? 1 : ease(phase, .4, .54) * (1 - ease(phase, .79, .93));
    const show = ease(phase, .08, .34);
    const moving = phase >= .63;
    const stride = moving ? (phase - .63) * 2 / .37 : 0;
    const zoom = 1.035, x = 891;
    const distance = clips.walk.groundSpeed * clips.walk.duration * zoom / scale;
    const travel = { distance, offset: stride * distance };
    ctx.save(); ctx.translate(309 - 256 * .678, floor - 720 * .678); ctx.scale(.678, .678);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 1 - .38 * show;
    ctx.drawImage(art.courier, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    trace(sourceJoints, edges, show, 9.5);
    ctx.restore();
    arrow();
    if (assembly < 1) {
      ctx.save(); ctx.globalAlpha = 1 - assembly;
      for (let i = 0; i < 9; i++) rect(x - 70 + (i % 3 - 1) * 157, 113 + Math.floor(i / 3) * 145, 140, 132, '#efece4', 15);
      ctx.restore();
    }
    ctx.save(); ctx.globalAlpha = assembly;
    field(x, travel, true);
    ctx.restore();
    puppet(relay, moving ? 'walk' : 'idle', stride % 1, x, zoom,
      { assembly, overlay, weight: ease(phase, .63, .67) });
    label(309, phase < .08 ? 'Source image' : 'Mark the joints', 'CHARACTER STUDY   ·   2K');
    label(x, assembly < .05 ? 'Separate the parts' : assembly < 1 ? 'Fit the pivots' :
      moving ? 'Test the walk' : 'Bind the skeleton', assembly < .5 ? '9 DRAWINGS   ·   HIDDEN EDGES FILLED' :
      '17 BONES   ·   15 SLOTS');
  }

  function magic(phase, options) {
    const frame = Math.min(191, Math.floor(phase * 192 + 1e-8)), index = frame % 96;
    const title = frame < 10 ? 'Rest' : frame < 44 ? 'Gather' : frame < 62 ? 'Open palm' :
      frame < 116 ? 'Starlight' : frame < 144 ? 'Release' : 'Rest';
    header('Magic gesture');
    const width = 324, height = width * 1.5, left = 309 - width / 2, top = floor - 1000 * width / 720;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(art['gesture-' + Math.floor(frame / 96)], index % 12 * 312, Math.floor(index / 12) * 468, 312, 468,
      left, top, width, height);
    ctx.restore();
    if (options.bones) {
      const keys = data.gesture.frames;
      const i = keys.findIndex(row => row[0] > frame), a = keys[i - 1], b = keys[i];
      const t = (frame - a[0]) / (b[0] - a[0]);
      const points = a.slice(1).map(([x,y], j) => [left + mix(x, b[j+1][0], t) * width / 720,
        top + (mix(y, b[j+1][1], t) - 100) * width / 720]);
      trace(points, [[0,1],[1,2],[2,3]], 1, 5.7);
    }
    arrow();
    backdrop(891, '#d2e8e4', phase * Math.PI * 2);
    field(891, null, false);
    puppet(data.magic, 'magic', phase, 876, 1.035, options);
    rect(637, 107, 149, 34, ink, 17);
    text(title, 711, 125, 18, 700, paper, 'center');
    label(309, 'Veo 3.1 Lite', 'VIDEO   ·   24 FPS   ·   FRAME ' + String(frame).padStart(3, '0'));
    label(891, 'Relay', 'SPINE 4.2   ·   60 FPS   ·   ' + (phase * 8).toFixed(2) + ' S');
  }

  function weapons(clip, phase, options) {
    header('Weapon slot');
    arrow();
    const id = options.weapon, load = data.gear[id];
    for (const [i, key] of ['star','moon'].entries()) {
      const x = 184 + 249 * i, image = art['prop-' + key], s = 329 / image.height;
      const active = id === key;
      rect(x - 112, 115, 224, 430, active ? '#f9dfca' : '#efede6', 20);
      if (active) {
        oval(x + 84, 144, 13, 13, accent);
        line(x + 79, 144, x + 83, 148, paper, 2.7);
        line(x + 83, 148, x + 90, 139, paper, 2.7);
      }
      ctx.drawImage(image, x - image.width * s / 2, 146, image.width * s, image.height * s);
      text(i ? 'Crescent' : 'Star', x, 507, 24, 700, active ? red : ink, 'center');
    }
    const zoom = (clip === 'jump' || clip === 'cheer') ? .88 : 1.035;
    const distance = (clips[clip].groundSpeed ?? 0) * clips[clip].duration * zoom / scale;
    backdrop(891, '#ffd4b6', phase * Math.PI * 2);
    field(891, distance ? { distance, offset: distance * phase } : null, false);
    const state = puppet(load?.rig ?? relay, clip, phase, 868, zoom, { ...options, equipped: options.selection });
    if (load && options.bones) {
      const bone = state.world.get(load.pin.target), [dx,dy] = load.pin.to;
      const x = state.x + (bone.x + dx * bone.cos - dy * bone.sin) * state.mul;
      const y = floor - (bone.y + dy * bone.cos + dx * bone.sin) * state.mul;
      oval(x, y, 10, 10, ink); oval(x, y, 6, 6, '#ffd073');
    }
    label(309, 'Wand designs', 'ONE FRONT HAND SLOT');
    label(891, id === 'star' ? 'Star wand' : id === 'moon' ? 'Crescent wand' : 'Empty slot', 'SAME ANIMATION KEYS');
  }

  function artDirection(phase, options) {
    const { comparison } = data;
    header('Style reference');
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(art.helmet, 45, 114, 385, 385);
    if (!options.story || phase >= .2) ctx.drawImage(art.courier, 801, 80, 339, 508);
    ctx.restore();
    if (options.story && phase < .42) {
      arrow();
      label(245, 'Helmet study', 'STYLE ANCHOR   ·   2K');
      if (phase < .2) {
        text('Create from a reference', 932, 302, 28, 700, ink, 'center');
        section('NANO BANANA 3   ·   2K', 932, 350, 'center');
      } else label(970, 'Character study', 'NANO BANANA 3   ·   2K');
      return;
    }
    const focus = (x, y, width, pos) => {
      const bottom = y + width, right = x + width;
      for (const [i, j, dx, dy] of [[x, y, 1, 1], [right, y, -1, 1], [x, bottom, 1, -1], [right, bottom, -1, -1]]) {
        line(i, j, i + 14 * dx, j, accent, 2.6);
        line(i, j, i, j + 14 * dy, accent, 2.6);
      }
      const top = y + pos * width;
      line(x, top, right, top, 'rgba(230,77,32,.7)', 2);
    };
    const pos = .5 - .5 * Math.cos(phase * 2 * Math.PI);
    focus(72, 152, 331, pos);
    focus(913, 111, 118, pos);
    ctx.save(); ctx.setLineDash([6, 8]);
    line(403, 180, 907, 180, '#a4a59e', 1.4);
    ctx.restore();
    rect(583, 154, 144, 52, ink, 26);
    text('Compare', 655, 181, 21, 700, paper, 'center');
    const rows = [['Style similarity', comparison.similarity], ['Evidence confidence', comparison.confidence.score]];
    for (const [i, [title, value]] of rows.entries()) {
      const y = 273 + i * 104;
      text(title, 485, y, 22, 700, ink);
      text(value.toFixed(i === 0 ? 2 : 0) + (i === 0 ? '%' : '/100'), 816, y, 24, 700, ink, 'right');
      rect(485, y + 25, 331, 13, '#dcdcd4', 7);
      rect(485, y + 25, 331 * value / 100, 13, i ? '#41687a' : accent, 7);
    }
    text('Inspect the fins, visor and ear disc.', 651, 485, 20, 400, muted, 'center');
    label(245, 'Helmet study', 'STYLE ANCHOR   ·   2K');
    label(970, 'Character study', 'NANO BANANA 3   ·   2K');
  }

  const faulty = data.faults.map(fault => {
    const rig = structuredClone(relay);
    rig.animations.run.bones[fault.channel] = fault.track;
    return rig;
  });
  function failure(phase, options) {
    const i = options.fault ?? 0, f = data.faults[i];
    const time = options.exact ? phase : f.phase + (phase < .25 ? (phase - .25) * .28 :
      phase > .75 ? (phase - .75) * .28 : 0);
    const pos = i === 2 && !options.exact ? Math.min(.11, time) : (time + 1) % 1;
    const timeLabel = Math.round(pos * clips.run.duration * 60);
    header(f.label, '0' + (i + 1));
    arrow();
    for (const [rig, x, good] of [[faulty[i], 309, false], [relay, 891, true]]) {
      const distance = clips.run.groundSpeed * clips.run.duration * .94 / scale;
      field(x, { distance, offset: pos * distance }, !good);
      const view = puppet(rig, 'run', pos, x, .94, { ...options, bones: false });
      const part = view.body.find(layer => layer.id === f.bone);
      const u = x + part.cx * view.mul, v = floor - part.cy * view.mul;
      const color = good ? '#227161' : red;
      if (i === 2 && pos <= .11) {
        const expected = x + (37 - 432 * pos) * .94;
        const actual = x + view.world.get('near-foot').x * view.mul;
        ctx.save(); ctx.setLineDash([6, 6]);
        line(expected, floor - 102, expected, floor + 12, ink, 2.8);
        ctx.restore();
        line(expected - 12, floor + 4, expected + 12, floor + 4, ink, 3.2);
        if (!good) {
          line(expected, floor - 75, actual, floor - 75, color, 3);
          line(actual, floor - 81, actual, floor - 69, color, 3);
        }
        text('Plant', expected - 102, floor - 63, 18, 700, ink, 'right');
        line(expected - 90, floor - 63, expected - 10, floor - 63, ink, 1.6);
      }
      const r = i === 1 ? 64 : i === 0 ? 35 : 44;
      ctx.strokeStyle = color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(u, v, r, 0, 2 * Math.PI); ctx.stroke();
      const direction = u > x ? 1 : -1;
      const a = u + (r + 6) * direction, b = Math.min(x + 240, Math.max(x - 240, a + 37 * direction));
      line(a, v, b, v, color, 2);
      oval(b, v, 4, 4, color);
      rect(x - 238, 110, 117, 34, color, 17);
      text(good ? 'Corrected' : 'Flagged', x - 179, 128, 18, 700, '#fff', 'center');
    }
    const info = f.issue;
    label(309, f.label, 'PEAK   ' + Math.round(info.value) + ' ' + info.unit.toUpperCase());
    label(891, ['Glove attached', 'Smooth turn', 'Foot planted'][i], 'RUN   ·   FRAME ' + timeLabel);
  }

  function collection(phase) {
    header('Six moves on one rig');
    for (const [i, id] of Object.keys(clips).entries()) {
      const x = 216 + i % 3 * 384, y = 316 + Math.floor(i / 3) * 287;
      // Play a whole number of each action in the looping montage.
      const t = (phase * Math.round(6.6 / clips[id].duration) + i * .13) % 1;
      ctx.save();
      ctx.translate(0, y - floor);
      if (i % 3 < 2) line(x + 192, floor - 210, x + 192, floor + 30, '#d0d1c9');
      line(x - 135, floor, x + 135, floor, '#aeb4b1');
      puppet(relay, id, t, x, .435, {});
      text(id[0].toUpperCase() + id.slice(1), x, floor + 34, 24, 700, ink, 'center');
      ctx.restore();
    }
  }

  return function render(mode, clip, phase, options = {}) {
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    rect(0, 0, w, h, paper);
    if (mode === 'reference') reference(clip, phase, options);
    else if (mode === 'armor') loadout(clip, phase, options);
    else if (mode === 'build') build(phase, options);
    else if (mode === 'magic') magic(phase, options);
    else if (mode === 'weapons') weapons(clip, phase, options);
    else if (mode === 'art') artDirection(phase, options);
    else if (mode === 'collection') collection(phase);
    else if (mode === 'review') failure(phase, options);
    else motion(clip, phase, options);
    rect(0, h - 4, w * phase, 4, accent);
  };
}
