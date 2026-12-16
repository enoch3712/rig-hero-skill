# Rig Hero examples

Relay is an original track courier. The editable project contains six base movements, an extra magic gesture and an independent rigid-region player. A guest case study of a game rig is available as footage only.

[Watch the walkthrough](relay.mp4) · [Full HD](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/Rig-Hero-Relay.mp4) · [Download all GIFs](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/Rig-Hero-GIFs.zip) · [Open the motion lab instructions](../skills/rig-hero/references/demo.md)

## Individual videos

| Chapter | GIF | Full HD MP4 |
|---|---|---|
| Shared movement | [6 seconds](steps/01-motion.gif) | [Motion](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/01-motion.mp4) |
| Bone overlay | [6 seconds](steps/02-rig.gif) | [Mannequin](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/02-rig.mp4) |
| Capture to keyframes | [4 seconds](steps/03-timing.gif) | [Timing](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/03-timing.mp4) |
| Nine removable pieces | [7 seconds](steps/04-armor.gif) | [Armor](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/04-armor.mp4) |
| Reference and result | [5 seconds](steps/05-style.gif) | [Style](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/05-style.mp4) |
| Three planted failures | [9 seconds](steps/06-review.gif) | [Review](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/06-review.mp4) |
| Six loops | [7 seconds](steps/07-moves.gif) | [All moves](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/07-moves.mp4) |
| Source image to skeleton | [6 seconds](steps/08-build.gif) | [Build](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/08-build.mp4) |
| Veo video to a new gesture | [8 seconds](steps/09-magic.gif) | [Magic](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/09-magic.mp4) |
| Front hand swap | [8.8 seconds](steps/10-weapons.gif) | [Swap wands](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/10-weapons.mp4) |
| Eight-legged creature rig | [9.9 seconds](steps/11-spider.gif) | [Venom Spider](https://github.com/enoch3712/rig-hero-skill/releases/download/v2.0.1/11-spider.mp4) |

The walkthrough combines the ten Relay chapters in story order. The Venom Spider recording shows the game's original rig through idle, walk, bite, hurt, thrown and death. The left panel connects selected game joints. The right shows the rendered animation. [View the separate footage notice](NOTICE.md).

## Artwork

All five source images were generated for this example with Google Flow, Nano Banana 3, at 2K. The motion studies start from separate parts. The full-body picture sets the design. The CLI's [single-master workflow](../skills/rig-hero/references/rig.md) is another way to create a rig.

| Source | Attached reference | Prompt |
|---|---|---|
| [Helmet study](source/helmet.jpg) | Text only | [Helmet](source/helmet.txt) |
| [Courier](source/courier.jpg) | Helmet study | [Full-body design](source/courier.txt) |
| [Armor components](source/armor.jpg) | Courier | [Separated regions](source/armor.txt) |
| [Wooden mannequin](source/mannequin.jpg) | Armor components | [Joint studies](source/mannequin.txt) |
| [Two wand designs, palm and light](source/props.jpg) | Courier | [Accessory sheet](source/props.txt) |

To reproduce the style measurement from the checkout, use a fresh local project.

```sh
HERO=skills/rig-hero/scripts/hero.mjs
node "$HERO" init --project .relay-check --scope plugin --yes
node "$HERO" ref add helmet examples/source/helmet.jpg --role style --project .relay-check
node "$HERO" compare examples/source/courier.jpg --refs helmet --crop 548,154,580,580 --project .relay-check
```

The [saved comparison](../skills/rig-hero/assets/demo/comparison.json) uses the original files. Playback includes smaller copies. The score is a visual heuristic. It does not certify style or identity.

## Veo study

Google Flow generated this [eight-second original](../skills/rig-hero/assets/demo/gesture.mp4) with Veo 3.1 Lite from the courier portrait. The [prompt](source/gesture.txt) includes the duration correction. The clip has 192 frames at 24 fps and a 720 × 1280 raster. The player trims the top and bottom bars from the display copies. The guide uses the untrimmed source.

The [guide](../skills/rig-hero/assets/demo/gesture.json) records selected shoulder, elbow, wrist and glove landmarks. At frame 30 the glove is against the chest. At 56 the palm is open. The light appears around 62, shines over the palm at 78 and disappears by 126. The arm is down by 144. Frame 192 is a duplicate pose for the eight-second loop boundary. The last source frame is 191.

The agent chose the marks and the supporting torso, head, scarf and far-arm curves. The CLI calculated the three near-arm rotation tracks. Two drawings from the accessory sheet supply the open hand and star. The original six clips stay intact. [Rebuild the transfer](../skills/rig-hero/references/reference-video.md).

## Motion data

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. The [CMU Graphics Lab FAQ](https://mocap.cs.cmu.edu/faqs.php) permits copying, modifying and redistributing motion capture data.

The [projection script](../scripts/project-mocap.mjs) samples the following spans at 120 Hz, starting at frame zero and excluding the final index. It produces a compact side view sampled at 30 Hz. The [timing film](../skills/rig-hero/assets/demo/reference-run.mp4) plays three projected run cycles in 2.2 seconds. It contains no live-action footage.

| Motion | Subject | Capture | Frames |
|---|---|---|---|
| Walk | [07.asf](https://mocap.cs.cmu.edu/subjects/07/07.asf) | [07_01.amc](https://mocap.cs.cmu.edu/subjects/07/07_01.amc) | 124–256 |
| Run | [09.asf](https://mocap.cs.cmu.edu/subjects/09/09.asf) | [09_01.amc](https://mocap.cs.cmu.edu/subjects/09/09_01.amc) | 42–130 |

The animation uses measured cadence and arm swing. A two-link solver produces the leg angles from authored foot paths. The portrait places the near boot slightly lower and to the left of the far boot. Each leg follows its own ground line. Idle, jump, cheer and bow were keyed directly. The build [instructions](../docs/verification.md) describe how to regenerate and check the examples.

## The review scenes

The player inserts one defect into a temporary copy of the running rig for each round. The checks locate a displaced near glove at frame 17, a helmet snap at frame 11 and a foot slide at frame 4. Peak measurements appear under each example. Pausing enables frame stepping through the actual run cycle. The exported rigs use the clean keys.

The example demonstrates the process and retains the original failed checks for testing. A new review in a user's project still starts with pending visual observations.
