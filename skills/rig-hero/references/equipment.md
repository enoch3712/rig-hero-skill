# Equip armor and cosmetic accessories

Use `hero demo` for a working [example](demo.md). Its `loadout.json` swaps the wooden drawings for armor on the same bones and adds a scarf. For a subset, open `index.html`, choose **Armor**, toggle individual pieces, then select **Save loadout**. Place the resulting file inside the example directory. It includes both sides for paired pieces and the extra seam check when the scarf is selected.

```sh
hero equip dummy --loadout relay-loadout.json --name custom
hero preview custom --clip run --mp4
```

## Swap the cosmetic weapon slot

In **Weapons**, choose **Empty**, **Star wand** or **Crescent wand**. The saved loadout includes the current armor selection. Toggle **Bones** for the gold anchor. Use the two prepared files to compare the same clip in separate revisions.

```sh
hero ref list --role weapon
hero equip dummy --loadout star-loadout.json --name star
hero equip dummy --loadout moon-loadout.json --name moon
hero preview star --clip jump --mp4
hero preview moon --clip bow --mp4
```

Both decorative drawings occupy one slot on `near-hand`. The slot is drawn above `near-forearm` and below the glove. Select a different card to replace the drawing at the current frame. The animation clock and the keys stay unchanged.

The loadout checks the wrist anchor and the overlap with the foreground hand. It also checks clearance from the head, both boots and the scarf when present. Test the upswing of the run and the highest point of the cheer. A prop can follow the correct joint and still cover the face.

## Make your own loadout

Prepare a separate transparent PNG per part in rig pixels. Use approved art you can reuse. A costume study is useful for design, but needs separate joint-ready parts before it can move. Include material under the elbow and behind the knee for the largest bend. Bank the pieces and verify them.

```sh
hero ref add left-glove art/glove.png --role part --rights owned
hero ref add shoulder-shell art/shoulder.png --role outfit --rights owned
hero ref verify
```

In this example `hand`, `wrist`, `upper-arm` and `arm` are names from the user's rig. Replace them with measured slots and bones.

```json
{
  "items": [
    { "name": "hand", "replace": true, "ref": "left-glove", "bone": "wrist", "x": 4, "y": -17 },
    { "name": "shoulder-plate", "above": "arm", "ref": "shoulder-shell", "bone": "upper-arm", "x": 3, "y": -10, "rotation": 8 }
  ],
  "review": {
    "pins": [
      { "slot": "hand", "point": [-4, 17], "target": "wrist", "to": [0, 0], "tolerance": 2 }
    ],
    "seams": [
      { "a": "shoulder-plate", "b": "arm", "bone": "upper-arm", "radius": 32 }
    ]
  }
}
```

- The bank entry must be an owned or licensed transparent PNG with role `part`, `outfit`, `prop` or `weapon`. A shared drawing can be used in several distinct slots.
- `replace: true` substitutes the named slot's drawing while keeping its draw position and tint. This avoids a bare hand showing through a glove. For a separate overlay give a unique name and `above`, the slot immediately behind it. Items apply in order. A later overlay can sit above an earlier one.
- `x` and `y` locate the image center relative to the bone at its own local orientation. Use positive Y up and counterclockwise `rotation` in degrees. Rotation defaults to zero. A 60 × 80 part whose socket is 25 px from its left edge and 12 px from its top has center `[5, -28]` when unrotated.
- A loadout can append pins, seams and separation pairs or specify a new frame for all poses. Keep the base rig's other [review rules](review.md). If a cloth tail needs its own swing, key that bone on the base first.

```sh
hero equip courier --loadout armor.json --name courier-armored
hero preview courier-armored --clip walk --mp4
hero review courier-armored
```

Each equipped version is a separate Spine 4.2 bundle with matching animation keys. This command applies one loadout to every clip. Use the original rig to remove it or create a different version. The browser demo toggles parts live. Runtime switching in your game depends on its skin or slot implementation.

Compare matching frames with and without equipment. Review the render at normal size and in detail. A perfect reconstruction of the unarmored master says nothing about the fit of a new plate.
