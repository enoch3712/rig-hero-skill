# Rig Hero

**Agentic 2D skeletal animation for Codex and Claude Code.** Give your agent a brief, a drawing or an existing rig. Build a reference bank, create the character, transfer movement and review the result. The included exporter writes editable Spine 4.2 files.

[Watch the walkthrough](examples/relay.mp4) · [Download the offline player](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/Rig-Hero-Relay.html) · [Get the editable project](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/Rig-Hero-Relay.zip) · [Browse 11 GIFs and films](examples/README.md)

![A wooden mannequin and Relay, an original armored courier, run, jump and walk in sync](examples/steps/01-motion.gif)

[Image to skeleton](#image-to-skeleton) · [Veo to keyframes](#veo-to-keyframes) · [Armor and weapons](#armor-and-weapons) · [Venom Spider](#venom-spider) · [Upgrading from Spine Hero](docs/install.md#upgrading-from-spine-hero)

## Install

With **Node.js 22+**, run this from your project. Media processing also needs [FFmpeg and ffprobe](https://ffmpeg.org/download.html).

```sh
npx --yes github:enoch3712/rig-hero-skill#v2.0.1 init
```

Choose Codex, Claude Code or both. The installer asks about the agent model, art supplier, quality, aspect ratio, optional video and review count. Defaults are the current session, manual artwork, 2K, video off and **three adversarial rounds**. It can build a starter skill for a missing supplier. Start a new agent session after installing.

[Native plugins, updates and unattended setup](docs/install.md) · [CLI workflow](docs/workflow.md) · [Suppliers and 2K/4K dimensions](skills/rig-hero/references/providers.md)

> Use my helmet study as the style anchor for an original courier. Compare the designs before rigging. Keep the armor removable. Match the gesture in my video and show me the worst frame from each review round.

| Task | Codex | Claude Code |
|---|---|---|
| Configure models, media and review | `$rig-init` | `/rig-init` |
| Save references, crops, parts and video | `$rig-reference` | `/rig-reference` |
| Compare similarity, confidence or exact pixels | `$rig-compare` | `/rig-compare` |
| Create or import a 2K or 4K master | `$rig-create` | `/rig-create` |
| Rig, transfer motion and change equipment | `$rig-hero` | `/rig-hero` |
| Challenge the result and record defects | `$rig-review` | `/rig-review` |

These names work with folder installs. Native plugins add a namespace, such as `$rig-hero:rig-review` in Codex or `/rig-hero:rig-review` in Claude Code. Both understand plain language.

## Try it without an account

```sh
npx --yes github:enoch3712/rig-hero-skill#v2.0.1 demo
```

Open `rig-hero-demo/index.html`. The [motion lab](skills/rig-hero/references/demo.md) runs offline. Scrub a clip, inspect joints, save a loadout or hunt for planted mistakes. The example creates an isolated project with three editable rigs, two reference films and 14 bank entries. It leaves your agent configuration alone.

## Image to skeleton

Relay started with an original helmet study. Google Flow used the helmet as a reference for a 2K character portrait. We marked the joints on the portrait, prepared a separate sheet to fill hidden edges and fitted nine drawings to a **17-bone skeleton**. Choose **Build** in the player to pause at each stage. For your own artwork, the [single-image workflow](skills/rig-hero/references/rig.md) checks that the pieces reconstruct the approved master at rest.

![The source portrait gains joint marks as the separated drawings assemble into a skeleton that walks](examples/steps/08-build.gif)

## Veo to keyframes

The left side is a real **Veo 3.1 Lite** clip generated in Flow from the portrait. The right side plays the new Spine animation. The agent marks shoulder, elbow, wrist and glove positions on selected frames. The CLI converts those directions to local rotations while preserving the target limb lengths. The open palm, light and follow-through are authored separately.

![Relay draws a hand to the chest, opens the palm, holds a turquoise star and returns to rest beside the Veo video](examples/steps/09-magic.gif)

Try **Magic → Starlight → Bones** in the player. Step through the source at 24 fps. [See the measured guide](skills/rig-hero/assets/demo/gesture.json) or [repeat the transfer with another video](skills/rig-hero/references/reference-video.md). Video is optional. You can also key a movement from a written beat sheet.

## Armor and weapons

Choose any of nine pieces in **Armor**. Open **Weapons** to switch between the star and crescent wands in the front hand. Choose **Empty** to remove the wand. **Save loadout** exports the current armor and wand together.

![The wooden runner gains boots, plates, gloves, a scarf and a helmet](examples/steps/04-armor.gif)

![A star wand switches to a crescent in the foreground hand while the courier keeps walking](examples/steps/10-weapons.gif)

Apply the [loadout](skills/rig-hero/references/equipment.md) to make a new bundle. Both designs share a wrist anchor and the same animation keys. The glove covers the handle. Review checks that the wand stays attached and clear of the head, scarf and feet.

## References and confidence

Bank reusable [reference elements](skills/rig-reference/SKILL.md) or start from text alone. Choose manual import, Flow, the Gemini API or a supplier skill. Nano Banana 2.1 and 3 have separate 2K and 4K quality targets.

![The source helmet and courier study with the matching crop and two separate scores](examples/steps/05-style.gif)

The original helmet and the crop from the courier scored **75.21% similarity** and **75/100 evidence confidence**. Similarity describes palette and detail. Confidence grades the evidence available for that measurement. Compare the fins, ear disc and visor by eye. [How to read the scores](skills/rig-hero/references/comparison.md)

## Timing and movement

A wooden mannequin makes shoulder, hip, knee and ankle errors easier to see. These side views use [CMU motion capture](examples/README.md#motion-data) for cadence and arm swing. The rig keeps its proportions and foot contacts. One run cycle takes 44 frames at 60 fps.

![Mannequin beside its joint overlay during idle, walking and a jump](examples/steps/02-rig.gif)

![Motion-capture points play alongside the keyed walk and run](examples/steps/03-timing.gif)

![Six base loops on one courier rig covering idle, walk, run, jump, cheer and bow](examples/steps/07-moves.gif)

## Three adversarial rounds

[Rig Review](skills/rig-review/SKILL.md) challenges placement, continuity and contact. A temporary copy below has a loose glove, one bad helmet key and a sliding foot. Each defect triggers a real check.

![The checker flags three deliberate faults and shows the corrected versions](examples/steps/06-review.gif)

Both feet can stay planted in the wrong pose. The gesture example also checks the direction and spacing of the knees and ankles against the source stance. The agent records observations and capture hashes, fixes defects in a new revision and repeats the rounds. [Review evidence](skills/rig-hero/references/review.md), [target-engine checks](skills/rig-hero/references/gate.md) and human approval are separate.

## Venom Spider

This example follows a spider through six animations on a 59-bone rig. Watch eight legs fold and settle in the death animation. The overlay tracks the joints during idle, walk, bite, hurt, thrown and death.

![The Venom Spider's joint overlay and game render show six clips ending with the legs folding in the death pose](examples/steps/11-spider.gif)

[Watch in Full HD](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/11-spider.mp4) · [Footage rights](examples/NOTICE.md). This is a recording of an existing game rig. The editable examples all use Relay.

## Local work and limits

- Private references, requests, reports and bundles live in the Git-ignored `.rig-hero/` folder. Existing projects keep their original workspace.
- The demo and local checks make no provider calls. Gemini generation requires `GEMINI_API_KEY` and `generate ID --allow-paid`. One submission per job. No automatic paid retries or provider changes.
- The exporter supports rigid regions and linear rotation, translation and opacity keys. Use your engine toolchain for weighted meshes, constraints and live skin switching. The agent can review captures of those rigs.
- The CLI has no npm runtime dependencies. Run `npm run check` and `npm test` from a checkout. See [verification](docs/verification.md).

[MIT](LICENSE) covers the project code, skill text and original Relay examples. [Motion data terms](examples/README.md#motion-data) and the [game footage notice](examples/NOTICE.md) apply separately. User artwork and third-party tools retain their own rights. Rig Hero is independent of Esoteric Software. Review the [Spine runtime terms](https://esotericsoftware.com/spine-runtime-license).
