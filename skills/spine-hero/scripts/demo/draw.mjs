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
    if (!name.includes('-')) return;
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
    text('SPINE HERO', 82, 43, 26, 900, ink, 'left', 'italic');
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

  function puppet(rig, clip, phase, x, zoom, options) {
    const armor = rig !== dummy;
    const time = clips[clip].duration * phase;
    const world = worldTransforms(rig, clip, time);
    const body = regions(rig, world);
    const base = options.equipped && new Map(regions(dummy, world).map(r => [r.id, r]));
    const jump = clip === 'jump' ? Math.max(0, (world.get('hip').y / scale - 210) / 85) : 0;
    const mul = zoom / scale;
    const origin = floor;
    oval(x + 5, origin, 102 * (1 - .3 * jump) * zoom, 7 * zoom, 'rgba(24,38,47,.14)');
    ctx.save();
    ctx.translate(x, origin); ctx.scale(mul, mul);
    ctx.imageSmoothingQuality = 'high';
    if (options.bones) ctx.globalAlpha = .56;
    for (let layer of body) {
      const { id } = layer;
      const name = id.replace(/^(near|far)-/, '');
      const equipped = armor && (!base || options.equipped.includes(name));
      if (base && !equipped) layer = base.get(id);
      if (!layer) continue;
      const asset = (id.startsWith('far-') ? 'far-' : '') + (equipped ? 'armor-' : 'mannequin-') + name;
      ctx.save();
      ctx.translate(layer.cx, -layer.cy);
      ctx.rotate(-Math.atan2(layer.sin, layer.cos));
      ctx.drawImage(art[asset], -layer.width / 2, -layer.height / 2);
      ctx.restore();
    }
    if (options.bones) {
      ctx.globalAlpha = 1;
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
    puppet(options.armor === false || options.rig ? dummy : relay, clip, phase, y, zoom, options.rig ? { bones: true } : options);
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

  const equipment = ['thigh', 'shin', 'foot', 'torso', 'arm', 'forearm', 'hand', 'scarf', 'head'];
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
    puppet(relay, clip, phase, 891, zoom, { ...options, equipped });
    label(309, 'Equipment bank', count + ' OF 9 EQUIPPED');
    label(891, count === 9 ? 'Relay' : 'Mannequin', 'SAME ANIMATION KEYS');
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
    else if (mode === 'art') artDirection(phase, options);
    else if (mode === 'collection') collection(phase);
    else if (mode === 'review') failure(phase, options);
    else motion(clip, phase, options);
    rect(0, h - 4, w * phase, 4, accent);
  };
}
