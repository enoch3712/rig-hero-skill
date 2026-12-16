---
name: spine-compare
description: Compare a candidate image, registered part, or motion clip against banked references. Report per-reference visual similarity, evidence confidence, differences, and optional pass thresholds.
license: MIT
---

# Compare a candidate

Run `node "<absolute path to ../spine-hero/scripts/hero.mjs>"` from the user's project. Resolve that sibling relative to this SKILL.md. The examples below use `hero` for that command. Read `hero --help` for flags. If a comparison target is missing, [bank it first](../spine-reference/SKILL.md).

1. Run `hero ref list`. Choose references for the actual question. Compare like views and like elements. For a banked detail, use `--crop x,y,width,height` on the candidate. A motion reference should contain the same action and number of cycles as the clip.
2. Run `hero compare candidate.png --refs face,pose`. For an unchanged source or cutout on the same canvas, add `--registered`. That check measures every visible pixel and reports the changed bounds. Use `--min-score N` and `--min-confidence N` only for agreed thresholds. A run without thresholds is descriptive.
3. Open the actual media. For motion, inspect the weakest phase, the first and last beats, contacts and each attachment switch on consecutive frames. For an image, check face, proportions, line weight, material, light, silhouette and registration at display size and at 2×.
4. Give one row per reference with the role, similarity out of 100, confidence score and band, reasons for reduced confidence, and a specific observed difference. Name the report path and the next correction. Say which parts you could not inspect.

Confidence grades measurement evidence. It is not a probability that the design matches. A tiny exact crop can still be weak evidence about the subject. Never infer approval from a score, average away a critical failure, or satisfy a threshold by altering the reference.

Read [the scoring method](../spine-hero/references/comparison.md) for weighting, limits and failure cases.
