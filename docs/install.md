# Install Spine Hero

Choose either the folder installer or a native plugin. The six skills share one CLI. Keep them together.

## Folder installer

```sh
npx --yes github:enoch3712/spine-hero-skill#v1.1.0 init
```

The first `--yes` lets npx fetch the pinned package. To skip the installer questions too, put `--yes` **after** `init`. In noninteractive mode the defaults apply to omitted choices. The installer never makes a media request.

For a checkout, download the source archive or clone a shallow copy. From the project where the skills should run, use the absolute path to the checkout.

```sh
git clone --depth 1 --branch v1.1.0 https://github.com/enoch3712/spine-hero-skill.git
node spine-hero-skill/skills/spine-hero/scripts/hero.mjs init --harness both --yes
```

| Option | Choices |
|---|---|
| `--harness` | `auto`, `codex`, `claude`, `both`. Auto uses the available CLI, agent environment and skill directories. With both or neither detected, it proposes both. |
| `--scope` | `project`, `user`, `plugin`. The last configures a project where the plugin is installed already. |
| `--project DIR` | Target project, default current directory. Input filenames are relative to the shell's working directory. |
| `--agent-model` | `inherit` or a model ID as an agent preference. The harness controls the active session. |
| `--image` | `manual`, `flow`, `gemini`, `skill:NAME` |
| `--image-model` | `2.1` or `3` for Google |
| `--quality` | `2K` or `4K` |
| `--aspect` | A ratio such as `1:1` or `2:3`. See [provider dimensions](../skills/spine-hero/references/providers.md). |
| `--video` | `off`, `file`, `flow`, `gemini`, `skill:NAME` |
| `--review-rounds` | 1–10. Defaults to 3, including in projects created before this option existed. All three checks remain in force when rounds are combined. |
| `--scaffold` | Build missing provider skills in the project. Without this flag the wizard offers when needed. |
| `--dry-run` | Inspect changes without writing files. |
| `--yes` | Use flags and retained values or defaults without prompting. |

Codex reads `.agents/skills/` and Claude Code reads `.claude/skills/`. A user install places the corresponding paths under your home directory. Configuration and media always stay in the target project. The installed skills are `spine-init`, `spine-reference`, `spine-compare`, `spine-create`, `spine-hero` and `spine-review`.

## Native plugin managers

### Codex

```sh
codex plugin marketplace add enoch3712/spine-hero-skill
codex plugin add spine-hero@spine-hero-skill
```

Start a new session. Ask Codex to use `$spine-hero:spine-init` in plugin scope. The native plugin registers each skill as `spine-hero:SKILL`. For example, use `$spine-hero:spine-compare` for comparison. The folder installer uses the shorter `$spine-init` and `$spine-compare`. If your CLI predates `plugin add`, use the folder installer. See [Codex skills](https://developers.openai.com/codex/skills/).

### Claude Code

```sh
claude plugin marketplace add enoch3712/spine-hero-skill
claude plugin install spine-hero@spine-hero-skill --scope user
```

Open a new session or run `/reload-plugins`. Run `/spine-hero:spine-init` and ask for plugin scope. The other skills use the same namespace. See [Claude Code skills](https://code.claude.com/docs/en/skills).

### Other harnesses

The bundle uses Agent Skills folders. A compatible client can load `skills/` as a set. Cursor metadata is included for existing users. The supported installation checks cover Codex and Claude Code.

## Update or reconfigure

For a project install, run one of these from the project directory. Keep the path for the harness you installed.

```sh
node .agents/skills/spine-hero/scripts/hero.mjs doctor
node .claude/skills/spine-hero/scripts/hero.mjs doctor
```

Run `init --yes` with just the settings you want to change. Re-run the installer from a newer release to update unmodified managed copies. The installer refuses unmanaged or locally changed skill directories. A previous 0.1 folder install counts as unmanaged. Preserve any changes and move that old folder outside the discovery path before installing a new copy. Plugin users should update through their plugin manager.

Changing scope or harness never removes previous installs. If duplicate skills appear, keep the desired scope and remove only the redundant installation after checking for local edits. To uninstall a native plugin use `codex plugin remove spine-hero@spine-hero-skill` or `claude plugin uninstall spine-hero@spine-hero-skill`. For a folder install, remove only the six installed folders in the selected scope. The separate `.spine-hero/` workspace contains the user's work. Back it up.

## Troubleshooting

- **FFmpeg unavailable** — Install a build containing `ffmpeg` and `ffprobe`, then restart the agent so it sees the updated PATH. Install libx264 support for MP4 previews. A PNG sheet needs no video encoder.
- **Missing skill** — Reload the session, verify the scope and keep the six folders as siblings. In plugin scope, ask the agent to run the CLI from the installed bundle.
- **Missing supplier** — Give setup the provider's skill directory name, such as `--image skill:studio-art`. The installer looks under the selected harness's project and user skill folders. A namespaced plugin or remote tool can be used via a manual handoff.
- **No key** — A manual or Flow export needs no Gemini key. To use the paid route, configure `GEMINI_API_KEY` in your environment without logging its value.
- **Quality failure** — Use `status ID` to see actual dimensions, aspect and alpha. Select the correct model and aspect before requesting a new revision. Keep a failed export for diagnosis.

Run the installed script with `--help` for the full command list.
