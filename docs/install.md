# Install Rig Hero

Choose either the folder installer or a native plugin. The six skills share one CLI. Keep them together.

## Folder installer

```sh
npx --yes github:enoch3712/rig-hero-skill#v2.0.0 init
```

The first `--yes` lets npx fetch the pinned package. To skip the installer questions too, put `--yes` **after** `init`. In noninteractive mode the defaults apply to omitted choices. The installer never makes a media request.

For a checkout, download the source archive or clone a shallow copy. From the project where the skills should run, use the absolute path to the checkout.

```sh
git clone --depth 1 --branch v2.0.0 https://github.com/enoch3712/rig-hero-skill.git
node rig-hero-skill/skills/rig-hero/scripts/hero.mjs init --harness both --yes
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
| `--aspect` | A ratio such as `1:1` or `2:3`. See [provider dimensions](../skills/rig-hero/references/providers.md). |
| `--video` | `off`, `file`, `flow`, `gemini`, `skill:NAME` |
| `--video-model` | With `--video flow` use `omni` (default) or `veo-3.1-lite` for an eight-second handoff. |
| `--retire-v1` | Back up unmodified v1 folder installations outside the skill search path. See the [upgrade instructions](#upgrading-from-spine-hero). |
| `--review-rounds` | 1–10. Defaults to 3, including in projects created before this option existed. All three checks remain in force when rounds are combined. |
| `--scaffold` | Build missing provider skills in the project. Without this flag the wizard offers when needed. |
| `--dry-run` | Inspect changes without writing files. |
| `--yes` | Use flags and retained values or defaults without prompting. |

Codex reads `.agents/skills/` and Claude Code reads `.claude/skills/`. A user install places the corresponding paths under your home directory. Configuration and media always stay in the target project. The installed skills are `rig-init`, `rig-reference`, `rig-compare`, `rig-create`, `rig-hero` and `rig-review`.

## Native plugin managers

### Codex

```sh
codex plugin marketplace add enoch3712/rig-hero-skill
codex plugin add rig-hero@rig-hero-skill
```

Start a new session. Ask Codex to use `$rig-hero:rig-init` in plugin scope. The native plugin registers each skill as `rig-hero:SKILL`. For example, use `$rig-hero:rig-compare` for comparison. The folder installer uses the shorter `$rig-init` and `$rig-compare`. If your CLI predates `plugin add`, use the folder installer. See [Codex skills](https://developers.openai.com/codex/skills/).

### Claude Code

```sh
claude plugin marketplace add enoch3712/rig-hero-skill
claude plugin install rig-hero@rig-hero-skill --scope user
```

Open a new session or run `/reload-plugins`. Run `/rig-hero:rig-init` and ask for plugin scope. The other skills use the same namespace. See [Claude Code skills](https://code.claude.com/docs/en/skills).

### Other harnesses

The bundle uses Agent Skills folders. A compatible client can load `skills/` as a set. Cursor metadata is included for existing users. The supported installation checks cover Codex and Claude Code.

## Upgrading from Spine Hero

The repository is now `enoch3712/rig-hero-skill`. The package is `rig-hero-skill`, the command and plugin are `rig-hero`, and all six skills use the `rig-` prefix. Spine 4.2 remains the export format. Existing exports need no conversion.

A project with `.spine-hero/config.json` continues to use `.spine-hero/` for its original references, rigs, requests and reviews. New projects use `.rig-hero/`. If both configurations exist, the new one takes priority. Check `workspace` in the output of `doctor` or `init --dry-run` before changing anything. Do not merge two workspaces by overwriting files.

For a **folder installation**, run these commands from the original project.

```sh
npx --yes github:enoch3712/rig-hero-skill#v2.0.0 init --retire-v1 --dry-run
npx --yes github:enoch3712/rig-hero-skill#v2.0.0 init --retire-v1 --yes
```

Read the `legacy` plan before applying it. The installer uses your previous harness and scope unless you specify others. It backs up v1 copies only if the installer stamp and folder hash still match. Project backups go under `retired-skills/<harness>/` in the active workspace. User-scope backups go under `~/.agents/rig-hero-backups/` or `~/.claude/rig-hero-backups/`. Each backup keeps the original directory name and stamp. To restore, move that folder back to the reported `original` location after checking the path is empty. Without `--retire-v1` all v1 folders stay in place. Move edited or unmanaged copies yourself after saving your changes.

For a **native plugin**, install the new marketplace and plugin above. Verify discovery, then remove the old plugin with `codex plugin remove spine-hero@spine-hero-skill` or `claude plugin uninstall spine-hero@spine-hero-skill` in the matching scope. Use `init --scope plugin` to keep project configuration. Folder retirement does not manage plugins.

For a **Git checkout**, set the new remote with `git remote set-url origin https://github.com/enoch3712/rig-hero-skill.git`. Update pinned package URLs and script paths in your project to the new names.

## Update or reconfigure

For a project install, run one of these from the project directory. Keep the path for the harness you installed.

```sh
node .agents/skills/rig-hero/scripts/hero.mjs doctor
node .claude/skills/rig-hero/scripts/hero.mjs doctor
```

Run `init --yes` with just the settings you want to change. Re-run the installer from a newer release to update unmodified managed copies. The installer refuses unmanaged or locally changed skill directories. A previous 0.1 folder install counts as unmanaged. Preserve any changes and move that old folder outside the discovery path before installing a new copy. Plugin users should update through their plugin manager.

Changing scope or harness never removes previous installs. If duplicate skills appear, keep the desired scope and remove only the redundant installation after checking for local edits. To uninstall a native plugin use `codex plugin remove rig-hero@rig-hero-skill` or `claude plugin uninstall rig-hero@rig-hero-skill`. For a folder install, remove only the six installed folders in the selected scope. The separate `.rig-hero/` workspace contains the user's work. Back it up.

## Troubleshooting

- **FFmpeg unavailable** — Install a build containing `ffmpeg` and `ffprobe`, then restart the agent so it sees the updated PATH. Install libx264 support for MP4 previews. A PNG sheet needs no video encoder.
- **Missing skill** — Reload the session, verify the scope and keep the six folders as siblings. In plugin scope, ask the agent to run the CLI from the installed bundle.
- **Missing supplier** — Give setup the provider's skill directory name, such as `--image skill:studio-art`. The installer looks under the selected harness's project and user skill folders. A namespaced plugin or remote tool can be used via a manual handoff.
- **No key** — A manual or Flow export needs no Gemini key. To use the paid route, configure `GEMINI_API_KEY` in your environment without logging its value.
- **Quality failure** — Use `status ID` to see actual dimensions, aspect and alpha. Select the correct model and aspect before requesting a new revision. Keep a failed export for diagnosis.

Run the installed script with `--help` for the full command list.
