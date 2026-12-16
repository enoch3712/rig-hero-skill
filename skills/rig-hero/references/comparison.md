# How to read a comparison

Use `hero compare FILE --refs ID[,ID]` for an image or clip. Keep the candidate and references in the same view. For an isolated element, bank the reference crop and select the corresponding candidate region with `--crop x,y,width,height`. Coordinates refer to the unrotated source raster.

The CLI writes a local JSON report under `.rig-hero/reports/` and prints its path. Every reference gets an individual result. Include the report path, observed visual differences, and the proposed correction in the review.

## Three different questions

| Question | Report field | Interpretation |
|---|---|---|
| Are these exactly the same bytes? | `identicalFile` | Compares the SHA-256 values of whole files. Disabled when selecting a candidate crop. |
| How similar are the visible features? | `similarity` | A 0–100 weighted measurement. Its weights depend on the bank role. |
| How much evidence supports those measurements? | `confidence` | A 0–100 heuristic and a band with explicit deductions. This is not a calibrated probability. |

For a source-locked part, add `--registered`. Both canvases must have identical dimensions. This separately compares **every decoded visible RGBA pixel**. RGB hidden under zero alpha in both inputs is ignored. The result gives changed pixel count, maximum channel difference and the smallest changed rectangle as `[x,y,width,height]`. One changed visible pixel fails, even when the similarity rounds to 100. Use lossless sources.

## visual-v1

The comparison downsamples to 96 × 96 RGBA for repeatability. Transparent area is excluded from color counts. There is no pose alignment, face recognizer, semantic model or remote upload.

| Reference role | Weighted features |
|---|---|
| palette | 100% palette |
| style | 65% palette, 35% detail |
| pose | 55% silhouette, 35% edges, 10% layout |
| composition | 25% silhouette, 35% edges, 40% layout |
| motion | 40% silhouette, 35% edges, 25% layout |
| identity, expression, outfit, part, prop, weapon | 20% palette, 25% silhouette, 35% layout, 20% edges |

Palette measures histogram intersection with eight bins per channel. Layout uses the absolute RGB difference in the overlapping visible pixels plus the difference in alpha, normalized by the visible union. Silhouette uses soft alpha intersection over union. Edges measure overlap in luminance and alpha gradients. Detail compares total gradient strength. When both canvases are opaque, the silhouette is unavailable. Two flat images have no edge or detail metric. The remaining weights are normalized.

Motion samples eight equally spaced phases from 0 to 7/8 of each clip. The result includes every sample, the weakest phase, the mean similarity and the candidate/reference duration ratio. Compare like cycles. Sparse samples can miss a skipped frame or a foot sliding between contacts. Verify these against full-speed playback, consecutive frames and the [animation gate](gate.md).

## Evidence and thresholds

The score starts at 100 and subtracts the applicable penalties below, with a floor of zero. For video the weakest evidence across samples sets the confidence.

| Evidence issue | Points deducted |
|---|---|
| Shortest input side under 96 px, or 96–255 px | 50 or 20 |
| Framing ratios differ by over 15% | 20 |
| Very low luminance variation and few edges | 30 |
| Only one canvas has transparency | 20 |
| Both canvases opaque, including the background | 15 for spatial comparisons |
| Less than 5% visible coverage | 25 |
| Style match measured only by color and detail | 25 |
| Motion judged from sparse samples | 25 |

The palette role skips the shape, framing and background penalties. High means at least 80, medium 55–79, and low below 55. For example, an exact 50 × 50 palette crop scores 100 similarity with low confidence of 50. A detailed image can have high confidence in a very poor match.

`--min-score 85 --min-confidence 70` applies both thresholds to **each** reference. These numbers illustrate how to use the flags. Select project limits against accepted and rejected examples. Without thresholds, `pass` means the requested checks completed, subject to exact registration when selected. A human still decides whether the character is right.
