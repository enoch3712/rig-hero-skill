# Image and video suppliers

Choose the image and video routes separately at setup. A request records the supplier, model when applicable, prompt, output target and ordered attachment hashes. The agent model runs in Codex or Claude Code. The image model and video model belong to the selected suppliers.

| Setting | What happens |
|---|---|
| `--image manual` | The agent prepares a brief. Import an existing or newly commissioned master. |
| `--image flow` | The agent presents the prompt and attachments for a signed-in Google Flow session. |
| `--image gemini` | The CLI can call the paid Gemini Interactions API after explicit approval. |
| `--video off` | The agent writes manual beats. This is the default. |
| `--video file` | Import a timing clip you already have. |
| `--video flow` | Hand off a motion prompt and approved starting image to Flow. Select `--video-model omni` or `--video-model veo-3.1-lite`. |
| `--video gemini` | The Gemini API generates an optional 3–15 second reference with `gemini-omni-1.2-flash`. |
| `--image skill:NAME` or `--video skill:NAME` | A named local skill receives the handoff. No command from project data is executed. |

For the same video model as the [demo](demo.md), use `hero init --yes --video flow --video-model veo-3.1-lite`. A subsequent `hero motion` request records `Veo 3.1 - Lite` and defaults to eight seconds. Other durations are rejected for that preset. Select the matching model in Flow, check the account and credit cost, generate once with authorization, then import the downloaded file. The preset applies only to the Flow handoff. The paid Gemini video adapter uses Omni.

## Master quality

| Route | Preset | Square | Portrait 2:3 | Landscape 16:9 |
|---|---|---|---|---|
| Nano Banana 2.1 | 2K | 2048 × 2048 | 1696 × 2528 | 2752 × 1536 |
| Nano Banana 3 | 2K | 2048 × 2048 | 1664 × 2496 | 2720 × 1530 |
| Manual or skill | 2K | 2048 × 2048 | 1365 × 2048 | 2048 × 1152 |
| Nano Banana 2.1 | 4K | 4096 × 4096 | 3392 × 5056 | 5504 × 3072 |
| Nano Banana 3 | 4K | 4096 × 4096 | 3328 × 4992 | 5440 × 3060 |
| Manual or skill | 4K | 4096 × 4096 | 2731 × 4096 | 4096 × 2304 |

For a non-Google supplier, the long side sets the preset. The other dimension rounds to the nearest pixel at the requested ratio. For Flow and Gemini, `--image-model 2.1` selects Nano Banana 2.1 (`gemini-nano-banana-2.1`) and `--image-model 3` selects Nano Banana 3 (`gemini-nano-banana-3`). Use `doctor` to see your exact target. The CLI covers all 14 published Google ratios.

Start at 2K for a normal full-body character. Use 4K for close-ups or many fine parts if the source, renderer and memory budget benefit. A quality check verifies both minimum dimensions, aspect error within 2%, and visible pixels. `--transparent` also requires a PNG with fully transparent and fully opaque pixels. A crop keeps its own dimensions. Never enlarge a preview to pass. Check line quality and native detail by eye since pixel count cannot prove either.

## Handoff and import

From the project directory run `hero create ID --brief "..."`. Use `--refs style-id,identity-id` in the intended order. Briefs pass through literally. Specify which visual elements to preserve. Keep an existing style anchored to the supplied picture. For a small change, name that change concisely. A text-only brief is valid.

Read `.rig-hero/jobs/ID/request.json`. Attachment paths are relative to `.rig-hero/`. Show the user which files would leave their machine. The bank's `review-only` references are for private comparisons. An `owned` or `licensed` entry can be selected for reuse, subject to its actual terms and the user's permission. Media can include metadata.

For Flow, use the user's authorized session or give them the handoff. Select the requested preset, attach only the listed files, check the credit cost and download the original at the requested size. If account access, credits, resolution or the model are unavailable, report the issue. No bundled browser driver or fallback route is assumed.

Use `hero import ID /path/to/export.png` or `hero import ID /path/to/clip.mp4` for local results. Use the same command after a custom supplier skill returns a file. The CLI copies the original into the job. A valid but undersized image remains available for review with state `quality-failed`. Start a revision under a new ID. Quality applies to image masters. Video duration is reported for the timing review.

## Gemini API

The only paid command is `hero generate ID --allow-paid`. Before running it, get explicit approval for that supplier, model, input files, cost and output size. The request and active configuration must both select `gemini`. Do not send API keys in chat, arguments, URLs or project files. Use the process environment variable `GEMINI_API_KEY` from a secret manager.

- The CLI posts once to `https://generativelanguage.googleapis.com/v1beta/interactions`. It sends `store: false` to disable interaction storage. This still transmits the prompt and the selected files to Google. Check applicable provider terms and logs.
- The image API accepts up to 14 inputs. Respect Google's documented limits for character and object references. The CLI caps its inline JSON request at 20 MiB after base64 encoding. Choose fewer attachments or an approved smaller reference when necessary.
- Native transparent output is available through Nano Banana 3. For an opaque result, supply a registered grayscale mask to the rig exporter. Never silently substitute models.
- The CLI records an attempt **before** sending. Re-running the same job will not issue a second charge. If the connection fails, use `hero status ID`, check the provider and import any recoverable result. Only use a fresh ID for a separately authorized generation. Google video downloads poll the Files API for a bounded time. A file lookup does not submit a new generation.

## Custom providers

Run `hero init --yes --image skill:studio`. If the skill is missing, offer to create it with `hero init --yes --scaffold`. A standalone `hero provider build video studio-motion` writes the instructions without changing the configured supplier. These commands create project skills in the selected harness folders. They preserve any existing provider.

The new skill can coordinate a manual export. To automate it, obtain the supplier's API or CLI documentation, map the prompt, attachment order and output settings, and test a local fixture. Keep authentication in the environment. Require explicit permission before uploads and paid calls. Return one new file through `import`. Do not claim a live connector until one has been implemented and verified.

## Documentation

- [Google image generation, models, resolutions and transparency](https://ai.google.dev/gemini-api/docs/image-generation)
- [Gemini Omni video generation](https://ai.google.dev/gemini-api/docs/omni)
- [Interactions API and storage](https://ai.google.dev/gemini-api/docs/interactions)
- [Provider pricing](https://ai.google.dev/gemini-api/docs/pricing)
