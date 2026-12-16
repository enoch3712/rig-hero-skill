---
name: rig-review
description: Run adversarial visual review of 2D character images, equipment, rigs or animation. Use before handoff or approval and when a limb jumps, armor floats, a foot slides or a capture looks wrong.
license: MIT
---

# Try to break the result

Run three distinct rounds by default, even when the first looks clean. Use the project's configured count or an explicit user override. Challenge the artifact on screen. Names, plausible keys and passing measurements cannot establish visual quality.

Run `node "<absolute path to ../rig-hero/scripts/hero.mjs>"` from the project. Resolve that sibling relative to this SKILL.md. Below, `hero` means that command.

1. For a Rig Hero export run `hero review RIG`, or `hero review ID --job` for an imported master or motion reference. Read the report and copy its worksheet. For an external rig, inspect its real captures directly and keep the same record by hand. Preserve the revision, source and clip hashes.
2. Open the source, setup and captures. For each clip get the full loop, a fixed-scale strip, and close views around contacts, reversals, switches and the reported times. Use `hero preview RIG --clip CLIP --mp4` for local evidence. Use the target engine for final playback and [capture checks](../rig-hero/references/gate.md).
3. Run each challenge below as a fresh attempt to find a counterexample. Record the most suspicious part and the actual evidence before reading prior conclusions. Recheck all earlier findings, including the last rejected version. Use a separate reviewer only if the harness and user allow it. Label self-review honestly.
4. Save observations and run `hero review RIG --evidence FILE --require-clear`, adding `--job` when applicable. [Review records and geometric checks](../rig-hero/references/review.md) explain the fields. Missing or unseen views stay unverified.

## Three rounds

| Round | Try to find | Evidence |
|---|---|---|
| 1 · Placement | An extra limb, missing finger, swapped side, wrong pivot, broken joint, plate on the wrong bone or a detached prop. Trace head to toe and back. | Compare the approved source, setup and worst reach. Identify the exact slot and edge. |
| 2 · Continuity | A one-frame pop, torn seam, inverted bend, painted hole, depth-order error or loop snap. | Step forward and backward across the fastest change and first/last three frames. For stills, inspect overlaps, edges and hidden material at 2×. |
| 3 · Context | Floating feet, sliding contact, bad weight, cropped silhouette, incorrect scale or a mismatch with the brief. | Play at full and half speed. Compare the order and spacing of both knees and boots to the source stance. Step across each switch and check that the hand and pose stay in place. For stills, compare proportions and framing at full and thumbnail size. |

If fewer rounds are explicitly requested, combine the challenges. Additional rounds use the worksheet's new angles. Inspect [common defects](../rig-hero/references/defects.md). Never report a review from a script alone.

## When something fails

Show the failing frame or region, cause, severity and proposed correction. If authorized, repair the source, joint, key or draw order, export a new revision, reproduce the failing test and restart the rounds on the new bytes. Keep the failed evidence. Never widen a limit to hide a defect, overwrite approved work or spend generation credits on an automatic retry. Stop and report the blocker when the only correction needs input or permission. Give the user the worst remaining risk and the evidence paths. Human approval is separate.
