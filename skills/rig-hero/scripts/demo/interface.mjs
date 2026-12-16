export const style = [
  '*{box-sizing:border-box} :root{font:16px/1.5 system-ui,sans-serif;color:#152437;background:#eeeae1;--ink:#152437;--paper:#faf7ef;--accent:#b7301b}',
  'body{margin:0}main{max-width:1120px;width:calc(100% - 48px);margin:clamp(16px,3vh,36px) auto}h1{font-size:20px;letter-spacing:-.7px;margin:0}',
  'header,nav,.panel,.row,.switches,.group{display:flex;align-items:center;gap:8px;flex-wrap:wrap}header{justify-content:space-between;margin-bottom:16px;gap:14px}',
  'button,select{cursor:pointer;border:none;background:transparent;color:inherit;font:inherit;font-weight:600;font-size:14px;min-height:40px;padding:8px 14px;border-radius:10px}',
  'button:hover,select:hover{background:#1524370c}nav button[aria-pressed=true],#play{background:var(--ink);color:white}button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid #ed5428;outline-offset:3px}',
  'canvas{display:block;width:100%;height:auto}.deck{overflow:hidden;background:var(--paper);border:1px solid #cbc9be;border-radius:20px;box-shadow:0 6px 16px #22282008}',
  '.panel{background:#fffdf9;border-top:1px solid #d5d4cb;padding:15px 20px;gap:16px;justify-content:space-between}.row{width:100%;flex-wrap:nowrap;gap:16px}',
  '.group,.switches{gap:4px}button[aria-pressed=true]{color:#a53615;background:#fbe2d3}nav{gap:2px}#play{width:84px}#play:hover{background:#314559}',
  '#save{color:white;background:#152437}#save:hover{background:#314559}#save:disabled{opacity:.45;cursor:default}',
  '#time{white-space:nowrap;font:600 14px ui-monospace,monospace;font-variant-numeric:tabular-nums}input{min-width:0;flex:1;accent-color:var(--accent);height:24px;cursor:pointer}',
  '#hint{font-size:15px;color:#425464;max-width:84ch;min-height:3em}footer{display:flex;gap:16px;align-items:baseline;justify-content:space-between;padding:0 4px}',
  'small{font-size:12px;color:#506173;white-space:nowrap}strong{font-weight:680}select{border:1px solid #ddd7ce}#stage:is([data-mode=armor],[data-mode=weapons]){cursor:pointer}[hidden]{display:none!important}',
  '@media(max-width:1020px){header{flex-direction:column;justify-content:center;gap:6px}nav{justify-content:center}}',
  '@media(max-width:850px){main{width:calc(100% - 18px);margin:12px auto}header{justify-content:center;flex-direction:column;gap:5px;margin:0 0 10px}nav{justify-content:center}',
  'button,select{font-size:13px;min-height:40px;padding:6px 10px}.panel{padding:10px;justify-content:center;gap:6px}.row{gap:10px}#play{width:66px}.group{justify-content:center;gap:0}',
  '.switches{justify-content:center}#time{font-size:11px}footer{flex-direction:column;gap:0}#hint{font-size:14px;min-height:auto}h1{font-size:17px}}',
  '@media(max-width:480px){nav button{padding:7px 8px}nav{gap:0}#time{display:none}.deck{border-radius:12px}.group button{padding:7px 8px}#load{gap:4px}#load button{font-size:12px;padding:6px 8px}}',
].join('\n');

export const markup = [
  '<main><header><h1>Relay · Motion lab</h1>',
  '<nav aria-label="Demonstration" id="modes"></nav></header>',
  '<div class="deck"><canvas width="1440" height="810" id="stage" role="img"></canvas>',
  '<div class="panel"><div class="row"><button id="play" type="button">Pause</button>',
  '<input type="range" min="0" max="1000" value="0" id="scrub" aria-label="Animation timeline">',
  '<output id="time" for="scrub"></output>',
  '<select id="speed" aria-label="Playback speed"><option value=".25">0.25×</option><option value=".5">0.5×</option>',
  '<option value="1" selected>1×</option><option value="1.5">1.5×</option></select></div>',
  '<div class="group" id="actions" role="group" aria-label="Clip or review round"></div>',
  '<div class="switches"><button type="button" id="bones">Bones</button><button type="button" id="armor">Armor</button></div>',
  '<div class="group" id="load" role="group" aria-label="Equipped parts" hidden></div>',
  '<button type="button" id="save" hidden>Save loadout</button></div></div>',
  '<footer><p id="hint" aria-live="polite"></p><small>Space to play · ← → to step</small></footer></main>',
].join('\n');

