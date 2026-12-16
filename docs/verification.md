# Verify the release

Use a checkout with Node.js 22 or later, FFmpeg and ffprobe. The video preview test needs an FFmpeg build with libx264. No API credentials, Google session, media downloads or game checkout are needed.

```sh
npm run check
npm test
npm pack --dry-run
```

The checks verify versions, metadata, local links, skill discovery and a list of permitted example assets. Tests cover installation in temporary homes, existing skill protection, bank integrity, comparison, registration, both Google model grids, output acceptance, rigging, equipment, opacity swaps, unwanted overlap, motion transfer, retiming, v1 migration and three-round review. Google tests inject local responses for success, failure and retry handling. They do not measure live output quality, current account access or billing.

## Optional official runtime check

If you use the separately licensed [Spine runtime](https://esotericsoftware.com/spine-runtime-license), set `SPINE_CORE_MODULE` to the absolute path of its 4.2 JavaScript ES module. This adds an integration test. The project does not redistribute the runtime.

```sh
SPINE_CORE_MODULE=/absolute/path/to/spine-core/dist/index.js npm test
```

The runtime checks load the numeric [fixture](../skills/rig-hero/assets/guide.example.json) and five configurations of the example rig. They resolve the atlas regions, verify opacity and compare the official transformed vertices against local bounds at 60 Hz. The tests cover the mannequin, Relay, the magic revision, both cosmetic wand variants and the loop endpoints. Real production animation still needs testing in its target engine.

## Playback and example media

The optional player test uses an isolated install of `playwright-core` and a local Chromium executable. Point `PLAYWRIGHT_MODULE` to the absolute path of its `index.mjs` and `CHROME_BIN` to the executable. The test visits a local file with reduced motion, exercises all eight views at three viewport widths, verifies full and partial loadout downloads, and checks for page errors, horizontal overflow and network traffic. Set `SHOTS` to an existing directory to keep the captures.

```sh
node scripts/verify-player.mjs
```

The [source notes](../examples/README.md) identify the original images and four optional motion-data inputs. No provider requests are needed to rebuild the examples. Rebuild only the layers you change. Video rendering uses the same browser as the player test. The encoder needs FFmpeg with libx264 and gifsicle.

```sh
node scripts/prepare-demo.mjs
node scripts/project-mocap.mjs /path/to/cmu-files
node scripts/render-examples.mjs /path/to/output
sh scripts/encode-examples.sh /path/to/output
```

Inspect the GIFs at README scale, including the first and last three frames of each clip. Check the three broken copies against their corrected neighbors. In a fresh example project, `equip dummy --loadout loadout.json --name trial` should produce the same skeleton, atlas and clip metadata as `relay`. Exercise `retime` with the reference film and check slide errors in the new revision. Rebuild `magic` with `transfer relay --ref casting --guide magic-guide.json --name measured-magic` and compare the rig, atlas, guide, textures and clips. Check open and closed glove visibility, the light's fade and the held feet. Try the two wand loadouts. Step across each switch on the same frame. Check that the glove covers the handle and the wand stays clear of the helmet, scarf and boots. Compare the resting knees and ankles against the portrait. The tests reproduce a misplaced prop and a reversed stance with planted soles. Approval records are never shipped with the example.

The [guest case study](../examples/NOTICE.md) is a flattened recording of a separate game rig. The public scripts rebuild the ten Relay chapters. The encoder can also convert an existing `11-spider.mp4` into the guest GIF. Neither the game source nor its runtime is required to test the package.

## Native packaging

Test local plugin installation in temporary config directories. From the repository root in a POSIX shell, with the respective agent CLIs installed, run the following.

```sh
export CODEX_HOME="$(mktemp -d)"
export CLAUDE_CONFIG_DIR="$(mktemp -d)"
codex plugin marketplace add . --json
codex plugin add rig-hero@rig-hero-skill --json
claude plugin validate .claude-plugin/plugin.json
claude plugin validate .claude-plugin/marketplace.json
claude plugin marketplace add ./
claude plugin install rig-hero@rig-hero-skill --scope user
claude plugin list --json
```

Verify that the plugin cache for each agent contains every skill and the shared CLI. Run the cached CLI with `init --yes --scope plugin --project DIR` and `doctor --project DIR` against an empty, temporary project. Use a disposable shell for these variables so the normal agent profile remains intact.

Check discovery separately from installation. In a plugin-only project, Codex should list all six enabled skills with a `rig-hero:` prefix. Claude Code should show all six commands from the Rig Hero plugin. Repeat in an isolated profile with only a folder install. Verify the short names from the [README](../README.md) appear without a plugin dependency.

For the folder installer, test the actual tarball in a fresh directory, rerun setup and verify that unchanged files remain untouched. Confirm the public release tag resolves before recommending a pinned installation command.
