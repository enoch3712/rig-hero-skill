# Relay production files

Relay is an original track courier. The example uses its own artwork, an independent rigid-region renderer and six Spine 4.2 animations. It includes no game assets or Spine runtime.

[Watch the walkthrough](relay.mp4) · [Open the motion lab instructions](../skills/spine-hero/references/demo.md)

## Individual videos

| Chapter | GIF | Full HD MP4 |
|---|---|---|
| Shared movement | [6 seconds](steps/01-motion.gif) | [Motion](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/01-motion.mp4) |
| Bone overlay | [6 seconds](steps/02-rig.gif) | [Mannequin](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/02-rig.mp4) |
| Capture to keyframes | [4 seconds](steps/03-timing.gif) | [Timing](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/03-timing.mp4) |
| Nine removable pieces | [7 seconds](steps/04-armor.gif) | [Armor](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/04-armor.mp4) |
| Reference and result | [5 seconds](steps/05-style.gif) | [Style](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/05-style.mp4) |
| Three planted failures | [9 seconds](steps/06-review.gif) | [Review](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/06-review.mp4) |
| Six loops | [7 seconds](steps/07-moves.gif) | [All moves](https://github.com/enoch3712/spine-hero-skill/releases/download/v1.1.0/07-moves.mp4) |

## Artwork

All four source images were generated for this example with Google Flow, Nano Banana 3, at 2K. The motion studies start from separate parts. The full-body picture sets the design. The CLI's [single-master workflow](../skills/spine-hero/references/rig.md) is another way to create a rig.

| Source | Attached reference | Prompt |
|---|---|---|
| [Helmet study](source/helmet.jpg) | Text only | [Helmet](source/helmet.txt) |
| [Courier](source/courier.jpg) | Helmet study | [Full-body design](source/courier.txt) |
| [Armor components](source/armor.jpg) | Courier | [Separated regions](source/armor.txt) |
| [Wooden mannequin](source/mannequin.jpg) | Armor components | [Joint studies](source/mannequin.txt) |

To reproduce the style measurement from the checkout, use a fresh local project.

```sh
HERO=skills/spine-hero/scripts/hero.mjs
node "$HERO" init --project .relay-check --scope plugin --yes
node "$HERO" ref add helmet examples/source/helmet.jpg --role style --project .relay-check
node "$HERO" compare examples/source/courier.jpg --refs helmet --crop 548,154,580,580 --project .relay-check
```

The [saved comparison](../skills/spine-hero/assets/demo/comparison.json) uses the original files. Playback includes smaller copies. The score is a visual heuristic. It does not certify style or identity.

## Motion data

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. The [CMU Graphics Lab FAQ](https://mocap.cs.cmu.edu/faqs.php) permits copying, modifying and redistributing motion capture data.

The [projection script](../scripts/project-mocap.mjs) samples the following spans at 120 Hz, starting at frame zero and excluding the final index. It produces a compact side view sampled at 30 Hz. The [timing film](../skills/spine-hero/assets/demo/reference-run.mp4) plays three projected run cycles in 2.2 seconds. It contains no live-action footage.

| Motion | Subject | Capture | Frames |
|---|---|---|---|
| Walk | [07.asf](https://mocap.cs.cmu.edu/subjects/07/07.asf) | [07_01.amc](https://mocap.cs.cmu.edu/subjects/07/07_01.amc) | 124–256 |
| Run | [09.asf](https://mocap.cs.cmu.edu/subjects/09/09.asf) | [09_01.amc](https://mocap.cs.cmu.edu/subjects/09/09_01.amc) | 42–130 |

The animation uses measured cadence and arm swing. A two-link solver produces the leg angles from authored foot paths. Idle, jump, cheer and bow were keyed directly. The build [instructions](../docs/verification.md) describe how to regenerate and check the examples.

## The review scenes

The player inserts one defect into a temporary copy of the running rig for each round. The checks locate a displaced near glove at frame 17, a helmet snap at frame 11 and a foot slide at frame 4. Peak measurements appear under each example. Pausing enables frame stepping through the actual run cycle. The exported rigs use the clean keys.

The example demonstrates the process and retains the original failed checks for testing. A new review in a user's project still starts with pending visual observations.
