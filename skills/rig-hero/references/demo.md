# Relay · Motion lab

Open `index.html` in a modern browser for offline playback. The mannequin and the armored courier share a 17-bone skeleton with six base movements. A third revision adds a magic gesture. The player reads the same linear keys as the exported Spine 4.2 files. No credentials, uploads or model calls are involved.

## Controls

Use Play or Pause, drag the timeline, or select 0.25×, 0.5×, 1× or 1.5×. Use Space to play when the stage has focus and the left and right arrows to step. The player respects reduced motion.

- **Motion** shows Idle, Walk, Run, Jump, Cheer and Bow. Use Bones to inspect the joints and Armor to compare both looks at the same instant.
- **Build** follows the portrait through Source, Joints, Fit, Skeleton and Walk. The portrait sets the design. Separate drawings fill in hidden surfaces. Choose a stage to pause on it.
- **Timing** shows the projected capture and the keyed mannequin. Walk spans 66 frames at 60 fps. Run spans 44 frames at 60 fps. The arm swing and cadence come from capture. The leg solver keeps the model's proportions and locks the feet to a moving floor.
- **Armor** lets you toggle each of nine drawings. The thigh, shin, boot, shoulder, bracer and glove each serve two sides. There is also a chest piece, a scarf and a helmet. Use Remove all or Equip all for a complete change. **Save loadout** downloads the selected pieces as `relay-loadout.json`. The file refers to the bank inside the demo project.
- **Weapons** opens with the star wand in the foreground hand. Choose either card to switch in place, even on a paused frame. **Empty** clears the hand. **Bones** marks the hand anchor in gold. **Save loadout** includes the selected armor. The review checks glove contact and clearance from the head, scarf and feet.
- **Magic** pairs the original Veo 3.1 Lite footage with the new Spine clip. Rest, Gather, Open palm, Starlight and Release jump to selected beats. Bones shows the measured chain in the source and the target skeleton. Arrow keys move one 24 fps source frame at a time. The rig uses a 60 fps authoring rate.
- **Style** compares a helmet reference with the matching crop of an original character study. Google Flow generated both 2K studies using Nano Banana 3. The helmet was attached for the full-body image. Style similarity is 75.21%. Evidence confidence is 75/100. Compare the fins, visor and ear disc by eye. The measurements cover palette and detail.
- **Review** shows three deliberate mistakes on a temporary copy. Check the displaced glove in round 1, the helmet snap in round 2 and the sliding foot in round 3. Playback holds at the worst frame. Pause to scrub the actual run cycle. The corrected rig is on the right.

## Work with the example

Create an isolated example directory with `npx --yes github:enoch3712/rig-hero-skill#v2.0.1 demo`. It includes a local sample configuration and a bank of armor, accessories and the casting reference. No harness settings are changed. Open the hidden `.rig-hero/rigs` folder for the `dummy`, `relay` and `magic` bundles. Each includes `rig.json`, `rig.atlas`, `images/`, `clips.json`, review rules and an integrity record. The demo starts from separate parts, so a single-painting registration comparison does not apply.

Run the installed CLI from the new example directory. In these commands, `hero` means `node "<path to rig-hero>/scripts/hero.mjs"`. Media operations require FFmpeg and ffprobe.

```sh
hero preview dummy --clip run --mp4
hero equip dummy --loadout loadout.json --name trial
hero preview trial --clip run --mp4
hero review trial
hero equip dummy --loadout star-loadout.json --name star
hero equip dummy --loadout moon-loadout.json --name moon
hero transfer relay --ref casting --guide magic-guide.json --name measured-magic
hero preview measured-magic --clip magic --mp4
hero ref add stride reference-run.mp4 --role motion
hero retime dummy --clip run --ref stride --from 0 --to 0.733333 --name measured
```

To try a saved selection, copy `relay-loadout.json` into the example directory and run `hero equip dummy --loadout relay-loadout.json --name custom`. Inspect `hero preview custom --clip jump --mp4`. You can also edit a copy of `loadout.json` directly. Include the scarf seam only when the scarf is present. Keep the scarf and wand separation check only when both slots are present. The player shows the original demonstration. Use `preview` for your own revisions. `reference-magic.mp4` is the full eight-second source of the marked gesture. `reference-run.mp4` shows three cycles in 2.2 seconds. Its first cycle reproduces the authored cadence. Check the result in your target engine and review each clip before handoff.

## Sources

- The helmet, character study, mannequin, armor and accessory sheets are original demonstration art from Google Flow. The five source images, video, generation prompts and motion preparation scripts are in the [Rig Hero repository](https://github.com/enoch3712/rig-hero-skill).
- The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. The side views use the CMU Graphics Lab sequences 07_01 and 09_01. See [the data terms](https://mocap.cs.cmu.edu/faqs.php).
- Rig Hero is independent of Esoteric Software. The example uses its own rigid-region player. No Spine runtime is bundled.
