# Verify the release

Use a checkout with Node.js 22 or later, FFmpeg and ffprobe. The video preview test needs an FFmpeg build with libx264. No API credentials, Google session, media downloads or game checkout are needed.

```sh
npm run check
npm test
npm pack --dry-run
```

The checks verify version and metadata agreement, local links, skill discovery files and the absence of media in the skills and guides. Automated tests cover the CLI, installation in temporary homes, existing skill protection, bank integrity, comparison and registration, both Google model grids, output acceptance, the offline rig and preview, and animation checks. Google tests inject local responses for success, failure and retry handling. They do not measure live output quality, current account access or billing.

## Optional official runtime check

If you use the separately licensed [Spine runtime](https://esotericsoftware.com/spine-runtime-license), set `SPINE_CORE_MODULE` to the absolute path of its 4.2 JavaScript ES module. This adds an integration test. The project does not redistribute the runtime.

```sh
SPINE_CORE_MODULE=/absolute/path/to/spine-core/dist/index.js npm test
```

This check loads a numeric fixture's skeleton and atlas, compares setup vertices, evaluates rotation and translation, compares moving bounds with the local preview and verifies that the idle returns to rest. The fixture uses the [example guide](../skills/spine-hero/assets/guide.example.json). Real production animation still needs testing in its target engine.

## Native packaging

Test local plugin installation in temporary config directories. From the repository root in a POSIX shell, with the respective agent CLIs installed, run the following.

```sh
export CODEX_HOME="$(mktemp -d)"
export CLAUDE_CONFIG_DIR="$(mktemp -d)"
codex plugin marketplace add . --json
codex plugin add spine-hero@spine-hero-skill --json
claude plugin validate .claude-plugin/plugin.json
claude plugin validate .claude-plugin/marketplace.json
claude plugin marketplace add ./
claude plugin install spine-hero@spine-hero-skill --scope user
claude plugin list --json
```

Verify that the plugin cache for each agent contains every skill and the shared CLI. Run the cached CLI with `init --yes --scope plugin --project DIR` and `doctor --project DIR` against an empty, temporary project. Use a disposable shell for these variables so the normal agent profile remains intact.

Check discovery separately from installation. In a plugin-only project, Codex should list all five enabled skills with a `spine-hero:` prefix. Claude Code should show all five commands from the Spine Hero plugin. Repeat in an isolated profile with only a folder install. Verify the short names from the [README](../README.md) appear without a plugin dependency.

For the folder installer, test the actual tarball in a fresh directory, rerun setup and verify that unchanged files remain untouched. Confirm the public release tag resolves before recommending a pinned installation command.
