# Verify a captured animation

The gate reads measurements from the target engine and writes `gate.json` beside them. Run it from the `spine-hero` skill directory, or use absolute script paths. It takes Node 18 or later and has no package dependencies.

```sh
node scripts/gate.mjs /path/to/metrics.json --kind walk --limits /path/to/limits.json
node --test scripts/gate.test.mjs
```

`--kind` and `--limits` are optional. A clip named `idle`, `walk` or `run` selects that kind. Other names default to `move`. Exit 0 means the configured checks passed, 1 means a failed measurement and 2 means invalid input. The output includes `pass`, `hero`, `kind` and a list of checks with ID, value, limit, result and note. Use the exit status from this invocation before reading the output.

The [local preview](rig.md#local-preview) helps with timing and registration. It cannot establish the target engine's performance, world motion, blending or lighting. The gate needs an engine capture. Follow it with [visual review](defects.md).

## Connect an engine

1. Reset the character, camera and random seed. Step time manually at a fixed rate. A web runtime can advance the animation state, apply it to the skeleton and update world transforms without using wall-clock time.
2. Start an idle after its entry mix. For a gesture, play an idle cycle and start on the agreed pose. Capture a steady walk or run over whole strides after the mix. Include a separate recording of the transition. Repeat the unlit capture and compare outputs for determinism.
3. Render the isolated unlit character on transparency or a flat key color. Exclude lights and cast shadows from the figure mask. Also render the final lit character. Use a single fixed crop and floor throughout. Record bone transforms, contact points and drawn bounds at each frame.
4. Compute the fields below and write one `metrics.json` per capture directory. See the [walk fixture](../assets/metrics.example.json). Deliberately move a planted foot or break a loop in a test copy. Verify the intended check fails.
5. Save a full-figure strip with frame numbers and times, consecutive contact and transition frames, 2× close-ups of head, hands and feet, and the start/end difference. Preserve playback at normal speed. Give reviewers the exact build and paths.

## Capture contract and provisional limits

Use `char` for the character ID and `clip` for the clip name. Both are required nonempty strings. Use `torch: "off"` for unlit footage or a nonempty light name for lit footage. Record `fps`, `viewport` and `scale.pxPerSkeletonUnit` to make measurements comparable. An absent measurement fails its configured check except where explicitly optional.

| Metric in `metrics.json` | Gate ID | Baseline | Measurement |
|---|---|---|---|
| `errors` | `errors` | 0 | Array of runtime errors. Count all entries. |
| `seam.meanAbsDiff` | `seamMeanAbsDiff` | ≤ 0.5 | Idle or returning move. Mean absolute RGB difference, 0–255, between last and first over the union of figure masks. |
| `soles.<bone>.maxDriftPx` | `soleDriftPx` | ≤ 1 px | Idle. Largest distance from the initial position for every sole. |
| `chestBobPx` | `chestBobPx` | 0.8–3 px | Idle. Chest bone vertical range. |
| `headAngleRangeDeg` | `headAngleRangeDeg` | ≤ 8° | Idle. Unwrapped world rotation range. |
| `frameToFrame.maxMeanAbsDiff` | `framePopMeanAbsDiff` | ≤ 6 | Idle. Maximum RGB difference between consecutive frames, measured as for the seam. |
| Above and `frameToFrame.meanMeanAbsDiff` | `framePopRatio` | ≤ 3.2 | Idle. Maximum divided by mean step. A static clip lacks this ratio. |
| `locomotion.slidePx.max` | `slidePxMax` | ≤ 2 px | Walk and run. Maximum world-space sole travel during one contact, expressed in screen pixels. |
| `locomotion.groundSpeed.ratio` | `groundSpeedRatio` | 0.95–1.05 | Measured travel per second divided by declared ground speed at the same scale. |
| `locomotion.stanceSymmetry` | `stanceSymmetry` | 0.7–1.43 | First sole's mean stance time divided by the second's. Use complete contacts. |
| `locomotion.footfallsPerLoop.<bone>` | `footfallsPerLoopMin` | ≥ 1 | Contacts per complete stride for each foot. Instrument every expected sole. |
| `locomotion.chestBobPx` | `chestBobPx` | Walk 2–8, run 4–14 px | Vertical range across the steady strides. |
| `holes.maxAreaPx` | `holeMaxAreaPx` | ≤ 12 px² | Largest enclosed background component over all frames. Flood-fill from the crop border using four neighbors. |
| `holes.maxThinAreaPx` | `holeThinMaxAreaPx` | Optional | Largest count of enclosed pixels outside every 5 × 5 square fitting inside their hole. Distinguishes thin cracks from intentional openings. |
| `pictureBox.overflowUnits` | `boxOverflowUnits` | 0 | Maximum overshoot beyond the render box, in skeleton units. Include attachment corners and all prop variants. Record `side` and `frame` for a failure. |

An omitted `pictureBox` skips its check. A supplied object needs a numeric overflow. A missing `torch` fails an active seam check. Lit captures skip seam measurement because lighting can change independently. For a move composed of held drawings, `held: true` explicitly skips the seam. Check the transition visually. A walk or run needs a `locomotion` block.

For a starting contact detector at 30 fps, mark a sole within 3 px of its lowest point for at least three frames. Compare the marked interval with actual floor contact before checking horizontal slide. A detector that excludes every sliding frame can hide the defect. Use explicit contact events where available.

## Adapt limits

Copy [the defaults](../scripts/gate-limits.json) to your project. The pixel baselines assume an unlit 1600 × 900 capture at 30 fps and a standing subject roughly 350 px high. A 4K master does not imply a 4K capture.

- Scale length limits by the observed standing height divided by 350. Scale area limits by its square. Review angle, cadence and ratio expectations against the character's design.
- Establish the idle baseline first, then each gait. Review accepted clips and deliberately broken examples. Log why a limit changes and which visible feature requires it.
- `kinds.<kind>.<check>` accepts `min`, `max`, both bounds, or `equals`. `heroes.<id>.<kind>.<check>` overrides an individual limit, with `null` disabling that check. Keep an explanation beside an exception. Empty checks and invalid values are errors.

For example, add this entry under `heroes` only after measuring the real opening. Keep the existing `kinds` table.

```json
{
  "courier": {
    "_note": "The accepted gap under the satchel reaches 54 square pixels in the walk.",
    "walk": { "holeMaxAreaPx": { "max": 56 } }
  }
}
```
