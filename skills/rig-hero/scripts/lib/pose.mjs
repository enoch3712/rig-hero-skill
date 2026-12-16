// The exporter supports rigid regions with linear rotation, translation and opacity keys.
function value(keys, time, channel) {
  if (!keys?.length) return 0;
  let lo = 0, hi = keys.length - 1;
  if (time <= keys[lo].time) return keys[lo][channel];
  if (time >= keys[hi].time) return keys[hi][channel];
  while (hi > lo + 1) {
    const mid = (lo + hi) >> 1;
    if (time < keys[mid].time) hi = mid;
    else lo = mid;
  }
  const t = (time - keys[lo].time) / (keys[hi].time - keys[lo].time);
  return keys[lo][channel] + (keys[hi][channel] - keys[lo][channel]) * t;
}

export function worldTransforms(rig, clip, time, weight = 1) {
  const transforms = new Map();
  const tracks = clip ? rig.animations[clip].bones : {};
  for (const bone of rig.bones) {
    const parent = transforms.get(bone.parent) ?? { x: 0, y: 0, angle: 0, cos: 1, sin: 0 };
    const track = tracks[bone.name];
    const x = (bone.x ?? 0) + weight * value(track?.translate, time, 'x');
    const y = (bone.y ?? 0) + weight * value(track?.translate, time, 'y');
    const angle = parent.angle + ((bone.rotation ?? 0) + weight * value(track?.rotate, time, 'value')) * Math.PI / 180;
    transforms.set(bone.name, {
      x: parent.x + x * parent.cos - y * parent.sin,
      y: parent.y + x * parent.sin + y * parent.cos,
      cos: Math.cos(angle), sin: Math.sin(angle), angle,
    });
  }
  return transforms;
}

export function regions(rig, transforms, clip = null, time = 0) {
  return rig.slots.map(slot => {
    const keys = clip && rig.animations[clip].slots?.[slot.name]?.alpha;
    const alpha = keys?.length && time >= keys[0].time ? value(keys, time, 'value') :
      (slot.color ? parseInt(slot.color.slice(6), 16) / 255 : 1);
    const t = transforms.get(slot.bone);
    const a = rig.skins[0].attachments[slot.name][slot.attachment];
    const cx = t.x + a.x * t.cos - a.y * t.sin;
    const cy = t.y + a.x * t.sin + a.y * t.cos;
    const angle = t.angle + (a.rotation ?? 0) * Math.PI / 180;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const dx = (Math.abs(cos) * a.width + Math.abs(sin) * a.height) / 2;
    const dy = (Math.abs(sin) * a.width + Math.abs(cos) * a.height) / 2;
    return { id: slot.name, cx, cy, cos, sin, alpha, width: a.width, height: a.height,
      left: cx - dx, right: cx + dx, bottom: cy - dy, top: cy + dy };
  });
}

export function pose(rig, clip, time) {
  return regions(rig, worldTransforms(rig, clip, time), clip, time);
}
