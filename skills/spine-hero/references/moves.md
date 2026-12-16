# Gestures, actions and interchangeable props

Use the approved setup as a stable reference. Watch the requested action in context beside the accepted idle and locomotion at one scale, floor and playback speed. Identify what the audience must read at actual display size.

## Choose a technique

| Situation | Approach |
|---|---|
| A pose held long enough for the eye to settle | Key the rig. Keep a little breathing, load transfer or follow-through in the hold. |
| A gesture that the cut parts can reach | Place the extreme poses first and refine the transitions with sparse keys. |
| A brief pose exposing a surface missing in the source | Add a registered drawing for that surface. Keep unaffected parts and their timing. |
| A large change of view beyond the current rig | Consider an alternate pose drawing, or revise the rig for that view. Preserve the floor, scale, hand contacts and prop anchors. |

The bundled [region exporter](rig.md) supports translation and rotation keys. Use the project's Spine editor or build pipeline for advanced attachments, constraints, draw-order changes and meshes.

## Build the movement

1. Mark the preparation, fastest travel, contact or change of direction, settle and recovery. If a clip drives an event, match the event time to visible contact. A quick change at contact often reads better than a perfectly smooth reversal.
2. Keep the floor fixed. Establish which foot supports the body before moving the hips. A deep crouch may hide a far ankle or fold a heel under the hem. Examine the lowest frame and its neighbors.
3. Choose pivots from the drawing. A rounded shoulder cap may turn around its center while the anatomy underneath follows a different joint. Inspect the outline at the widest reach and tightest compression. Revisit the cut or pivot if a limb cannot reach.
4. Keep a continuous arc through the transition. Follow a wrist, elbow and prop tip. Locate the first frame where a grip floats, a contour doubles or a shape changes size. A release must have a readable opening of the fingers.
5. Add delayed movement appropriate to the material. Rigid items follow the holding hand. Fabric and hair lag behind the torso and settle later. Leave enough backing paint for the whole range.
6. Match entry and exit offsets to the intended neighboring poses. Test the actual blend from idle, the hold and recovery. Measure both the largest excursion and its return through the camera bounds.

## Alternate drawings

Anchor a grounded pose to the planted sole and align it at the character scale. For an airborne pose, decide whether the controller or the clip supplies height and displacement. Only one should apply the same travel.

Maintain separate layers for the figure, removable prop and any fingers in front. Keep the hidden surface complete where a prop may be removed. Use attachment keys at deliberate frame boundaries. Cross-fading two complete limbs produces a double outline. Check both frames around every attachment switch and the first frames after returning to rest.

## Swaps

Attach interchangeable items to a dedicated child bone. Define an origin for the contact point, measure scale from the part itself and preserve the original aspect ratio. A satchel, lantern and folded map can share a hand anchor while retaining different orientations, offsets and occlusion.

Test the default item, the largest and smallest variants, and empty hands at each extreme. Check swapping during a clip, facing changes and transitions between clips. Inspect the final lit bounds with every supported variant. Save a failing frame and the exact combination so it can be reproduced.

For an action that legitimately starts and ends on different drawings, the [gate contract](gate.md) supports `held: true`. Verify both transitions by eye. Use a normal seam check for a move intended to return to its starting pose.
