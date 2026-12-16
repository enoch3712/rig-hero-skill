import { inspectMotion } from '../lib/inspect-motion.mjs';

// Each review example breaks one copy. Never write these tracks into either export.
export function demonstrations(scene) {
  const { relay, clips, armoredReview, scale } = scene;
  const duration = clips.run.duration;
  const faults = [];
  for (const [code, bone, label] of [['joint-drift', 'near-hand', 'Detached glove'],
    ['rotation-pop', 'head', 'Helmet snap'], ['foot-slide', 'near-foot', 'Sliding foot']]) {
    const rig = structuredClone(relay);
    const tracks = rig.animations.run.bones;
    if (code === 'joint-drift') {
      tracks[bone].translate = [0, 17 / 44, 1].map(f => ({ time: f * duration, x: 0, y: f === 0 || f === 1 ? 0 : -86 * scale }));
    } else if (code === 'rotation-pop') {
      tracks.head.rotate[11].value += 78;
    } else {
      for (const [i, key] of tracks.hip.translate.entries()) {
        key.x = scale * 51 * Math.max(0, 1 - Math.abs(4 - i) / 4);
      }
    }
    const report = inspectMotion(rig, clips, armoredReview);
    const issue = report.issues.find(i => i.code === code && i.bone === bone && i.clip === 'run');
    if (!issue) throw new Error('Review missed the seeded ' + code + ' defect.');
    const phase = issue.frame / (clips.run.duration * rig.skeleton.fps);
    const channel = code === 'foot-slide' ? 'hip' : bone;
    faults.push({ label, bone, issue, phase, channel, track: tracks[channel] });
  }
  return faults;
}
