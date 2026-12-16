# Rig Hero

This is the source repository for a bundle of six Agent Skills for Codex and Claude Code. The [README](README.md) contains installation commands. Use the skill files for the actual workflow.

| Request | Start here |
|---|---|
| Install, configure or diagnose a supplier | [rig-init](skills/rig-init/SKILL.md) |
| Save references and elements | [rig-reference](skills/rig-reference/SKILL.md) |
| Evaluate a candidate | [rig-compare](skills/rig-compare/SKILL.md) |
| Prepare and review original art | [rig-create](skills/rig-create/SKILL.md) |
| Build, animate and verify a skeletal rig | [rig-hero](skills/rig-hero/SKILL.md) |
| Look for misplaced parts, visual defects and motion errors | [rig-review](skills/rig-review/SKILL.md) |

## Maintaining the bundle

- Keep the source of each skill under `skills/`. Native manifests point to this bundle. The shared CLI is `skills/rig-hero/scripts/hero.mjs`. Keep all six skills together in distributions.
- Use Node 22 or later. Run `npm run check` and `npm test`. Tests use temporary directories, numeric pixel fixtures, FFmpeg and mocked HTTP responses. Never contact paid providers during tests.
- Keep provider IDs and aspect tables tied to documented capabilities. Validate public examples against the CLI and check both native manifests before releasing.
- Keep the package independent of any game, OS username, private asset tree and closed-source runtime. Only the original Relay [example assets](examples/README.md) belong in the distribution. Keep private media, project config, keys and user review records out of the release. The separately permitted [guest footage](examples/NOTICE.md) belongs only in the public case study. Keep the game rig and textures private.
- Verify a release from the packaged artifact in a clean project. Test agent installations with temporary `CODEX_HOME` and `CLAUDE_CONFIG_DIR` values.
