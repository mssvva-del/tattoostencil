"""What Maestro cannot do: exported PDF size, screen kept on while tracing, two-finger zoom/turn on the real touch screen."""
import os, re, subprocess as sp, time
APP = 'com.prisra.tattoostencil'
sh = lambda c: sp.run(['adb', 'shell', c], capture_output=True, text=True).stdout
shot = lambda n: open(f'out/{n}.png', 'wb').write(sp.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout)
os.makedirs('out/files', exist_ok=True)
for f in sh(f'ls /data/data/{APP}/cache/stencil-*').split():
    sp.run(['adb', 'pull', f, 'out/files/'], capture_output=True)
print('exports', os.listdir('out/files'))
print('keep screen on:', 'KEEP_SCREEN_ON' in sh('dumpsys window windows'))
w, h = map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1])
dev = None; cur = None; mx = {}
for l in sh('getevent -pl').splitlines():
    m = re.match(r'add device \d+: (\S+)', l)
    if m: cur = m[1]
    m = re.search(r'ABS_MT_POSITION_([XY]).*max (\d+)', l)
    if m: mx.setdefault(cur, {})[m[1]] = int(m[2])
print('touch devices', len(mx), 'screen', w, h)
def pinch(dev, a, b, n=12):
    X, Y = mx[dev]['X'], mx[dev]['Y']; c = []
    e = lambda t, k, v: c.append(f'sendevent {dev} {t} {k} {v}')
    for i in range(n + 1):
        for s in (0, 1):
            x = (a[s][0] + (b[s][0] - a[s][0]) * i / n) * X; y = (a[s][1] + (b[s][1] - a[s][1]) * i / n) * Y
            e(3, 47, s)
            if i == 0: e(3, 57, 100 + s)
            e(3, 53, int(x)); e(3, 54, int(y)); e(3, 58, 50)
        if i == 0: e(1, 330, 1)
        e(0, 0, 0)
    for s in (0, 1): e(3, 47, s); e(3, 57, -1)
    e(1, 330, 0); e(0, 0, 0)
    sh('; '.join(c))
shot('pinch-0')
for d in sorted(mx, key=lambda d: int(re.sub(r'\D', '', d))):
    before = sp.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout
    pinch(d, [(.45, .45), (.55, .5)], [(.25, .35), (.75, .6)]); time.sleep(1)
    print('pinch via', d)
    shot('pinch-1'); break
d = min(mx, key=lambda d: int(re.sub(r'\D', '', d)))
pinch(d, [(.35, .45), (.65, .45)], [(.5, .33), (.5, .57)]); time.sleep(1); shot('pinch-2')
sh('input keyevent 26'); time.sleep(2); sh('input keyevent 26'); time.sleep(1); sh('input keyevent 82'); time.sleep(3); shot('after-sleep')
