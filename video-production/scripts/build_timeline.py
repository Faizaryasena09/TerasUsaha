import json
meta=json.load(open('assets/audio/voice-meta.json',encoding='utf-8'))
extra = {
  's01': (0.8, 1.2),
  's02': (0.4, 1.0),
  's03': (0.4, 1.2),
  's04': (0.4, 1.2),
  's05': (0.4, 1.5),
  's06': (0.4, 1.5),
  's07': (0.4, 1.2),
  's08': (0.6, 1.6),
}
scenes=[]
cursor=0
fps=30
for m in meta:
    b,a=extra[m['id']]
    dur=m['duration']+b+a
    start=cursor
    dur_frames=round(dur*fps)
    audio_start=start+round(b*fps)
    scenes.append({'id':m['id'],'startFrame':start,'durationFrames':dur_frames,'audioFile':f"assets/audio/{m['id']}.mp3",'audioStartFrame':audio_start,'voDuration':m['duration']})
    cursor+=dur_frames
    print(m['id'], 'vo=',round(m['duration'],2), 'scene=',round(dur,2), 'frames=',dur_frames)
print('TOTAL frames=',cursor,'seconds=',round(cursor/30,2))
open('assets/audio/timeline-computed.json','w',encoding='utf-8').write(json.dumps({'fps':30,'width':1920,'height':1080,'totalFrames':cursor,'scenes':scenes},ensure_ascii=False,indent=2))
