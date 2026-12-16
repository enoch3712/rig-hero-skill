---
name: rig-init
description: Set up or diagnose Rig Hero for Codex or Claude Code. Choose a harness, image supplier, optional timing video, 2K or 4K master, or build a missing provider skill.
license: MIT
---

# Set up Rig Hero

Run `node "<absolute path to ../rig-hero/scripts/hero.mjs>"` from the user's project. Resolve that sibling relative to this SKILL.md. The examples below use `hero` for that command. Read `hero --help` for flags.

1. Inspect `.rig-hero/config.json` if present. Older workspaces can use `.spine-hero/config.json`. Inspect the dry run for the active workspace and any old skill folders. Keep the originals unless the user asks for `--retire-v1`, which archives unmodified managed v1 copies outside skill discovery. Preserve explicit project choices. With a native marketplace install use `--scope plugin` to skip copying the skills. For a new folder install, default to the current project. Use `--scope user` only when the user requests installation across projects.
2. Run `hero init --dry-run` with the requested choices. Use `--harness codex`, `claude`, `both` or `auto`. `--agent-model inherit` uses the current session. A supplied model ID is a preference for the agent, never a request to change account settings.
3. For an unspecified image route, offer an existing file or manual export, Google Flow, the paid Gemini API, or a named supplier skill. Ask for the missing creative choices together if needed. A safe local setup uses `--image manual --quality 2K --video off`. For Google, select `--image-model 2.1` or `3`. Video can use `off`, `file`, `flow`, `gemini` or `skill:NAME` independently. For a requested Veo 3 example use `--video flow --video-model veo-3.1-lite` for an eight-second handoff. Confirm the exact model and cost before a generation.
4. Keep three [adversarial review rounds](../rig-review/SKILL.md) unless the user chooses `--review-rounds N` (1–10). Apply with `hero init --yes` plus the choices. Run `hero doctor`. Report missing tools and the paths actually installed. No keys belong in the repository. Never print their values or test billing with a generation.
5. If a supplier is missing, offer to build a project skill. After the user agrees, run `hero init --yes --scaffold` for configured missing skills, or `hero provider build image NAME` and then `hero init --yes --image skill:NAME`. For video use `video` and `--video`. Inspect the new SKILL.md. It supports a manual handoff immediately. For automation, use the supplier's actual documentation, implement a narrowly scoped adapter, and test with fixtures before describing it as integrated.

See [provider details](../rig-hero/references/providers.md) for available modes and approval boundaries. If an existing skill conflicts with the installer, preserve it and explain the reported path.
