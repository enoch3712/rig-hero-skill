#!/bin/sh
# Usage: sh scripts/encode-examples.sh FOLDER_WITH_MOVIES
# The full-resolution movies are also available as release assets.
set -eu
src=$1
dest=examples
mkdir -p "$dest/steps"
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
clip_gif() {
  file=$1
  fps=$2
  width=$3
  filter=$4
  ffmpeg -nostdin -v error -threads 2 -filter_complex_threads 2 -i "$src/$file.mp4" \
    -filter_complex "[0:v]$filter fps=$fps,scale=$width:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full:max_colors=176[p];[b][p]paletteuse=dither=none:diff_mode=rectangle" \
    -threads 1 -loop 0 -y "$temp/$file.gif"
  gifsicle -O3 --lossy=32 "$temp/$file.gif" -o "$dest/steps/$file.gif"
  du -h "$dest/steps/$file.gif"
}
clip_gif 01-motion 15 800 ''
clip_gif 02-rig 15 720 ''
clip_gif 03-timing 15 720 ''
clip_gif 04-armor 15 720 ''
clip_gif 05-style 12 768 ''
clip_gif 06-review 15 768 ''
clip_gif 07-moves 15 800 ''
clip_gif 08-build 15 800 ''
clip_gif 09-magic 15 800 ''
clip_gif 10-weapons 15 800 ''
# Optional separate guest capture. The private game source is not required.
if [ -f "$src/11-spider.mp4" ]; then clip_gif 11-spider 15 820 ''; fi
ffmpeg -nostdin -v error -threads 2 -filter_threads 1 -i "$src/relay.mp4" -vf 'scale=1280:720:flags=lanczos' \
  -c:v libx264 -preset medium -threads 2 -an -crf 19 -movflags +faststart -y "$dest/relay.mp4"
cp "$src/reference-run.mp4" skills/rig-hero/assets/demo/reference-run.mp4
