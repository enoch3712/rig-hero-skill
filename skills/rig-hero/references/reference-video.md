# Transfer movement or match timing

Start from an approved image. An idle usually needs no footage. For a walk, run, gesture or other movement, record the beats that matter and animate on the actual rig. Choose a route in [providers](providers.md).

```sh
hero motion courier-walk --from courier --brief "Two measured walking strides in profile. Hold the camera still and keep the full figure in frame." --seconds 4
```

## Without video

With `--video off`, the command writes `.rig-hero/jobs/courier-walk/beats.json` and sends nothing. Edit that file with the planned cadence, named contacts, body shifts, holds and recovery. Mark assumptions. A timing sketch for a 24 fps loop might use these landmarks.

```json
{
  "source": { "kind": "manual", "master": "courier" },
  "fps": 24,
  "seconds": 1,
  "action": "One steady stride",
  "beats": [
    { "frame": 0, "event": "near contact" },
    { "frame": 3, "event": "weight settles" },
    { "frame": 6, "event": "far foot passes" },
    { "frame": 12, "event": "far contact" },
    { "frame": 18, "event": "near foot passes" },
    { "frame": 24, "event": "near contact repeats" }
  ],
  "assumptions": ["Even cadence", "No flight interval"]
}
```

Adjust the numbers to the requested character. The beats file is an authoring aid. A rig consumes the keys from the guide or your engine pipeline.

## With video

For `file`, import a clip you have permission to use. For `flow` or a custom skill, follow its handoff. A paid `gemini` job requires separate permission for the prompt, starting frame and cost. The CLI has no fallback provider.

1. Prefer one action, a still camera, steady light and the original view. Keep the silhouette visible and the floor fixed. Ask for the same scale throughout. On a loop, leave enough footage to isolate a full cycle after the lead-in.
2. Watch at normal speed. Then inspect consecutive frames over the selected cycle. Record frame numbers, source fps, contact, passing, flight, hold and return. Mark occluded or ambiguous beats. Check whether a camera move or change of view makes some frames unusable.
3. For a walk, measure duration between consecutive contacts of the same foot. Note swing height relative to figure height and how much the upper body lags. For a gesture, note anticipation, fastest motion, contact, hold and recovery.
4. Save the original observations separately from adjustments for the rig. Transform times using `source frame / source fps`. Keep the approved skeleton's proportions. Never trace drifting landmarks frame by frame or use generated frames as the shipped animation.
5. For comparison, bank the timing clip with `hero ref add stride original.mp4 --role motion`. Match the rig capture to the same cycle and run `hero compare capture.mp4 --refs stride`. Check the weakest phase and neighboring frames at normal speed. Review both feet, height, leading limb, balance and silhouette during each contact.

A reference can guide the action and its timing. The [capture checks](gate.md) and [visual review](defects.md) establish whether the pose transitions work on your rig.

## Transfer a new movement from video

Use `trace` to extract the source views, mark them, then use `transfer` to create a clip. The agent supplies the observed joints. The solver transfers the direction of each marked segment to a corresponding bone. It preserves bone lengths, pivot positions, artwork and earlier clips.

### Repeat the Veo example

From a fresh [demo](demo.md) directory, run the following. The bank already contains `casting`, an eight-second, 24 fps Veo 3.1 Lite video generated in Flow from the Relay portrait. The example uses its original 720 × 1280 pixels, including the top and bottom bars. `magic-guide.json` includes the completed measurements.

```sh
hero ref show casting
hero trace relay --ref casting --fps 24 --at 0,30,56,78,126,144,191 --chain near-arm,near-forearm,near-hand --name study
hero transfer relay --ref casting --guide magic-guide.json --name measured-magic
hero preview measured-magic --clip magic --mp4
hero review measured-magic
```

The trace creates a separate guide with empty points and a PNG for each selected time. Compare those source views with the new preview. The full guide has extra keys through the fast turns and the hand change. The new bundle includes the other six Relay movements unchanged. In the player choose **Magic**, **Starlight** and **Bones** to see both traces at frame 78.

