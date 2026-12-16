# A courier from a brief

This example assumes a project folder install. In a POSIX shell set `HERO` to the installed script. For Claude Code alone replace `.agents` with `.claude`. In a plugin install, the agent can resolve the same script from the skill folder.

```sh
HERO=.agents/skills/rig-hero/scripts/hero.mjs
node "$HERO" doctor
node "$HERO" init --yes --image manual --quality 2K --aspect 1:1 --video off
```

## Start with no art

```sh
node "$HERO" create courier --brief "Original hill courier in profile at rest, satchel clear of the legs, whole figure in frame" --transparent
node "$HERO" status courier
```

A request now exists in `.rig-hero/jobs/courier/request.json`. With the manual route, give the brief to your chosen supplier. If you have an approved piece already, use its original file. A square 2K master should be at least 2048 × 2048. For an opaque master omit `--transparent` at creation and provide a grayscale mask when rigging.

```sh
node "$HERO" import courier artwork/courier.png
```

## Or bank elements first

For existing art that you own, save a style anchor and a cropped detail. Use actual measured coordinates in place of the sample numbers. The crop order is left, top, width, height. Coordinates refer to the unrotated source raster. The CLI identifies formats from the file contents.

```sh
node "$HERO" ref add ink studies/style.png --role style --tags brush,ink --rights owned
node "$HERO" ref add satchel studies/outfit.png --role prop --crop 100,220,300,256 --rights owned
node "$HERO" ref list --tag ink
node "$HERO" ref verify
node "$HERO" create courier-b --refs ink,satchel --brief "Use the first image as the style reference and the second for the satchel. Original hill courier at rest in profile."
```

Banked images accept PNG, JPEG and WebP. Motion references accept MP4, MOV and WebM. Limits are 128 MiB per file, 24 megapixels per decoded frame, a 16384 px maximum side and ten minutes per timing clip. Individual supplier limits also apply.

To use the direct Google API route, select it **before creating the corresponding request**. This prepares a separate 4K job without making a network request.

```sh
node "$HERO" init --yes --image gemini --image-model 3 --quality 4K --aspect 2:3
node "$HERO" create courier-c --refs ink,satchel --brief "Use the first image as the style anchor. Show an original courier carrying the second image's satchel, full body in profile." --transparent
```

Review the files, model, cost and prompt. Only after explicit authorization, `node "$HERO" generate courier-c --allow-paid` submits a single request. For Nano Banana 2.1 choose `--image-model 2.1` and omit native transparency. [Read about all suppliers](../skills/rig-hero/references/providers.md).

## Compare, decide and approve

For the first job, use references if available. Compare the full image for style and a measured crop for the satchel. Do not compare a full portrait to an isolated item.

```sh
node "$HERO" compare artwork/courier.png --refs ink
node "$HERO" compare artwork/courier.png --refs satchel --crop 820,945,300,256
node "$HERO" status courier
```

Each result has a report path. Inspect the candidate at display size and in detail. [Read the confidence method](../skills/rig-hero/references/comparison.md). Run `node "$HERO" review courier --job` and complete the [three visual rounds](../skills/rig-hero/references/review.md). Once the user approves the exact master, use its SHA-256 from `status`.

```sh
node "$HERO" approve courier --sha256 REVIEWED_HASH --note "Approved for setup"
node "$HERO" motion courier-walk --from courier --brief "Two even strides, satchel trails the hips"
```

With video off, fill in `.rig-hero/jobs/courier-walk/beats.json`. For other settings see [motion timing](../skills/rig-hero/references/reference-video.md).

## Cut, animate and inspect

Measure the guide using the [rigging instructions](../skills/rig-hero/references/rig.md). The agent writes `guide.json` from your source. The bundled example illustrates the schema and has no artistic assumptions about the courier.

```sh
node "$HERO" rig courier --guide guide.json --name courier-setup
node "$HERO" preview courier-setup
```

Inspect the setup and verify it in the runtime. After approval, add a keyed idle to a new guide. Use a fresh name to preserve the setup.

```sh
node "$HERO" rig courier --guide guide-idle.json --name courier-idle
node "$HERO" preview courier-idle --clip idle --mp4
node "$HERO" review courier-idle
```

The local sheet and optional video go in `.rig-hero/previews/`. The engine bundle is in `.rig-hero/rigs/courier-idle/`. Keep `rig.json`, `rig.atlas` and `images/` together. Verify the [engine capture](../skills/rig-hero/references/gate.md) before shipping.

## Revise without changing the source

Try the [offline demo](../skills/rig-hero/references/demo.md) with `node "$HERO" demo`. It includes a separate project, banked parts, a motion-capture timing film and an eight-second Veo 3.1 Lite gesture. For your own rig, [add armor](../skills/rig-hero/references/equipment.md) using `equip` or [match a recorded interval](../skills/rig-hero/references/reference-video.md) using `retime`. Each command creates a new revision and a review plan.

Check the full figure, then inspect every suspect joint and contact. Copy the worksheet, record one specific observation and capture per check, and submit the file.

```sh
node "$HERO" review courier-idle --evidence my-review.json --require-clear
node "$HERO" review courier-idle --require-clear
```

The last command checks the saved observations and rehashes the captures. Use it as a handoff check. Record the human decision separately.

## Rebuild Relay’s gesture and equipment

From the checkout, set `HERO` to an absolute path, then use an empty folder for the generated project. The following commands need no supplier or API key. The trace is an optional exercise with unfilled landmarks. The transfer uses the completed measurements.

```sh
HERO="$PWD/skills/rig-hero/scripts/hero.mjs"
node "$HERO" demo
cd rig-hero-demo
node "$HERO" trace relay --ref casting --fps 24 --at 0,30,56,78,126,144,191 --chain near-arm,near-forearm,near-hand --name study
node "$HERO" transfer relay --ref casting --guide magic-guide.json --name measured-magic
node "$HERO" preview measured-magic --clip magic --mp4
node "$HERO" equip dummy --loadout moon-loadout.json --name crescent
node "$HERO" preview crescent --clip walk --mp4
```

Try another video using the [landmark workflow](../skills/rig-hero/references/reference-video.md). The [equipment guide](../skills/rig-hero/references/equipment.md) covers custom items and separation tests. Every transferred clip or changed loadout gets its own three-round review.

## Use from another agent or script

The CLI prints JSON results to stdout and errors to stderr. Exit 0 means success, 1 means a completed check failed, and 2 means invalid input or an operational error. Use `status` to resume. Never interpret a pending job or a preview as a finished engine integration. References and job IDs are immutable. Use new IDs for revisions. Archive or restore references with `ref archive ID` and `ref restore ID`.
