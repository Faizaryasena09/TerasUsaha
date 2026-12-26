import json, subprocess

d = json.load(open('assets/audio/timeline-computed.json'))
fps = 30
scenes = d['scenes']
total = d['totalFrames'] / fps
inputs = []
filters = []
idx = 0
mix = []


def add(sound, delay_ms, vol=1.0, fade_in=0.01, fade_out=0.08):
    global idx
    inputs.extend(['-i', f'public/assets/audio/sfx/{sound}'])
    lbl = f's{idx}'
    # short per-sound envelope so it feels clean
    filters.append(
        f"[{idx}:a]adelay={delay_ms}|{delay_ms},afade=t=in:st=0:d={fade_in},afade=t=out:st=0.05:d={fade_out},volume={vol}[{lbl}]"
    )
    idx += 1
    mix.append(lbl)


# Opening impact
add('impact.wav', 0, 0.70, 0.01, 0.25)

# Scene transitions
for i, s in enumerate(scenes):
    ms = int(s['startFrame'] / fps * 1000)
    if i > 0:
        add('whoosh.wav', ms, 0.48, 0.005, 0.20)
    # midpoint accent
    mid_ms = int((s['startFrame'] + s['durationFrames'] * 0.45) / fps * 1000)
    add('pop.wav', mid_ms, 0.22, 0.005, 0.10)
    # late accent
    late_ms = int((s['startFrame'] + s['durationFrames'] * 0.78) / fps * 1000)
    add('pop.wav', late_ms, 0.14, 0.005, 0.10)

# Buyer (s05) - 6 segments
s05 = scenes[4]['startFrame']
seg5 = 2330 // 6
for k in range(1, 6):
    ms = int((s05 + seg5 * k) / fps * 1000)
    add('whoosh.wav', ms, 0.28, 0.005, 0.18)
    add('click.wav', ms + 120, 0.18, 0.003, 0.06)

# Seller (s06) - 5 segments
s06 = scenes[5]['startFrame']
seg6 = 1988 // 5
for k in range(1, 5):
    ms = int((s06 + seg6 * k) / fps * 1000)
    add('whoosh.wav', ms, 0.28, 0.005, 0.18)
    add('click.wav', ms + 120, 0.18, 0.003, 0.06)

# Overview (s04) - 2 parts
s04 = scenes[3]['startFrame']
add('whoosh.wav', int((s04 + scenes[3]['durationFrames'] // 2) / fps * 1000), 0.24, 0.005, 0.18)

# Admin/value (s07) - 2 parts
s07 = scenes[6]['startFrame']
add('whoosh.wav', int((s07 + scenes[6]['durationFrames'] // 2) / fps * 1000), 0.26, 0.005, 0.18)

# Interaction clicks (synced with cursor)
add('click.wav', int(3726 / fps * 1000), 0.55, 0.003, 0.06)
add('click.wav', int(6555 / fps * 1000), 0.55, 0.003, 0.06)

# Extra active clicks around key moments
for ms in [int((s05 + seg5 * 2 + 44) / fps * 1000), int((s05 + seg5 * 4 + 30) / fps * 1000), int((s06 + seg6 * 1 + 30) / fps * 1000)]:
    add('click.wav', ms, 0.28, 0.003, 0.06)

# Soft intro rises before major scenes
for scene_index in [2, 4, 5, 6, 7]:
    st = scenes[scene_index]['startFrame'] / fps
    ms = int(max(0, st - 0.35) * 1000)
    add('impact.wav', ms, 0.12, 0.08, 0.30)

# Closing soft impact
add('impact.wav', int(scenes[7]['startFrame'] / fps * 1000) + 200, 0.30, 0.02, 0.35)

filter_str = ';'.join(filters) + (
    f";{''.join('['+m+']' for m in mix)}amix=inputs={len(mix)}:normalize=0:duration=longest,"
    f"afade=t=in:st=0:d=0.5,afade=t=out:st={total-1.5:.2f}:d=1.5,apad=whole_dur={total:.3f},alimiter=limit=0.98,volume=1.6[out]"
)

cmd = ['ffmpeg', '-y'] + inputs + ['-filter_complex', filter_str, '-map', '[out]', '-t', str(total), '-ar', '48000', '-ac', '2', 'output/sfx_full.wav']
print('inputs', len(mix))
r = subprocess.run(cmd, capture_output=True, text=True)
print('rc', r.returncode)
if r.returncode != 0:
    print(r.stderr[-1200:])
else:
    subprocess.run(['ffmpeg', '-y', '-i', 'output/sfx_full.wav', '-c:a', 'aac', '-b:a', '192k', 'output/sfx_full.m4a'], capture_output=True)
    subprocess.run(['ffmpeg', '-y', '-i', 'output/sfx_full.wav', '-c:a', 'libmp3lame', '-b:a', '192k', 'output/sfx_full.mp3'], capture_output=True)
    print('ok')
