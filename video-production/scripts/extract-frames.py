import subprocess, os
os.makedirs('public/assets/images', exist_ok=True)
src = '../output-demo/demo-terasusaha.mp4'
times = ['00:00:02','00:00:10','00:00:20','00:00:30','00:00:40','00:00:50','00:01:00','00:01:10']
for i,t in enumerate(times,1):
    out = f'public/assets/images/frame_{i:02d}.jpg'
    subprocess.run(['ffmpeg','-y','-ss',t,'-i',src,'-frames:v','1','-q:v','2',out], check=False)
print('frames extracted')