// Stringified into the standalone document. Keep dependencies in parameters.
export function controls(data, render) {
  const element = id => document.getElementById(id);
  const modes = { motion: 'Motion', art: 'Style', build: 'Build', reference: 'Timing',
    armor: 'Armor', weapons: 'Weapons', magic: 'Magic', review: 'Review' };
  const stops = {
    build: { 0: 'Source', 200: 'Joints', 400: 'Fit', 570: 'Skeleton', 810: 'Walk' },
    magic: { 0: 'Rest', 30: 'Gather', 56: 'Open palm', 78: 'Starlight', 126: 'Release' },
  };
  const names = { idle: 'Idle', walk: 'Walk', run: 'Run', jump: 'Jump', cheer: 'Cheer', bow: 'Bow' };
  const items = ['thigh', 'shin', 'foot', 'torso', 'arm', 'forearm', 'hand', 'scarf', 'head'];
  const labels = ['Thigh', 'Shin', 'Boot', 'Chest', 'Shoulder', 'Bracer', 'Glove', 'Scarf', 'Helmet'];
  const parts = new Set(items);
  let mode = 'motion', clip = 'run', phase = .38, fault = 0, bones = false, armor = true, weapon = 'none';
  let firstSwap = true;
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches, last = performance.now(), frozen = false;
  const set = (btn, on) => btn.setAttribute('aria-pressed', String(on));
  function options(container, values, active, onChange) {
    const group = element(container);
    group.replaceChildren();
    for (const [id, label] of Object.entries(values)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      set(btn, active(id));
      btn.onclick = () => {
        onChange(id);
        refresh();
        [...element(container).children].find(b => b.textContent === label)?.focus({ preventScroll: true });
      };
      group.append(btn);
    }
    group.hidden = !group.childElementCount;
  }
  function togglePart(id) {
    if (parts.has(id)) parts.delete(id);
    else parts.add(id);
  }
  const span = () => mode === 'art' ? 4 : mode === 'build' ? 6 : mode === 'magic' ? 8 :
    mode === 'review' ? (playing ? 2 : data.clips.run.duration) : data.clips[clip].duration;
  function pause() {
    if (playing && mode === 'review') {
      phase = data.faults[fault].phase + (phase < .25 ? (phase - .25) * .28 : phase > .75 ? (phase - .75) * .28 : 0);
      if (fault === 2) phase = Math.min(.11, phase);
    }
    playing = false;
  }
  function paint() {
    render(mode, clip, phase, { bones, armor, weapon, fault, exact: !playing, selection: [...parts] });
    if (stops[mode]) {
      const active = Object.keys(stops[mode]).findLastIndex(k => Number(k) <= phase * (mode === 'magic' ? 192 : 1000) + 1e-8);
      [...element('actions').children].forEach((btn, i) => set(btn, i === active));
    }
    element('time').textContent = (phase * span()).toFixed(2) + ' / ' + span().toFixed(2) + ' s';
    element('scrub').value = Math.round(phase * 1000);
  }
  function refresh() {
    const stage = element('stage');
    stage.dataset.mode = mode;
    const hint = {
      motion: 'One 17-bone rig drives both characters. Toggle the bones to inspect the joints, or remove the armor without restarting the motion.',
      reference: 'A side view of CMU motion capture drives the timing and arm swing. The mannequin uses its own limb lengths, foot contacts and balance.',
      armor: 'Choose pieces, then save your selection as relay-loadout.json. Use it with the equip command in the example project. Both sides share one drawing.',
      weapons: 'Switch wands in the front hand without interrupting the movement. Bones shows the hand anchor in gold. Save loadout includes your armor choices.',
      build: 'Mark joints on the portrait, fill the hidden edges on a separate sheet, then fit each drawing to its pivot. Choose a stage to pause there.',
      magic: 'Veo 3.1 Lite is on the left. The right uses marked shoulder, elbow, wrist and glove positions from this clip. Bones shows both traces. Step with the arrow keys at 24 fps.',
      art: 'The full character used this helmet as its reference in Google Flow. The scores compare the original 2K files. Palette and detail cannot establish stylistic identity.',
      review: 'Round ' + (fault + 1) + ' of 3. ' + ['Trace the wrist to the glove.', 'Step through the single bad helmet key.', 'Track the foot against the moving floor.'][fault] +
        ' The left copy contains a deliberate error. Playback holds at the worst frame for inspection.',
    }[mode];
    element('hint').textContent = hint;
    stage.setAttribute('aria-label', modes[mode] + '. ' + (mode === 'review' ? data.faults[fault].label :
      mode === 'art' ? 'Helmet and character studies' : mode === 'magic' ? 'Video and rig' :
      mode === 'build' ? 'Portrait to skeleton' : names[clip]) + '. ' + hint);
    options('modes', modes, id => id === mode, id => {
      mode = id;
      if (mode === 'weapons' && firstSwap) { weapon = 'star'; firstSwap = false; }
      if (stops[mode]) phase = 0;
      if (mode === 'reference' && !data.capture[clip]) clip = 'run';
      if (mode === 'review') phase = playing ? .5 : data.faults[fault].phase;
    });
    const choices = stops[mode] ?? (mode === 'reference' ? { walk: 'Walk', run: 'Run' } :
      mode === 'review' ? { 0: '1 · Placement', 1: '2 · Continuity', 2: '3 · Contact' } : mode === 'art' ? {} : names);
    options('actions', choices, id => mode === 'review' ? Number(id) === fault : id === clip, id => {
      if (stops[mode]) { pause(); phase = Number(id) / (mode === 'magic' ? 192 : 1000); }
      else if (mode === 'review') { fault = Number(id); phase = playing ? .5 : data.faults[fault].phase; }
      else { clip = id; phase = 0; }
    });
    if (mode === 'weapons') options('load', { none: 'Empty', star: 'Star wand', moon: 'Crescent wand' },
      id => id === weapon, id => { weapon = id; });
    else options('load', mode === 'armor' ? Object.fromEntries(items.map((id, i) => [id, labels[i]])) : {},
      id => parts.has(id), togglePart);
    element('play').textContent = playing ? 'Pause' : 'Play';
    element('bones').hidden = mode === 'art' || mode === 'review';
    element('armor').hidden = !['motion', 'armor'].includes(mode);
    element('save').hidden = !['armor', 'weapons'].includes(mode);
    element('save').disabled = parts.size === 0 && weapon === 'none';
    const all = parts.size === items.length;
    element('armor').textContent = mode === 'armor' ? (all ? 'Remove all' : 'Equip all') : 'Armor';
    set(element('bones'), bones);
    set(element('armor'), mode === 'armor' ? all : armor);
    paint();
  }
  element('stage').onclick = event => {
    if (!['armor', 'weapons'].includes(mode)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 1200 / rect.width;
    const y = (event.clientY - rect.top) * 675 / rect.height;
    if (mode === 'weapons') {
      if (y < 115 || y > 545) return;
      const choice = Math.abs(x - 184) <= 112 ? 'star' : Math.abs(x - 433) <= 112 ? 'moon' : null;
      if (choice) { weapon = choice; refresh(); }
      return;
    }
    const col = Math.round((x - 150) / 158), row = Math.round((y - 179) / 145);
    if (col < 0 || col > 2 || row < 0 || row > 2 ||
      Math.abs(x - 150 - col * 158) > 72 || Math.abs(y - 179 - row * 145) > 66) return;
    togglePart(items[row * 3 + col]); refresh();
  };
  element('play').onclick = () => {
    if (playing) pause();
    else { playing = true; if (mode === 'review') phase = 0; }
    last = performance.now(); refresh();
  };
  element('bones').onclick = () => { bones = !bones; refresh(); };
  element('save').onclick = () => {
    if (!['armor', 'weapons'].includes(mode) || (!parts.size && weapon === 'none')) return;
    const items = data.loadout.items.filter(item => parts.has(item.name.replace(/^(near|far)-/, '')));
    const selection = { items };
    if (parts.has('scarf')) selection.review = structuredClone(data.loadout.review);
    if (weapon !== 'none') {
      const { item, pin, seam, separate } = data.gear[weapon];
      items.push(item);
      selection.review ??= { seams: [] };
      selection.review.seams.push(seam);
      selection.review.pins = [pin];
      selection.review.separate = separate.filter(([id]) => id !== 'scarf' || parts.has('scarf'));
    }
    const blob = new Blob([JSON.stringify(selection, null, 2) + '\n'], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'relay-loadout.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  element('armor').onclick = () => {
    if (mode === 'armor') {
      if (parts.size === items.length) parts.clear();
      else for (const id of items) parts.add(id);
    } else armor = !armor;
    refresh();
  };
  element('scrub').oninput = event => { playing = false; phase = Number(event.target.value) / 1000; refresh(); };
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || ['INPUT', 'SELECT'].includes(e.target.tagName)) return;
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); element('play').click(); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault(); pause();
      const n = Math.round(span() * (mode === 'magic' ? 24 : 60));
      phase = (Math.round(phase * n) + (e.key === 'ArrowRight' ? 1 : -1) + n) % n / n;
      refresh();
    }
  });
  const tick = now => {
    if (frozen) return;
    if (playing && !document.hidden) {
      phase = (phase + Math.max(0, Math.min(100, now - last)) / 1000 * Number(element('speed').value) / span()) % 1;
      paint();
    }
    last = now;
    requestAnimationFrame(tick);
  };
  refresh();
  requestAnimationFrame(tick);
  return { render, clips: data.clips, freeze() { frozen = true; } };
}
