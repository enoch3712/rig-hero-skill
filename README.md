# Spine Hero

**Five agent skills for turning an original character brief into a Spine 4.2 rig.** Run them in Codex or Claude Code. Start with a sentence, a folder of references, an approved painting, or an existing rig.

> Use Spine Hero to make a side-view hill courier. Keep the satchel from my outfit study. Compare the result to the study, show me the differences, and wait for approval before rigging. Use 2K and skip video.

Your agent can prepare art requests, save reference elements, compare outputs, cut a reviewed master into parts, key a skeleton and render a local preview. The release includes **no game artwork**. Bring your own sources or choose a supplier. No account or API key is required for the local workflow.

## Install

In your project directory, with **Node.js 22+**, run the installer. Media operations also need [FFmpeg](https://ffmpeg.org/download.html) and `ffprobe` on your path.

```sh
npx --yes github:enoch3712/spine-hero-skill#v1.0.0 init
```

Choose Codex, Claude Code or both. The wizard asks about your agent model, image supplier, 2K or 4K master, aspect ratio and optional video. It defaults to a project install, your current model, a manual image handoff, 2K and video off. Open a new agent session after installing.

For unattended setup, pass the choices explicitly.

```sh
npx --yes github:enoch3712/spine-hero-skill#v1.0.0 init --yes --harness both --image manual --quality 2K --video off
```

Prefer the built-in plugin manager? See [native installs, updates and troubleshooting](docs/install.md). Use one installation method per harness.

## Ask your agent

| Task | Codex | Claude Code | What you get |
|---|---|---|---|
| Set up the project | `$spine-init` | `/spine-init` | A provider plan, tool checks and local configuration |
| Save reusable elements | `$spine-reference` | `/spine-reference` | A searchable bank of originals, crops and clips with source notes and hashes |
| Compare a candidate | `$spine-compare` | `/spine-compare` | Per-reference similarity, evidence confidence and optional pixel-exact checks |
| Create a character | `$spine-create` | `/spine-create` | A text or reference-guided request, a quality-checked master and optional motion beats |
| Build and review the rig | `$spine-hero` | `/spine-hero` | Spine JSON, atlas, parts, keyed clips, registration audit and local preview |

The table shows folder installs. Native plugins add a namespace. Start with `$spine-hero:spine-init` in Codex or `/spine-hero:spine-init` in Claude Code. In either harness, plain language works too.

## A first project

1. **Collect what matters.** Ask the agent to bank a style study and a satchel crop separately. Each can be reused with another character. Files default to local review only. Mark only material you can reuse as owned or licensed.
2. **Prepare the master.** Start from text alone, or select reference IDs in order. Choose a manual export, Google Flow handoff, [Gemini API](skills/spine-hero/references/providers.md), or another provider skill. Nano Banana **2.1** and **3** support **2K and 4K**. The API can request native transparent PNGs from Nano Banana 3.
3. **Check the result.** The CLI verifies actual pixel dimensions and optional transparency. [Similarity and confidence](skills/spine-hero/references/comparison.md) answer different questions. An exact 50 × 50 palette crop can score 100 similarity and only 50 confidence. A person still decides whether the design is right.
4. **Rig the approved file.** The agent measures joints and outlines in a [guide](skills/spine-hero/references/rig.md). The exporter preserves visible source pixels, including when adding hidden fills. Inspect the setup pose before adding motion.
5. **Preview and verify.** Review an offline sheet or MP4. Use manual beats by default, an existing clip, or optional generated timing footage. The [animation gate](skills/spine-hero/references/gate.md) checks measurements from the target engine for sliding feet, gaps, loop seams and bounds.

[Follow a complete CLI example →](docs/workflow.md)

## Local by default

- References, jobs, reports and bundles live in `.spine-hero/`, ignored by Git. The installer preserves existing skills and refuses to replace locally edited copies.
- Preparing a request costs no generation credits. The Gemini API needs `GEMINI_API_KEY` and an explicit `generate ID --allow-paid`. Each job permits one submission. No provider fallback or automatic paid retry.
- Missing a supplier? Setup can create a project skill that manages the handoff and import. A direct integration needs the supplier's documented API or CLI.
- The exporter supports rigid regions and linear bone keys. Weighted meshes, constraints, advanced skins and final engine captures use your own Spine or engine pipeline. The [review guide](skills/spine-hero/references/defects.md) covers the visual checks numbers miss.

## Development and license

No npm runtime dependencies. Run `npm run check` and `npm test` from a checkout. Tests use synthetic data and mocked provider responses. See [release checks](docs/verification.md).

[MIT](LICENSE) covers the code and skill text distributed in this release. Earlier demonstration media, user artwork, third-party tools and runtimes retain their own rights. Spine Hero is an independent project. Spine is a product of Esoteric Software. Review the [Spine licensing terms](https://esotericsoftware.com/spine-runtime-license) for your runtime.
