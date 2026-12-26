#!/usr/bin/env bash
set -euo pipefail
FILE="output/final_video.mp4"
SRT="output/final_video.srt"
if [ ! -f "$FILE" ]; then echo "Missing $FILE"; exit 1; fi
if [ ! -f "$SRT" ]; then echo "Missing $SRT"; exit 1; fi
ffprobe -v error -show_entries format=duration,size,bit_rate -show_entries stream=codec_name,width,height,r_frame_rate,avg_frame_rate -of default "$FILE"
echo "---"
ffmpeg -v error -sseof -2 -i "$FILE" -frames:v 1 -update 1 -y output/check_last.jpg
echo "Validation complete"
