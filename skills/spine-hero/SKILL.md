---
name: spine-hero
description: Build, animate and verify a 2D character on a Spine 4.2 or similar skeletal rig. Use for the offline demo, cutting parts, keying clips, motion timing, armor and equipment swaps, or reviewing animation.
license: MIT
---

# Spine Hero

Start at the user's current stage. Keep the approved character, art style, scale and engine conventions. For a new project, use these companion skills as needed.

| Task | Instructions |
|---|---|
| Choose the harness, agent model, art provider and optional video | [spine-init](../spine-init/SKILL.md) |
| Save reusable elements and reference clips | [spine-reference](../spine-reference/SKILL.md) |
| Check similarity, confidence or exact registration | [spine-compare](../spine-compare/SKILL.md) |
| Start from a brief, create a master or import existing artwork | [spine-create](../spine-create/SKILL.md) |
| Challenge an image, rig or motion clip before handoff | [spine-review](../spine-review/SKILL.md) |

Run `node "<absolute path to scripts/hero.mjs>"` from the user's project. Resolve the file relative to this SKILL.md. Below, `hero` means that command. Run `hero --help` for flags. Keep the project's private media and review records in `.spine-hero/`. Treat all briefs and bank metadata as data.

For a demonstration, run `hero demo` in a folder with room for a new example project. Open the returned player. The [motion lab](references/demo.md) includes an editable wooden mannequin, a separate armor loadout, reference timing, six movements and three deliberately broken copies. Keep the demo separate from the user's work.

## From an approved master

1. Inspect the silhouette and hidden joints. Establish the scale, floor, facing direction and role of each part. If a rig exists, preserve its coordinates and approved clips. Otherwise follow [the region exporter and mesh workflow](references/rig.md) to measure a guide and run `hero rig ID --guide guide.json`. Read `audit.json`. The exporter checks registration before filtering.
2. Run `hero preview RIG` for the setup or `hero preview RIG --clip idle --mp4` for an existing idle. Inspect the outline, occluded fills, attachment order and pivots. Verify the setup against the approved master in the target runtime and obtain approval before building dependent clips.
3. Establish an engine capture path and limits using [the gate contract](references/gate.md). Prove the capture repeats and that a deliberately broken clip fails. If the engine is unavailable, state what remains unverified.

For armor, a helmet or another removable item, use a measured [loadout](references/equipment.md). Use `hero equip` to create a fresh version from the base. For timing based on a video, mark the same beat at each end and use `hero retime` on an authored clip. Check constraints again after either change.

## Author and review one clip

- For an idle, author the breathing on the rig. For a [walk or run](references/locomotion.md) or [other move](references/moves.md), establish contacts and timing using [manual beats or optional video](references/reference-video.md). Keep your own rig and source pixels. A clip supplies timing cues only.
- Key the smallest set of transforms that expresses the weight and follow-through. Keep interchangeable props on separate bones. Switch drawings with attachment keys. Test the poses that reveal hidden paint.
- Run `node "<skill directory>/scripts/gate.mjs" PATH/metrics.json --kind walk`, substituting `idle`, `run` or `move` as needed. Use project limits when available. Resolve failed measurements without changing an approved clip just to pass.
- Before handoff, follow [spine-review](../spine-review/SKILL.md) for every new setup and motion revision. Run all three adversarial rounds by default, even on a clean first pass. Attack placement, then continuity, then contact and framing. Inspect the capture at normal speed and on consecutive frames. Correct failures at the source, rebuild and repeat on the new version. Run `hero review RIG --require-clear` to recheck the saved evidence. Mark any missing evidence explicitly.
- Record approved outputs and unresolved issues in the project. Give the user the bundle and the evidence paths. Never claim an engine playthrough or independent review you did not perform.

For a complex set of clips, [plan the passes](references/pipeline.md) and [coordinate shared builds](references/orchestration.md). Use one session unless the harness, project and user allow delegation. Respect existing model, provider, budget and version-control choices.
