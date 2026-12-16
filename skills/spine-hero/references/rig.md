# From a master to a Spine 4.2 rig

Preserve the accepted source and existing skeleton if one is present. For a new character, the bundled exporter cuts rigid regions from an approved master and creates a Spine 4.2 JSON skeleton, atlas, PNGs and optional keyed clips. The agent measures each pivot and part boundary. Rigid regions suit a first build, a hinged figure, or a reference for a mesh rig.

## Measure the guide

Open the master at source resolution. Record the canvas, floor, facing direction and draw order. Trace seams along actual boundaries. Plan which joints will expose hidden areas during the requested motion. Use full-size details to distinguish a real edge from a highlight.

Copy the [example guide](../assets/guide.example.json) to a project file and replace the example measurements. Its two rectangular regions test the file format on a 2048 × 2048 canvas. They are illustrative geometry. Use your character's contours.

| Guide field | Meaning |
|---|---|
| `root` | Root location in source pixels, often the floor between the feet. Defaults to bottom center. |
| `fps` | Skeleton display rate, 1–120. Defaults to 24. |
| `bones` | Parent first. Each bone requires a unique `name` and an absolute `pivot: [x,y]` in the master. An omitted `parent` means `root`. The exporter creates `root`. |
| `parts` | List nearest to farthest. Give every part a unique `name` and an existing `bone`. Each part except the last takes a `polygon` of absolute `[x,y]` vertices. The last part receives unclaimed pixels. |
| `parts[].fill` | Optional bank ID of a reusable, full-canvas, aligned `part` PNG containing hidden paint. |
| `clips` | Optional object keyed by clip ID. Each clip has a `loop` boolean and `tracks` keyed by bone name. |
| `review` | Optional [review rules](review.md) for attachment pins, painted seams, contact windows and the delivery frame. |

Use lowercase letters, digits and internal hyphens in names. Master coordinates start at the upper left and increase down and right. Pivots remain in the original coordinate system even when a part is cropped. Spine coordinates start at the chosen root and increase up and right. The exporter derives parent-relative positions.

### Cut rules

The nearest polygon containing a pixel center owns that source pixel. Outer boundaries can extend through transparent space. Use separate polygons for structures at different depths. The last part usually holds the torso or base. Every part needs visible source pixels or valid hidden paint.

For an opaque source, supply `--mask mask.png`. Use a fully opaque grayscale PNG with the exact source dimensions. White preserves the source alpha, black removes it, and intermediate gray multiplies it. Keep subject RGB unchanged. Inspect the mask at fine edges such as hair, fingers and fabric.

A fill contributes pixels **only behind fully opaque source pixels owned by an earlier part**. Use it for underlaps, a far limb or a surface that appears when a prop lifts. Align it to the full canvas before banking. Check every exposed edge at maximum rotation. Small shifts in line width or color can become obvious in motion.

```sh
hero ref add body-fill body-fill.png --role part --rights owned
hero rig courier --guide guide.json --mask mask.png --name courier-v1
```

The first command is needed only for a guide with `"fill": "body-fill"`. Omit the mask for an already transparent master. Use `--name` to build a fresh revision without replacing earlier work.

## Export and verify

The bundle under `.spine-hero/rigs/NAME/` contains `rig.json`, `rig.atlas`, `images/*.png`, `clips.json`, the guide and `audit.json`. Keep the atlas and image paths together when moving them into the engine. There is one page per part with straight alpha and linear filtering. Review atlas packing and mipmap choices for your target runtime.

The exporter decodes every part and reconstructs the setup pose on the source grid. It rejects any difference in visible RGBA. The comparison is against the masked master when a mask is supplied. Inspect the mask separately. This audit precedes engine sampling and cannot detect texture filtering errors, a misplaced runtime origin or new gaps during movement.

Load the atlas and skeleton together in a compatible runtime. Check placement at the original scale and at actual display size. Inspect seams on light and dark backgrounds. Overlay the result on the approved source. For exact registration on the same grid, [compare the capture](comparison.md) with `--registered`. Keep each approval linked to the file hash.

## Local preview

Run `hero preview courier-v1` for the setup pose. For a clip use `hero preview courier-v1 --clip idle --height 350 --fps 24 --mp4`. Omit `--mp4` for a sheet alone. Rendering happens locally without a provider. The optional MP4 encoder requires FFmpeg with libx264.

Open the sheet in `.spine-hero/previews/RIG/NAME/`. It shows up to eight sampled frames in reading order with fixed framing. `preview.json` records sample indices, seconds, scale and camera bounds. The MP4 shows every frame at the chosen rate. Use `--name` for another preview. Keep previews under 1200 frames and 512 MiB of temporary raw video.

The local renderer reads the exported bone hierarchy, rigid regions, linear rotations and translations. It checks hashes to prevent previewing mismatched files. It does not evaluate arbitrary Spine projects, the game camera, engine lighting, event timing or blending. Keep target-runtime review separate.

## Animation tracks

Omit `clips` for the first setup review. To add motion, write sparse, increasing keys starting at `time: 0` in seconds. Each key supplies offsets from the setup pose. Optional `x` and `y` are in local Spine units, `angle` in counterclockwise degrees. Omitted offsets are zero. The exporter emits linear translation and rotation timelines. Loops must end at their starting offsets on every keyed bone. A positive optional `groundSpeed` records units per second and a full-clip `loopWindow` in frames.

Author the idle on the skeleton. Plant the feet and allow the chest, neck and hanging pieces to respond at slightly different times. Separate body travel from the in-place loop. For other moves, see [locomotion](locomotion.md) and [gestures and props](moves.md).

## When the art needs more

Use a Spine editor or project build pipeline for weighted mesh deformation, IK, constraints, attachment changes, non-linear curves, complex skins and editor project files. Use the cut regions and measured pivots as starting data. Keep guides and source pixels available for revisions.

- For soft clothing, distribute mesh weights gradually between neighboring bones. Check triangle orientation at both extremes.
- For planted feet, use targets under the root and a separate orientation constraint when the drawing needs it. Compare heel and toe contact separately.
- Paint newly revealed material from the approved reference. Preserve visible master pixels. Check pivot overlap at the furthest reachable turn.
- Keep interchangeable props separate. Test every approved clip with each supported variant.

The [animation gate](gate.md) reads capture data from your engine. The exporter's rest audit and a runtime capture answer different questions.