### Mark a new clip

1. Select an original, reusable video. For example, `hero ref add wave-video wave.mp4 --role motion --rights owned`. Use the actual rights. Review-only clips support comparison. Keep the camera and facing fixed. Mark a visible chain from the parent toward the tip.
2. Run `hero trace RIG --ref wave-video --fps 24 --at 0,8,16,24,32 --chain upper-arm,forearm,hand --name wave` using your rig's actual names, sample rate and frames. Use a fresh clip name. Source marks are integers on a constant sampling grid. The CLI seeks to `frame / fps` seconds. Check presentation times separately for variable-rate media. Use 2–128 distinct increasing frames per trace. Total sample area is limited to 96 megapixels.
3. Inspect the returned full-size PNGs. Edit the returned `guide.json`. Each row is a frame number followed by an `[x,y]` pair for each joint and one for the end of the last segment. Use pixels from the unrotated original with the origin at top left and Y down. Replace every null. For an arm, mark shoulder, elbow, wrist and the tip of the glove. For a bend, add the neighboring frames where direction changes. Leave uncertain poses out and inspect the resulting interpolation.
4. Check the `bindings`. Each uses zero-based `from` and `to` point indices and the bone's local `axis` in counterclockwise degrees from positive X. Straight down is -90. The trace uses the child offset as a starting direction where possible. Always check the final segment's default of -90 against the artwork.
5. For a loop, set `loop` to true and append a closing key that reproduces the start pose. A closing key may be exactly at the source duration. In an eight-second clip sampled at 24 fps the last source picture is 191 and the loop closes at 192. The exported time starts at the first marked frame. The guide's `sourceSha256` prevents accidentally using different footage.
6. Run `hero transfer RIG --ref wave-video --guide PATH_TO_GUIDE --name wave-study`. Use `hero preview wave-study --clip wave --mp4`. Check wrist motion, palm changes, shoulder overlap and foot contact. Compare the fastest transition at normal speed and frame by frame. Revise the marks and use a fresh name when needed.

### Author the supporting movement

The [complete guide](../assets/demo/gesture.json) also illustrates these optional fields.

| Field | Role |
|---|---|
| `rotate` | Map an unmeasured bone to `[frame, degrees]` keys relative to its setup angle. Relay adds torso lean, head turn, far-arm movement and scarf follow-through. |
| `items` | Add up to 32 clip-specific transparent overlays using [loadout](equipment.md) coordinates and reusable bank references. They are hidden in setup and all previous clips. Each needs an opacity track. |
| `alpha` | Map a slot to ascending `[frame, opacity]` keys from 0 to 1. Supply both ends and use only frames in the landmark table. Relay switches the glove over frames 50–51, then back over 133–134. The light is gone by 126. |
| `review` | Add foot contacts in seconds, pins, seams, separation pairs and complementary opacity pairs. Check the [review rules](review.md). |

The solver removes parent and setup rotations, unwraps the angle crossing at ±180 degrees and writes linear Spine keys. A traced arm alone cannot establish balance, depth or a hand pose behind the body. Author those decisions separately. Retain the source marks for review.

## Match an existing clip to a video interval

The [motion lab](demo.md) includes `reference-run.mp4`, a side view rendered from motion-capture samples. The film shows three cycles in 2.2 seconds. It gives you a known interval to practice with.

```sh
hero ref add stride reference-run.mp4 --role motion
hero retime dummy --clip run --ref stride --from 0 --to 0.733333 --name measured
hero preview measured --clip run --mp4
hero review measured
```

For your own video, mark consecutive contacts of the same foot, or two corresponding beats such as anticipation and recovery. Use the resulting seconds for `--from` and `--to`. They default to the whole video. The command scales the selected clip's key times and contact windows uniformly. It inversely scales ground speed to preserve travel per stride. It leaves every joint pose and the other animations unchanged.

Use `transfer` above to add a performance from marked poses. If timing differs within a stride, adjust the intermediate key times individually in the guide.
