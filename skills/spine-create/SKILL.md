---
name: spine-create
description: Create an original character master from a text brief or selected references, prepare image or optional motion requests, import supplier output, and check 2K or 4K quality before rigging.
license: MIT
---

# Start a character

Run `node "<absolute path to ../spine-hero/scripts/hero.mjs>"` from the user's project. Resolve that sibling relative to this SKILL.md. The examples below use `hero` for that command. Read `hero --help` for flags. Follow [setup](../spine-init/SKILL.md) if needed. Read [providers](../spine-hero/references/providers.md) for the chosen route.

1. Establish the subject, view, intended motion, framing and which features must remain fixed. For rigging, keep the full silhouette and feet in frame. A new character can start with text alone. If references exist, use `hero ref list` to select only the intended ones. Order them as the supplier should see them, with a style anchor first for style transfer. Specify the role of each in the brief.
2. Prepare a single job. For example, `hero create courier --brief "Original hill courier, side view at rest, satchel clear of the legs, whole figure in frame" --aspect 2:3 --quality 2K`. Add `--refs ink,bag` only if those entries are reusable. Request `--transparent` for a cutout when supported. Show the exact provider, prompt, references and dimensions from the request.
3. Use the configured route. A manual, Flow or custom skill export returns through `hero import courier FILE`. Gemini requires the user's explicit consent to cost and uploads before `hero generate courier --allow-paid`. Never switch routes on failure. Use `hero status courier` to resume.
4. Inspect the master. Check dimensions, edges, identity, separable joints, hidden areas, the floor and actual display size. Run [comparison](../spine-compare/SKILL.md) against any applicable references. Before requesting approval, follow [spine-review](../spine-review/SKILL.md) using `hero review ID --job` for three adversarial rounds by default. Also review imported motion footage this way. Report failed checks. Keep each revision under a new ID.
5. Only after a human approves that exact file, record `hero approve courier --sha256 HASH` with the hash from status. For a motion reference, `hero motion courier-walk --from courier --brief "Walk two strides in profile. Keep the camera fixed."` uses the independent video setting. When video is off, fill the manual beats file.
6. Continue with [rigging and animation](../spine-hero/SKILL.md) if requested. A prepared request is pending until media exist. A master is only the first input to the rig.
