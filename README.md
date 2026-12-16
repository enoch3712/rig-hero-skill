# Spine Hero

**Six skills for Codex and Claude Code to turn original character art into a Spine 4.2 rig.** Start with a brief, a reference folder, an approved master or an existing skeleton. Equip a different outfit and keep the motion.

[Watch the 44-second walkthrough](examples/relay.mp4) · [Download the interactive player](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/Spine-Hero-Relay.html) · [Get both rigs](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/Spine-Hero-Relay.zip)

![A wooden mannequin and Relay, an original armored track courier, run, jump and walk in sync](examples/steps/01-motion.gif)

## Try it without an account

With **Node.js 22+**, run this in an empty working directory.

```sh
npx --yes github:enoch3712/spine-hero-skill#v1.1.0 demo
```

Open `spine-hero-demo/index.html`. Pause, step through a clip, switch on the skeleton, add armor one piece at a time or hunt for three planted mistakes. The player runs offline. The [example project](skills/spine-hero/references/demo.md) includes two editable bundles, a reference film and nine armor drawings.

## Install the skills

In your own project directory, run the installer. Media operations also need [FFmpeg and ffprobe](https://ffmpeg.org/download.html).

```sh
npx --yes github:enoch3712/spine-hero-skill#v1.1.0 init
```

Choose Codex, Claude Code or both. The installer asks about the agent model, art supplier, resolution, aspect ratio, optional video and review count. Defaults are the current session, manual artwork, 2K, video off and **three adversarial rounds**. A missing supplier can be scaffolded as a project skill. Open a new session after installing.

[Native plugin installs, updates and unattended setup](docs/install.md) · [Full CLI workflow](docs/workflow.md)

> Make a 2D courier in profile. Use my helmet study as the style anchor. Show me the differences before rigging. Keep the armor removable. Match my running clip and show the worst frame from each review round.

| Task | Codex | Claude Code |
|---|---|---|
| Configure models, media and review | `$spine-init` | `/spine-init` |
| Bank references, crops, parts and video | `$spine-reference` | `/spine-reference` |
| Compare similarity, confidence or exact pixels | `$spine-compare` | `/spine-compare` |
| Create or import a 2K or 4K master | `$spine-create` | `/spine-create` |
| Rig, animate, retime and change equipment | `$spine-hero` | `/spine-hero` |
| Challenge the result and record defects | `$spine-review` | `/spine-review` |

These are folder installs. Native plugins add a namespace, for example `$spine-hero:spine-review` in Codex or `/spine-hero:spine-review` in Claude Code. Plain language works in both.

## How Relay was built

### 1 · Make the movement readable

Start with a wooden mannequin. Check the shoulders, hips, knees and ankles before spending time on the costume. Both characters use the same 17 bones. For your own painting, [measure the joints and cut the parts](skills/spine-hero/references/rig.md). The exporter checks that they reconstruct the approved master at rest.

![Mannequin beside its joint overlay during idle, walking and a jump](examples/steps/02-rig.gif)

### 2 · Set timing from a reference

Use manual beats or a video. These side views come from the [CMU Graphics Lab](examples/README.md). One run cycle takes 44 frames at 60 fps. The mannequin uses the observed timing and arm swing, with its own leg lengths and foot contacts. [Retiming](skills/spine-hero/references/reference-video.md) fits an authored clip to two marked beats.

![Motion-capture points play alongside the keyed walk and run](examples/steps/03-timing.gif)

### 3 · Put on the armor

Nine drawings cover both sides of the body. The scarf gets its own bone. In the player’s **Armor** view, choose pieces and select **Save loadout**. Apply that [loadout](skills/spine-hero/references/equipment.md) in the demo project to export a new rig. The command checks that every animation key stayed intact.

![Boots, plates, gloves, scarf and helmet appear while the mannequin keeps running](examples/steps/04-armor.gif)

### 4 · Generate and compare a look

For the artwork, we started with an original helmet in Google Flow. Nano Banana 3 used it as the reference for a 2K courier study. Comparing the helmet crop gave **75.21% similarity** and **75/100 confidence**. The first describes palette and detail. The second grades the available evidence. Inspect the fins, ear disc and visor yourself.

![The source helmet and courier study with the matching crop and two separate scores](examples/steps/05-style.gif)

Keep a [reference bank](skills/spine-reference/SKILL.md) or start from text alone. Choose manual import, Flow, the [Gemini API](skills/spine-hero/references/providers.md) or a supplier skill. Nano Banana 2.1 and 3 support 2K and 4K. [How comparison works](skills/spine-hero/references/comparison.md)

### 5 · Try to break it

[Spine Review](skills/spine-review/SKILL.md) challenges placement, continuity and contact in separate rounds. Below, a test copy has a loose glove, a single bad helmet key and a sliding foot. Each defect triggers a real check. The original courier stays untouched.

![Three planted failures and their corrected frames, with the glove, helmet and planted foot highlighted](examples/steps/06-review.gif)

A clean scan still needs eyes. The agent records specific observations and capture hashes, fixes defects in a new revision and repeats the rounds. [Review evidence](skills/spine-hero/references/review.md), [target-engine checks](skills/spine-hero/references/gate.md) and human approval are separate.

### 6 · Reuse the rig

![Six loops on the same courier rig covering idle, walk, run, jump, cheer and bow](examples/steps/07-moves.gif)

[Full-resolution video](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/Spine-Hero-Relay.mp4) · [Source studies, prompts and individual videos](examples/README.md)

## Local work and limits

- Private references, requests, reports and bundles live in the Git-ignored `.spine-hero/` folder. No game-specific assets or credentials are required.
- The demo and local checks make no provider calls. Gemini generation requires `GEMINI_API_KEY` and `generate ID --allow-paid`. One submission per job. No automatic paid retries or provider changes.
- The exporter supports rigid regions and linear bone keys. Use your own toolchain for weighted meshes, constraints, runtime switching and final engine captures.
- No npm runtime dependencies. Run `npm run check` and `npm test` from a checkout. See [verification](docs/verification.md).

[MIT](LICENSE) covers the project code, skill text and original Relay examples. [Motion data credits and terms](examples/README.md) apply separately. User artwork and third-party tools retain their own rights. Spine Hero is an independent project. Spine is a product of Esoteric Software. Review the [Spine runtime terms](https://esotericsoftware.com/spine-runtime-license).
