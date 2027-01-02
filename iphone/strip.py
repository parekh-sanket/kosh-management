# What was on the screen after the tap: a strip of pictures, 10 each second, and when it was black, the opening picture or the app.
import os, subprocess, sys
out, n = os.environ['OUT'], sys.argv[1]
try:
    start = float(open(f'{out}/{n}.start').read()); mark = [float(l.split()[0]) for l in open(f'{out}/marks.txt') if l.split()[1] == n][-1]
except Exception as e: print(n, 'nothing', e); sys.exit()
at = max(mark - start - .3, 0)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{out}/{n}.mov', '-vf', f'fps=20,trim=start={at},setpts=PTS-STARTPTS,scale=118:-1,tile=20x6:padding=3:color=red', '-frames:v', '1', f'{out}/strip-{n}.png'])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{out}/{n}.mov', '-vf', f'fps=20,trim=start={at},setpts=PTS-STARTPTS,scale=60:130,format=gray', '-t', '7', '-f', 'rawvideo', '-'], capture_output=True).stdout
size = 60 * 130; line = ''
for i in range(len(raw) // size):
    f = raw[i * size:(i + 1) * size]; line += f' {sum(v > 40 for v in f) * 100 // size}'
print(n, f'bright part in % every 0.05 s, the tap is asked at {mark - start - at:.2f} s:', line)
