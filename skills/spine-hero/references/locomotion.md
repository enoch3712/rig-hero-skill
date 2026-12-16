# Walk and run

Start from the character's own view, proportions and [timing beats](reference-video.md). A stride runs from a chosen contact to the next contact of the same foot. Compare the reference and rig at equal fractions of a stride. Match the first contact and floor before judging weight.

## Contacts and speed

1. Mark contact, weight transfer, passing and lift for each foot. For a run also label flight. Count actual frames. A sheet showing every fourth frame can miss the whole flight interval.
2. Pose the hips, knees, heels and toes at the extreme positions first. Verify both legs can reach. For separated hip pivots keep each foot under its hip where the design requires it. If the reference shows a crossing behind a long coat, check the hip pivots and occlusion before changing that timing.
3. Plant a named sole point. During stance its world position should stay fixed as the controller advances. For a constant-speed in-place cycle, ground speed is the sole's backward travel in skeleton units divided by contact seconds. Record that speed in the clip and controller.
4. Use foot roll around the true contact point. A swinging foot that eases down while sliding forward reads as skating. Inspect the heel and toe as well as the sole bone, especially on the last planted frame. When rolling contact moves along the sole, validate the visible contact before revising a slide limit.
5. Increase cadence before stretching the limbs past their reach. An unusually long step can be a misplaced hip pivot or incorrect floor conversion. For a weighted rig inspect constraints for knee inversion and ankle snapping.
6. If there is a launch and brake, isolate the repeating portion. Use the correct `loopWindow` and phase when comparing engine captures. Log the capture fps, animation fps and playback rate. Frame 12 at 30 fps is a different instant from frame 12 at 24 fps.

## Silhouette and hidden surfaces

- Watch the whole body unlit and lit at display size. Then inspect close-ups of the front and back legs under the same lighting. The lighting in the reference determines which surface is brighter.
- A far limb needs its own view and paint. A mirrored copy can duplicate the near highlight, change the silhouette or reveal two identical outlines. Check the visible material area at the same pose. Sole length alone misses a shoe that changes volume.
- Check every consecutive frame around crossing, toe-off and attachment switches. A sliver that appears for one frame may come from a hidden texture, stray source pixel or a folded mesh. Identify the owning slot before changing the stride.
- Swing fabric and loose parts only as far as the hidden paint covers. Patch backing surfaces under the original pixels. Test at maximum separation. Use a new registered drawing when the visible side changes.
- A new gait should keep the rest pose and all approved clips intact. When a silhouette needs an alternate attachment, bind it to its own painted bend and verify setup offsets.

## Walk versus run

A walk transfers support with overlapping contacts. A running gait usually has flight, more forward lean, stronger knee drive and a shorter ground interval. Judge the intended movement at normal speed and then examine one complete stride frame by frame. Use the approved character timing to determine flight length. An imposed minimum frame count may be inappropriate for the capture rate.

For an occluded far leg, prioritize coherent timing and believable contact. The foot can disappear behind clothing. It must reappear with consistent scale and a connected leg. A prolonged hold to hide a crossing can look like a pause followed by an abrupt kick.

## Verify

Capture several complete strides. Use [the gate](gate.md) for slide, speed, contact balance, footfalls and vertical movement. Test the entry into the loop and the return to idle separately. Compare knees, feet, low and high body phases and the leading limb against the reference. Record the worst frame and cause. Missing reference data is an uncertainty to disclose.
