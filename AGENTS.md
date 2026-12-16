# Spine Hero

This is the source repository for a bundle of six Agent Skills for Codex and Claude Code. The [README](README.md) contains installation commands. Use the skill files for the actual workflow.

| Request | Start here |
|---|---|
| Install, configure or diagnose a supplier | [spine-init](skills/spine-init/SKILL.md) |
| Save references and elements | [spine-reference](skills/spine-reference/SKILL.md) |
| Evaluate a candidate | [spine-compare](skills/spine-compare/SKILL.md) |
| Prepare and review original art | [spine-create](skills/spine-create/SKILL.md) |
| Build, animate and verify a skeletal rig | [spine-hero](skills/spine-hero/SKILL.md) |
| Look for misplaced parts, visual defects and motion errors | [spine-review](skills/spine-review/SKILL.md) |

## Maintaining the bundle

- Keep the source of each skill under `skills/`. Native manifests point to this bundle. The shared CLI is `skills/spine-hero/scripts/hero.mjs`. Keep all six skills together in distributions.
- Use Node 22 or later. Run `npm run check` and `npm test`. Tests use temporary directories, numeric pixel fixtures, FFmpeg and mocked HTTP responses. Never contact paid providers during tests.
- Keep provider IDs and aspect tables tied to documented capabilities. Validate public examples against the CLI and check both native manifests before releasing.
- Keep the package independent of any game, OS username, private asset tree and closed-source runtime. Only the original Relay [example assets](examples/README.md) belong in the distribution. Keep private media, project config, keys and user review records out of the release.
- Verify a release from the packaged artifact in a clean project. Test agent installations with temporary `CODEX_HOME` and `CLAUDE_CONFIG_DIR` values.
