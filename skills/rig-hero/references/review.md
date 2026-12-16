# Adversarial review

Every CLI import, generation, rig export, equipment change, motion transfer and retiming starts a local review. A new project uses three rounds. Older projects inherit the same default. Set the project count with `hero init --yes --review-rounds 3` or override one run with `--rounds N` (1–10). Changing the number of rounds does not turn off mechanical checks. Shorter plans combine challenges. Longer plans include occlusion, balance, identity, equipment, readability, transitions and regressions.

## Run and record the review

```sh
hero review courier --job
hero review courier-idle
hero preview courier-idle --clip idle --mp4
```

Read the `record` for issues and the `template` for the worksheet. Copy the worksheet to a new file, then follow [rig-review](../../rig-review/SKILL.md). The plan includes the setup pose (null clip) and every exported animation in every round. A job instead covers its image or video. The `inspectAt` time is in seconds. Watch the neighboring frames, both sides of each switch and the rest of the action as well.

- Keep the subject, fingerprint, round, challenge, clip and inspection time. Record who actually inspected the result in `reviewer`. The default is `self`. Use `independent` or `human` only when that happened.
- Set each verdict to `clear`, `issue` or `unverified`. Describe the affected part, time and observation in `observed`. A reason is required even for a missing view. Untouched rows stay `pending`.
- For `clear` and `issue`, set `file` to a project-relative still or video you actually inspected. A local sheet, clip or target capture works. A job defaults to its own media. Leave `sha256` blank on first submission. The saved record pins the file hash. Recheck that record after any change.
- Use distinct observations. An example for a specific clip might be “At 0.25 s the lower glove edge stays inside the cuff through frames 14–16.” Report the defect and correction even if an earlier round looked good.

```sh
hero review courier-idle --evidence my-review.json --require-clear
hero review courier-idle --require-clear
```

The second command rechecks the last submitted record for this revision and round count. Add `--job` to both commands for an imported master or motion clip. Records stay in `.rig-hero/reviews/`. Correct failed work in a new revision and inspect it again. A new revision has a different fingerprint or subject. Keep the failed frames for regression checks.

| Result | Meaning |
|---|---|
| `blocked` | The checks or a reviewer found a defect. The failed artifact remains available for diagnosis. |
| `needs-review` | Mechanical checks finished. At least one visual check is pending or unverified. |
| `reviewed` | All required observations were submitted and no known issue remains. Confirm [engine measurements](gate.md) and human approval separately. |

A plain request for a worksheet succeeds when only visual work remains. A mechanical failure, a reported issue, or an incomplete `--evidence` or `--require-clear` run returns exit 1. Invalid inputs and stale captures return exit 2. A record checks coverage and file integrity. It cannot prove who saw the pixels or whether their judgment was correct.

## Give the checker the right geometry

Add a `review` object to the [rig guide](rig.md). All rules are optional. Identify real parts and use measurements from the rig. The following example illustrates the units.

```json
{
  "review": {
    "bounds": [-600, -20, 600, 1650],
    "floor": { "slots": ["boot"], "y": 0, "tolerance": 1 },
    "pins": [
      { "slot": "glove", "point": [-18, 30], "target": "wrist", "to": [0, 0], "tolerance": 3 },
      { "bone": "buckle", "point": [0, 0], "target": "hips", "to": [21, 45], "tolerance": 2 }
    ],
    "seams": [
      { "a": "sleeve", "b": "glove", "bone": "wrist", "radius": 30 }
    ],
    "contacts": [
      { "clip": "walk", "bone": "foot", "point": [0, -24], "from": 0.1, "to": 0.45, "floor": 0, "tolerance": 2 }
    ]
  }
}
```

- **Coordinates.** Use Spine rig pixels, positive Y up. Bone points are relative to the pivot. Slot points are relative to the region center, before its rotation. Bounds are left, bottom, right and top. Without explicit bounds the check flags a region wholly outside the original canvas.
- **Pins.** Choose either a slot or a bone. Compare the transformed point against the target bone's local `to` point in every pose. Use pins for a cuff, grip or equipment mount.
- **Seams.** Use a seam only where two regions should overlap. The sampler looks for shared painted pixels with at least half opacity in a disc around the named joint, on a grid with up to 24 intervals per radius. Thin features can fall between samples. A single overlap does not prove a continuous seam. Inspect it in close-up.
- **Separation.** Use `"separate": [["scarf", "weapon"]]` for pairs of slots whose painted areas must stay apart. A shared half-opaque sample triggers `paint-overlap`. The checker samples up to 48 × 48 points in the intersection of their world bounds. Very thin overlaps can fall between samples.
- **Drawing changes.** Use `"swaps": [["near-hand", "open-palm"]]` to require combined opacity within 0.01 of one. This catches a doubled or missing drawing. Inspect any crossfade by eye as well. Hidden layers are omitted from paint checks and framing. Loop endpoints also compare slot opacity.
- **Spacing.** A planted foot can be on the wrong side of another leg. For a held stance, use `"spacing": [{"clip":"idle","a":"near-foot","b":"far-foot","x":[78,96],"y":[18,24]}]`. Each range measures the signed world-coordinate difference `b − a` in rig pixels. Use `null` for the setup pose. Include one or both axes. Apply the rule only to clips that should keep that relationship. A walk can cross the legs intentionally.
- **Floor.** The lowest visible pixel center of each listed drawing is checked at every sample, even outside contact windows. The default plane is `y`. For a perspective view use `"floor":{"slots":["near-foot","far-foot"],"y":0,"levels":{"far-foot":21},"tolerance":1}`. Each override is an absolute height. Contact windows must use the matching height. Pixels below half opacity are ignored.
- **Contact.** Enter seconds and the local sole point. The foot should stay at `floor` during the window. Horizontal drift includes travel at the clip's `groundSpeed` in pixels per second. A signed `speed` on the contact overrides it. Use zero for a stationary floor. Split contacts that span the loop boundary.
- **Free bones.** A list such as `"free": ["floating-light"]` exempts a deliberately offset bone from the generic parent and pivot heuristics. Record the design reason. Explicit pins, seams, motion and bounds still apply.

## What runs automatically

For a rigid export the checker samples setup, all keys, adjacent key midpoints, twice the authored frame rate, contact boundaries and loop endpoints. It looks for distant pivots, increased separation between previously adjacent regions, child translations, excessive speed, discontinuities and off-canvas regions. In a motion report `time` is the sample in seconds. `frame` is the nearest authored frame, starting at zero. Each issue records the worst measured value, unit and limit for its part and clip.

The basic tolerances are relative to setup drawing height. One unit of tolerance is 1.5% of that height with a one-pixel minimum. The default gap, child drift and distant pivot limits use one, two and three such units. Speed checks flag more than eight heights or 2,700 degrees per second. Explicit bounds cover the whole rigid rectangle, including transparent padding. This conservative screen can flag deliberate effects. Investigate with the approved brief before changing the work.

An image job rechecks the stored output hash and quality result. A video job still needs timing and continuity review. For meshes, constraints, attachment keys or engine-specific effects use real captures and the [visual defect list](defects.md). No review command calls a media provider.
