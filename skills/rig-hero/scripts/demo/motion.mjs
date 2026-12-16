// World coordinates use Spine's Y-up convention. Angles are counterclockwise.
// Limbs point down the negative Y axis before rotation. One set of keys drives both looks.
const radians = Math.PI / 180, turn = 2 * Math.PI;
const { cos, sin, hypot } = Math;
const wrap = f => f - Math.floor(f);
const blend = (a, b, t) => a + (b - a) * t;
const round = n => +n.toFixed(5);
const sole = 23.5;
// In the portrait the visible leg is slightly closer to the viewer. Keep the
// two projected tracks parallel and use the same offsets in setup and in motion.
const hipX = side => -6 * side;
const ground = side => side > 0 ? 0 : 7;
const stance = side => side > 0 ? -13 : 16;
const touchdown = 68 / 96;
const step = (a, b, time) => {
  const x = Math.max(0, Math.min(1, (time - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// Cubic Hermite curves give the airborne foot the same velocity as the moving
// track at touchdown. Columns are phase, value and derivative per cycle.
function curve(time, keys) {
  for (let i = 1; i < keys.length; i++) {
    const [a, u, du = 0] = keys[i - 1], [b, v, dv = 0] = keys[i];
    if (time > b) continue;
    const t = (time - a) / (b - a);
    return blend(u, v, t * t * (3 - 2 * t)) + (b - a) * t * (1 - t) * (du * (1 - t) - dv * t);
  }
  return keys.at(-1)[1];
}

const gait = {
  walk: { start: 56, travel: 226, flat: .425, lift: .59, pitch: -32 },
  run: { start: 37, travel: 432, flat: .11, lift: .25, pitch: -46 },
};

// The two cut soles have a rounded toe. Measured support heights every four
// degrees prevent a rectangular foot approximation from pushing ink underground.
const support = [sole, 25.65, 27.7, 29.75, 31.85, 33.95, 36.07, 38.1, 40.1, 41.92, 43.62, 45.15, 46.5];
function roll(angle) {
  const steps = -angle / 4;
  let dx = 0, height = sole;
  for (let i = 0; i < steps; i++) {
    const fraction = Math.min(steps - i, 1);
    const next = blend(support[i], support[i + 1], fraction);
    dx += 4 * radians * fraction * (height + next) / 2;
    height = next;
  }
  return [dx, height];
}

function stride(id, f) {
  const { start, travel, flat, lift, pitch } = gait[id];
  function stance(t) {
    const angle = pitch * step(flat, lift, t);
    const [dx, height] = roll(angle);
    return [start - travel * t + dx, height, angle];
  }
  if (f <= lift) return stance(f);
  const [x, y] = stance(lift);
  const run = id === 'run';
  const airborne = (first, knots, last, slope = 0) =>
    curve(f, [[lift, first, slope], ...knots, [1, last, slope]]);
  return [
    airborne(x, run ? [[.388, -101], [.69, -10, 450], [.866, 75]] :
      [[.631, -65], [.817, 0, 480], [.944, 62]], start, -travel),
    airborne(y, run ? [[.5, 129], [.795, 78, -220]] : [[.695, 64], [.86, 35, -72]], sole),
    airborne(pitch, run ? [[.51, -81], [.71, -44, 330], [.89, 11]] :
      [[.66, -41], [.83, -6, 245], [.94, 10]], 0),
  ];
}

function leg(x, y) {
  const a = 97, b = 96;
  const length = hypot(x, y);
  if (length > a + b || length < Math.abs(a - b)) throw new Error('Unreachable ankle at ' + [x, y]);
  const mid = Math.atan2(x, -y);
  const angle = (m, n) => Math.acos((length ** 2 + m ** 2 - n ** 2) / (2 * length * m));
  return [(mid + angle(a, b)) / radians, (mid - angle(b, a)) / radians];
}

// The measured capture supplies timing and arm swing. Mirror and average the two
// halves of the stride, then smooth the seam. Never transfer source limb lengths.
function armSwing(track, phase, run) {
  function sample(t, side, from, to) {
    const pos = wrap(t) * track.frames.length;
    const angle = n => {
      const row = track.frames[n % track.frames.length];
      const u = row[track.names.indexOf(side + from)], v = row[track.names.indexOf(side + to)];
      return Math.atan2(v[0] - u[0], u[1] - v[1]) / radians;
    };
    return blend(angle(Math.floor(pos)), angle(Math.floor(pos) + 1), pos % 1);
  }
  const motion = (a, b) => [-1, 0, 1].reduce((sum, i) => {
    const t = phase + i / track.frames.length;
    return sum + (sample(t, 'r', a, b) + sample(t + .5, 'l', a, b)) / 6;
  }, 0);
  const arm = motion('clavicle', 'humerus'), forearm = motion('humerus', 'radius');
  return run ? [arm * 1.65 + 15, forearm * 1.25 - 14] : [arm * 1.35 + 6, forearm * .77 + 23];
}

function keyPose(id, f, reference) {
  const run = id === 'run', moving = !!gait[id];
  const breath = sin(turn * f), strideWave = cos(2 * turn * (f - (run ? .09 : .04)));
  const jump = id === 'jump', cheer = id === 'cheer';
  const air = jump && f >= .25 && f <= touchdown ? (f - .25) / (touchdown - .25) : 0;
  const flight = 4 * air * (1 - air);
  const bend = jump ? curve(f, [[0, 0], [.152, 1], [.25, 0], [touchdown, 0], [.78, .78], [1, 0]]) : 0;
  const raise = cheer ? step(.09, .3, f) * (1 - step(.64, .89, f)) : 0;
  const bow = id === 'bow' ? step(.08, .43, f) * (1 - step(.58, .94, f)) : 0;
  const hip = moving ? (run ? 197 - 10 * strideWave : 206 - 5 * strideWave) :
    215.1 + (jump ? flight * 85 - bend * 56 : .45 * breath - raise * 2 - bow * 8);
  const torso = moving ? (run ? -15 : -5) - 1.8 * strideWave :
    -3 - .9 * breath - 29 * bend - 7 * flight + raise * 8 - bow * 47;
  const angle = {
    root: 0, hip: 0, torso, head: torso * .34 + 1.5 * sin(turn * f - .7) + raise * 7 - bow * 39,
    scarf: (moving ? (run ? -20 : -9) : 1) + (moving ? 7 : 3) * sin(turn * 2 * f + .6) - 36 * bend +
      30 * flight * cos(air * Math.PI),
  };
  for (const [prefix, sign] of [['near-', 1], ['far-', -1]]) {
    const phase = wrap(f + (sign < 0 ? .5 : 0));
    const [x, y, foot] = moving ? stride(id, phase) : [
      blend(stance(sign), sign > 0 ? 69 : -109, flight),
      sole + flight * (sign > 0 ? 152 : 134), flight * (sign > 0 ? -9 : -61),
    ];
    const [thigh, shin] = leg(x - hipX(sign), y - hip);
    let [arm, forearm] = moving ? armSwing(reference, phase, run) :
      [-9 - 5 * sign + breath * 2, 24 - 17 * sign + breath * 3];
    if (jump) {
      const drive = step(.15, .31, f) * (1 - step(.52, .75, f));
      arm += -44 * bend + drive * (sign > 0 ? -44 : 84);
      forearm += -30 * bend + drive * (sign > 0 ? 12 : 118);
    }
    if (cheer) {
      const accent = step(.38, .48, f) * (1 - step(.48, .6, f));
      arm += sign > 0 ? 126 * raise - 21 * accent : -26 * raise;
      forearm += sign > 0 ? 145 * raise - 23 * accent : 9 * raise;
    }
    if (bow) {
      arm += sign > 0 ? 21 * bow : -30 * bow;
      forearm += sign > 0 ? 13 * bow : -38 * bow;
    }
    if (!moving && sign > 0) {
      const carry = (1 - raise) * (1 - bow);
      arm += 7 * carry;
      forearm += (29 + 10 * bend) * carry;
    }
    let hand = forearm - 6 + 4 * sin(turn * phase);
    // Distribute the captured upswing across the shoulder and elbow. The
    // wrist stays in front of the visor even at the top of the running arc.
    if (run) {
      arm += .28 * Math.max(0, forearm - 60);
      forearm = 48 + .5 * (forearm - 50);
      hand = 37 + .33 * (hand - 38);
    }
    Object.assign(angle, { [prefix + 'thigh']: thigh, [prefix + 'shin']: shin, [prefix + 'foot']: foot,
      [prefix + 'arm']: arm, [prefix + 'forearm']: forearm, [prefix + 'hand']: hand });
  }
  return { hip, angle };
}

export function buildMotion(capture, scale) {
  const bind = keyPose('idle', 0);
  const bones = [{ name: 'root' }];
  const add = (name, parent, x, y) => bones.push({ name, parent, x: x * scale, y: y * scale,
    rotation: round(bind.angle[name] - bind.angle[parent]) });
  add('hip', 'root', 0, bind.hip);
  add('torso', 'hip', 0, 0);
  add('head', 'torso', 0, 128);
  add('scarf', 'torso', -15, 117);
  for (const prefix of ['near-', 'far-']) {
    const side = prefix === 'near-' ? 1 : -1;
    add(prefix + 'thigh', 'hip', hipX(side), ground(side));
    add(prefix + 'shin', prefix + 'thigh', 0, -97);
    add(prefix + 'foot', prefix + 'shin', 0, -96);
    add(prefix + 'arm', 'torso', -12 - 4 * side, 91);
    add(prefix + 'forearm', prefix + 'arm', 0, -63);
    add(prefix + 'hand', prefix + 'forearm', 0, -53);
  }
  const clips = {}, animations = {};
  const review = { bounds: [-250, -20, 250, 556].map(v => v * scale), contacts: [], pins: [] };
  // Measure the stagger independently of the solver. Walking, running and
  // jumping deliberately cross the legs, so only check stationary poses.
  review.spacing = [null, 'idle', 'cheer', 'bow'].flatMap(clip => [
    { clip, a: 'near-foot', b: 'far-foot', x: [26 * scale, 32 * scale], y: [6 * scale, 8 * scale] },
    { clip, a: 'near-shin', b: 'far-shin', x: [17 * scale, 23 * scale], y: [6 * scale, 11 * scale] },
  ]);
  review.floor = { slots: ['near-foot', 'far-foot'], y: 0, levels: { 'far-foot': ground(-1) * scale }, tolerance: 1 };
  for (const b of bones.filter(b => b.parent && !['hip', 'torso'].includes(b.name))) {
    review.pins.push({ bone: b.name, point: [0, 0], target: b.parent, to: [b.x, b.y], tolerance: .01 });
  }
  for (const [id, seconds] of Object.entries({ idle: 2.4, walk: 0, run: 0, jump: 1.6, cheer: 2, bow: 2.2 })) {
    const ref = capture[id];
    const duration = seconds || (ref.end - ref.start) / ref.rate;
    const count = Math.round(duration * 60);
    const tracks = {};
    for (let i = 0; i <= count; i++) {
      const frame = keyPose(id, i === count ? 0 : i / count, ref);
      const time = i === count ? duration : i * duration / count;
      (tracks.hip ??= { translate: [] }).translate.push({ time, x: 0, y: round((frame.hip - bind.hip) * scale) });
      for (const b of bones.slice(2)) {
        const value = round(frame.angle[b.name] - frame.angle[b.parent] - b.rotation);
        (tracks[b.name] ??= { rotate: [] }).rotate.push({ time, value });
      }
    }
    const clip = clips[id] = { duration, loop: true };
    if (ref) {
      clip.groundSpeed = gait[id].travel * scale / duration;
      clip.loopWindow = [0, count];
      clip.timing = { source: ref.source, fps: ref.rate, start: ref.start, end: ref.end };
    }
    for (const [side, start] of [['near-foot', 0], ['far-foot', .5]]) {
      const windows = ref ? [[start, start + gait[id].flat]] : id === 'jump' ? [[0, .25], [touchdown, 1]] : [[0, 1]];
      for (const [a, b] of windows) {
        review.contacts.push({ clip: id, bone: side, point: [0, -sole * scale],
          from: a * duration, to: b * duration, floor: ground(side === 'near-foot' ? 1 : -1) * scale, tolerance: scale * .8 });
      }
    }
    animations[id] = { bones: tracks };
  }
  return { bones, clips, animations, review };
}
