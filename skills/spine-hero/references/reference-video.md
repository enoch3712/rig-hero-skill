# Motion timing with or without video

Start from an approved image. An idle usually needs no footage. For a walk, run, gesture or other movement, record the beats that matter and animate on the actual rig. Choose a route in [providers](providers.md).

```sh
hero motion courier-walk --from courier --brief "Two measured walking strides in profile. Hold the camera still and keep the full figure in frame." --seconds 4
```

## Without video

With `--video off`, the command writes `.spine-hero/jobs/courier-walk/beats.json` and sends nothing. Edit that file with the planned cadence, named contacts, body shifts, holds and recovery. Mark assumptions. A timing sketch for a 24 fps loop might use these landmarks.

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

A reference shows timing. The [capture checks](gate.md) and [visual review](defects.md) establish whether the pose transitions work on your rig.

## Match an existing clip to a video interval

The [motion lab](demo.md) includes `reference-run.mp4`, a side view rendered from motion-capture samples. The film shows three cycles in 2.2 seconds. It gives you a known interval to practice with.

```sh
hero ref add stride reference-run.mp4 --role motion
hero retime dummy --clip run --ref stride --from 0 --to 0.733333 --name measured
hero preview measured --clip run --mp4
hero review measured
```

For your own video, mark consecutive contacts of the same foot, or two corresponding beats such as anticipation and recovery. Use the resulting seconds for `--from` and `--to`. They default to the whole video. The command scales the selected clip's key times and contact windows uniformly. It inversely scales ground speed to preserve travel per stride. It leaves every joint pose and the other animations unchanged.

A video alone cannot create a new performance with this command. For a new action the agent must first inspect the reference, author the poses and establish the contacts. If timing differs within a stride, adjust the intermediate key times individually in the guide.
