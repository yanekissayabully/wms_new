#!/usr/bin/env bash
# Turns the source clips in _source/ into scroll-scrub frame sequences:
#   public/seq/<name>/d/0001.webp  (desktop, 16:9)
#   public/seq/<name>/m/0001.webp  (mobile, 9:16 centre crop)
# Usage: bash scripts/build-frames.sh [name ...]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/_source"
OUT="$ROOT/public/seq"

DW=1440; DH=810       # desktop frame size
MW=540;  MH=960       # mobile frame size
Q_D=${Q_D:-56}; Q_M=${Q_M:-56}  # webp quality (override via env)

# Shared "broadcast film" grade: deeper blacks, slightly muted colour.
FILM="eq=contrast=1.12:brightness=-0.035:saturation=0.88,curves=all='0/0 0.18/0.12 0.5/0.5 0.85/0.9 1/0.97'"

# name | file | start | duration | sample fps | mobile centre (0..1) | extra pre-filter | q desktop | q mobile
# ~145 frames per clip: enough for smooth scrubbing (the site also blends between frames).
CLIPS=(
  "stadium|stadium.mp4|0|10.4|8|0.5||38|44"
  "basketball|basketball.mp4|0|9.8|15|0.52|curves=all='0/0 0.3/0.1 0.5/0.33 0.75/0.72 1/1',eq=saturation=1.25,colorbalance=rs=0.05:bs=-0.05:rm=0.04:bm=-0.03,vignette=PI/5.5||"
  "football|football.mp4|0|10.4|14|0.74|||"
  "tennis|tennis.mp4|6|13.6|11|0.47|||"
  "rugby|rugby.mp4|0|10.4|14|0.66|KEY||"
  "esports|esports.mp4|4|12|12|0.42|curves=all='0/0 0.3/0.08 0.55/0.38 0.8/0.78 1/1',eq=saturation=0.55,colorbalance=rs=-0.12:gs=0.02:bs=0.14:rm=-0.06:bm=0.08:rh=0.04:bh=0.02,vignette=PI/4.5||"
)

want=("$@")
for row in "${CLIPS[@]}"; do
  IFS='|' read -r name file ss dur fps cx pre qd qm <<<"$row"
  qd=${qd:-$Q_D}; qm=${qm:-$Q_M}
  if [ ${#want[@]} -gt 0 ] && [[ ! " ${want[*]} " =~ " $name " ]]; then continue; fi
  echo ">> $name"
  rm -rf "$OUT/$name"; mkdir -p "$OUT/$name/d" "$OUT/$name/m"

  if [ "$pre" = "KEY" ]; then
    # Green screen -> pure black stage with a soft floor glow.
    base="[0:v]trim=start=$ss:duration=$dur,setpts=PTS-STARTPTS,fps=$fps,chromakey=color=0x20FF10:similarity=0.2:blend=0.08,despill=type=green:mix=0.6:expand=0.1[fg];color=c=0x0b0b0c:s=1920x1080:r=$fps:d=$dur[bg];[bg][fg]overlay=shortest=1,format=yuv420p,eq=contrast=1.08:saturation=0.85"
  else
    p="${pre:+$pre,}"
    base="[0:v]trim=start=$ss:duration=$dur,setpts=PTS-STARTPTS,fps=$fps,${p}format=yuv420p"
  fi

  ffmpeg -y -loglevel error -i "$SRC/$file" -filter_complex \
    "$base,$FILM,split=2[a][b];\
[a]scale=$DW:$DH:flags=lanczos[d];\
[b]crop=w='ih*9/16':h=ih:x='max(0,min(iw-ow,iw*$cx-ow/2))':y=0,scale=$MW:$MH:flags=lanczos[m]" \
    -map "[d]" -c:v libwebp -quality $qd -compression_level 5 "$OUT/$name/d/%04d.webp" \
    -map "[m]" -c:v libwebp -quality $qm -compression_level 5 "$OUT/$name/m/%04d.webp"

  nd=$(ls "$OUT/$name/d" | wc -l); sd=$(du -sh "$OUT/$name/d" | cut -f1); sm=$(du -sh "$OUT/$name/m" | cut -f1)
  echo "   $nd frames  desktop $sd  mobile $sm"
done

# Manifest read by the site: frame counts per sequence.
{
  echo "{"; first=1
  for dir in "$OUT"/*/; do
    n=$(basename "$dir"); [ -d "$dir/d" ] || continue
    c=$(ls "$dir/d" | wc -l | tr -d ' ')
    [ $first -eq 1 ] && first=0 || echo ","
    printf '  "%s": %s' "$n" "$c"
  done
  echo; echo "}"
} > "$OUT/manifest.json"
echo "manifest: $(tr -d '\n ' < "$OUT/manifest.json")"
