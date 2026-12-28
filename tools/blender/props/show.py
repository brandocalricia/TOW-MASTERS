# Big scenery for each map's showpiece. x = sideways from the boat's line, y = metres past the middle of the zone; the game bends it
# along the river. Nothing solid may enter |x| < 14.6 below 14 m, except above the rider's reach.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from redrock_pal import B
import bpy
def slab(m, fn, nu, nv, layer, tint, paint=None, flip=False, **k): m.add(surf((lambda u, v: fn(1 - u, v)) if flip else fn, nu, nv), layer, tint, paint=paint, jit=0, **k)
def check(m):
    bad = sum(1 for v in m.bm.verts if abs(v.co.x) < 14.6 and .2 < v.co.z < 13.5); print('CLEAR' if not bad else f'BLOCKED {bad}', m.name, flush=True)
def pine():
    P = Pack('show_pine.bin'); R.seed(3); m = Model('cliff')
    for s in (-1, 1):
        def f(u, v, s=s):  # u: waterline up over the brow and back, v: along
            y = -46 + 92 * v; e = math.exp(-((y - 8) / 27) ** 4); top = (5 + 15 * e) * (1 + .2 * fbm((y * .06, s, 0), 1, 3, 4)); base = 16.4 + 10 * (1 - e) + 1.6 * fbm((y * .12, s * 3, 1), 1, 3, 2)
            if u < .6: t = u / .6; z = -4 + (top + 4) * t; x = base + 3.4 * t ** 1.4
            else: t = (u - .6) / .4; z = top + 3 * math.sin(t * 2) - 10 * t * t * (1 - .5 * e); x = base + 3.4 + 26 * t
            p = Vector((x, y, z)); n = fbm(p, .16, 4, s + 5); led = math.floor(z * .42 + n * 1.2); p.x += 1.7 * n3((led * 7, y * .11, s), 1) + 1.1 * n + .5 * abs(fbm(p, .55, 3, 2)); p.z += .8 * fbm(p, .3, 3, 8) * (u > .2); p.x = max(p.x, 15.6)
            p.z = (p.z + 5) * (1 - smooth(.72, 1, (u - .6) / .4)) * (1 - smooth(.9, 1, abs(y) / 46)) - 5
            return (s * p.x, p.y, p.z)
        slab(m, f, 64, 110, 'rock', (.2, .19, .175), flip=s < 0)
        for k in range(16): y = R.uniform(-38, 44); m.add(rock(k + s * 40, R.uniform(.8, 2.2), R.uniform(.8, 2), R.uniform(.7, 1.6), 3, 14, .74), 'rock', (.22, .21, .19), at=(s * R.uniform(17, 20), y, R.uniform(-.3, .2)))
    arch = [(-24, 17, 12), (-18, 16.5, 17), (-10, 17, 19.6), (0, 17.6, 20.4), (10, 17, 19.8), (18, 16.4, 17.2), (24, 17, 12)]
    bm = tube(arch, lambda t: 2.7 + 1.6 * abs(t - .5), 40, True, .32, .32, 5)
    for v in bm.verts: v.co.z = v.co.z if v.co.z < 21 else 21 + (v.co.z - 21) * .4
    m.add(bm, 'rock', (.2, .19, .175), jit=0); 
    for k in range(9): x = -12 + k * 3; m.add(rock(k + 90, 1.2, 1.0, .9, 3, 12, .7), 'rock', (.21, .2, .18), at=(x, 17 + R.uniform(-2, 2), 15.8 + 3.4 * (1 - (x / 22) ** 2)))
    moss(m, 1.2, 60, (.075, .115, .03), 1.15, 2, .22); waterline(m, .4, (.03, .035, .025), 1.1, .85); check(m); P.add(m, (1,), tri=True, ao=7)
    m = Model('timber')  # old mill flume on the arch
    for k in range(18): x = -15 + k * 1.7; z = 23.2 + .25 * math.sin(k); m.add(plank(.22, 1.7, .08, .03, 3), 'wood', GREY, m=T(x, 18.4, z) @ Rot(z=pi / 2)); m.add(plank(.22, 1.7, .08, .03, 3), 'wood', GREY, m=T(x, 17.1, z) @ Rot(z=pi / 2)); m.add(plank(1.3, 1.7, .07, .03, 3), 'wood', DARK, m=T(x, 17.75, z - .3) @ Rot(z=pi / 2)); (k % 3 == 0) and [m.add(tube([(x, yy, z - 3), (x, yy, z + .5)], .1, 8), 'wood', DARK) for yy in (17, 18.5)]
    for s in (-1, 1): lantern(m, (s * 9, 17, 23.6), 5)
    P.add(m, (1,)); P.save()
def redrock():
    P = Pack('show_redrock.bin'); m = Model('slot'); col = strata(B, 5)
    big = lambda c: col(Vector((c.x * .25, c.y * .12, c.z * .33 + .06 * c.y * .3)))
    for s in (-1, 1):
        def f(u, v, s=s):
            y = -72 + 144 * v; e = abs(y) / 72; w0 = 15.4 + 10 * e ** 2.6 + 44 * smooth(.7, 1, e) ** 1.5; H = 40 * (1 - .22 * e ** 3) + 6 * smooth(.7, 1, e); t = min(u / .72, 1); z = -5 + (H + 5) * t
            wave = math.sin(y * .075 + s * 1.3 + z * .06) * 2.1 + math.sin(y * .16 + z * .13 + s) * 1.0; over = 11.2 * smooth(13, 38, z) * (1 - e ** 2) ; x = w0 + max(-.1, wave + 1.6) * (1 if z < 13 else .8) - over
            p = Vector((s * x, y, z)); b = z * .8 + fbm(p, .08, 3, 3) * 3; x += .42 * n3((math.floor(b) * 5.3, y * .05, s), 1) + .25 * ((b % 1) ** 3) + .8 * fbm(p, .11, 3, s) ; x = max(x, 15.0) if z < 14 else max(x, 3.2)
            if u > .72: q = (u - .72) / .28; x += 34 * q ** 1.2; z += 4 * math.sin(q * 3) + 1.6 * fbm((x * .2, y * .2, 0), 1, 3, 1)
            z = (z + 6) * (1 - smooth(.75, 1, (u - .72) / .28)) - 6
            return (s * x, y, z)
        slab(m, f, 96, 170, 'redrock', B[1], big, flip=s < 0)
        for k in range(12): m.add(rock(k + s * 30, R.uniform(.7, 1.7), R.uniform(.7, 1.6), R.uniform(.6, 1.3), 3, 14, .72), 'redrock', B[2], paint=big, at=(s * R.uniform(16, 18.5), R.uniform(-60, 60), 0), jit=0)
    for k, y in enumerate((-24, 9, 33)): m.add(rock(k + 3, 5.2, 3.8, 3.2, 5, 18, .72, .12), 'redrock', B[1], paint=big, at=((k - 1) * 1.2, y, 31 + k * 1.5), jit=0)  # chockstones wedged high up
    waterline(m, .5, (.12, .05, .03), 1.2, .8); check(m); P.add(m, (1,), tri=True, ao=9); P.save()
def smooth(a, b, x): t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)
def neon():
    P = Pack('show_neon.bin'); m = Model('bridge'); ST, CY, MA, AM = (.05, .075, .11), (.05, .8, 1), (1, .06, .5), (1, .5, .1); Z = 27
    for s in (-1, 1):
        for y in (-6.5, 6.5):
            for a, b, w in ((-8, 26, 3.0), (26, 72, 2.4)): m.add(box(w, w * .8, b - a, .25, 2), 'paintrust', ST, at=(s * 25, y, (a + b) / 2))
            for z in range(4, 72, 6): m.add(box(3.15 if z < 26 else 2.55, .1, .1, .02, 1), 'steel', (.2, .2, .22), at=(s * 25, y + (1.25 if y > 0 else -1.25), z))
            m.add(tube([(s * 23.4, y, 2), (s * 23.4, y, 25)], .09, 6), 'plain', CY, emis=.8, jit=0); m.add(box(5, 4.2, 5, .4, 3), 'stone', (.3, .3, .3), at=(s * 25, y, -1.2)); m.add(tube([(s * 25, y, 72), (s * 25, y, 77)], .12, 6), 'steel', IRON); m.add(ball(.5, 12, 8), 'plain', (1, .08, .05), at=(s * 25, y, 77), emis=1, jit=0)
        for z in (21, 46, 68): m.add(box(1.8, 11, 2.2, .2, 2), 'paintrust', ST, at=(s * 25, 0, z))
        for z0, z1 in ((29, 44), (49, 66)):
            for q in (-1, 1): m.add(tube([(s * 25, -5.2 * q, z0), (s * 25, 5.2 * q, z1)], .35, 8), 'paintrust', ST)
    for y in (-6.5, 6.5):
        main = [(x, y, 32 + 39 * (x / 25) ** 2 * .97) for x in [-25 + 50 * k / 40 for k in range(41)]]; m.add(tube(main, .42, 12), 'steel', (.3, .32, .35)); m.add(tube([Vector(p) + Vector((0, 0, .52)) for p in main], .06, 6), 'plain', MA, emis=.9, jit=0)
        for s in (-1, 1):
            side = [(s * (25 + 70 * k / 24), y, 71 - 44 * (k / 24) ** .8) for k in range(25)]; m.add(tube(side, .42, 10), 'steel', (.3, .32, .35)); m.add(tube([Vector(p) + Vector((0, 0, .52)) for p in side], .06, 6), 'plain', MA, emis=.9, jit=0)
            for k in range(2, 22, 2): p = side[k]; m.add(tube([p, (p[0], y, Z)], .06, 5), 'steel', (.35, .36, .38))
        for k in range(1, 40, 2): p = main[k]; m.add(tube([p, (p[0], y, Z)], .06, 5), 'steel', (.35, .36, .38))
        m.add(box(190, .5, 1.1, .08, 1), 'paintrust', ST, at=(0, y, Z)); m.add(box(190, .5, .7, .08, 1), 'paintrust', ST, at=(0, y, Z - 4.2)); m.add(tube([(x, y * 1.05, Z + .1) for x in range(-95, 96, 10)], .07, 6), 'plain', CY, emis=1, jit=0)
        for k in range(48): x = -94 + k * 4; m.add(tube([(x, y, Z - 4), (x + 2, y, Z - .4), (x + 4, y, Z - 4)], .17, 6), 'paintrust', ST)
    for s in (-1, 1):  # approach piers on the quay and the anchorages the cables run into
        for x in (50, 66, 82): [m.add(box(2.2, 2.2, 25, .2, 2), 'stone', (.3, .3, .31), at=(s * x, y, 10.2)) for y in (-5, 5)]; m.add(box(2.8, 13.4, 1.8, .2, 2), 'stone', (.3, .3, .31), at=(s * x, 0, 22)); m.add(tube([(s * x - s * 1.2, -5, 3), (s * x - s * 1.2, -5, 20)], .07, 6), 'plain', CY, emis=.7, jit=0)
        m.add(box(15, 17, 34, .5, 3), 'stone', (.27, .27, .28), at=(s * 100, 0, 14)); m.add(box(15.6, 17.6, 1.4, .3, 2), 'stone', (.33, .33, .34), at=(s * 100, 0, 31)); m.add(box(.2, 11, .3, .05, 1), 'plain', MA, at=(s * 92.4, 0, 29), emis=.9, jit=0)
    m.add(box(190, 13, .5, .05, 1), 'plain', (.05, .05, .055), at=(0, 0, Z + .2), rough=1.0)
    for k in range(48): x = -94 + k * 4; m.add(box(.35, 12.6, .7, .04, 1), 'paintrust', ST, at=(x, 0, Z - .4)); m.add(box(.25, 12.6, .3, .03, 1), 'paintrust', ST, at=(x, 0, Z - 4.1)); (k % 2 == 0) and m.add(box(.5, 1.4, .08, .02, 1), 'plain', AM, at=(x, 0, Z - .8), emis=.55, jit=0)
    for k in range(20): x = -90 + k * 9.4; y = R.choice((-3, 3)); m.add(box(4.2, 1.8, 1.3, .3, 2), 'plain', R.choice(((.1, .1, .12), (.4, .05, .04), (.5, .5, .5))), at=(x, y, Z + 1.2), rough=.3); m.add(box(.1, 1.4, .25, .03, 1), 'plain', (1, .9, .7), at=(x + 2.1 * (1 if y > 0 else -1), y, Z + 1.1), emis=1, jit=0); m.add(box(.1, 1.4, .2, .03, 1), 'plain', (1, .04, .02), at=(x - 2.1 * (1 if y > 0 else -1), y, Z + 1.1), emis=1, jit=0)
    check(m); P.add(m, (.5,), ao=3); P.save()
def glacier():
    P = Pack('show_glacier.bin'); ICE, DEEP, SNOW = (.09, .45, .84), (.015, .2, .52), (.86, .9, .94)
    def ice(c): g = fbm(c, .12, 4, 3) + .4 * math.sin(c.z * .9 + fbm(c, .1, 2, 1) * 4) * .4; k = min(1, max(0, .5 + g * 1.3)); w = min(1, max(0, fbm(c, .35, 4, 9) * 2.2 + .35)); q = [a * k + b * (1 - k) for a, b in zip(ICE, DEEP)]; return (tuple(a * (1 - w * .28) + b * w * .28 for a, b in zip(q, (.7, .84, .93))),)
    m = Model('face')
    def f(u, v):
        y = -95 + 190 * v; H = 36 + 7 * fbm((y * .03, 0, 0), 1, 3, 2) - 9 * (abs(y) / 95) ** 3; base = 33 + 14 * (y / 95) ** 2 + 46 * smooth(.76, 1, abs(y) / 95) ** 1.5 + 5 * fbm((y * .035, 4, 0), 1, 3, 1); t = min(u / .7, 1); z = -5 + (H + 5) * t; c = (y * .16 + .8 * n3((y * .05, 0, z * .02), 1)) % 1; crev = 4.2 * (abs(c - .5) * 2) ** 5; tooth = 4.5 * max(0, n3((math.floor(y * .16 + .8 * n3((y * .05, 0, 0), 1)) * 3.3, 1, 0), 1))
        x = base + 3 * t + crev + tooth * t * .6 + 1.2 * fbm((y * .2, z * .13, 1), 1, 4, 5); notch = 9 * math.exp(-((y - 12) / 13) ** 4) * (t > .08); x += notch
        if u > .7: q = (u - .7) / .3; x += 70 * q ** 1.3; z += 16 * q + (tooth * .9 - crev * .8) * (1 - q) + 2.5 * fbm((x * .08, y * .08, 2), 1, 3, 1)
        else: z += (tooth * .9 - crev * .8) * t ** 6
        z = (z + 6) * (1 - smooth(.8, 1, (u - .7) / .3)) - 6
        return (x, y, z)
    slab(m, f, 90, 230, 'snow', ICE, ice, rough=.5); m.bm.normal_update()
    for v in m.bm.verts:
        a = v.normal.z + .3 * fbm(v.co, .3, 3, 1) - .5; k = min(1, max(0, a * 5)) if v.co.z > 2 else 0; c = v[m.col]; v[m.col] = (*(c[i] * (1 - k) + SNOW[i] * k for i in range(3)), 1); q = v[m.mat]; v[m.mat] = (q.x, q.y, q.z, q.w * (1 - k) + k)
    check(m); P.add(m, (1,), tri=True, ao=10)
    for i, (sx, sy, sz) in enumerate(((5, 11, 17), (4, 7, 13), (3.5, 5, 9))): m = Model(f'slab{i}'); m.add(rock(i * 7 + 3, sx, sy, sz, 5, 20, .6, .06, 1.2), 'snow', ICE, paint=ice, rough=.45, jit=0); P.add(m, (1,), tri=True, ao=6)
    P.save()
def sunken():
    P = Pack('show_sunken.bin'); MARB, OLD = (.5, .46, .39), (.38, .35, .3); m = Model('nave'); R.seed(8); YS = [-40 + 10 * k for k in range(9)]; sp, ridge = 12.5, 25.0
    def pier(x, y, top=sp, broken=None):
        n = 32; prof = [(1.5, -5), (1.5, .9), (1.35, 1.1), (1.05, 1.4)] + [(1.0, 1.6 + (top - 2.4) * k / 9) for k in range(10)] + [(1.05, top - .7), (1.3, top - .35), (1.45, top - .1), (1.45, top)]
        rows = lambda u, v: None; bm = lathe(prof, 48)
        for v in bm.verts:
            a = math.atan2(v.co.y, v.co.x); r = math.hypot(v.co.x, v.co.y)
            if 1.2 < v.co.z < top - .5 and r > .2: k = 1 + .2 * abs(math.cos(a * 4)) ** .5 - .1; v.co.x *= k; v.co.y *= k
        m.add(bm, 'stone', MARB, at=(x, y, 0), jit=.05)
    def arch(p0, p1, h, r, seg=22, n=8, gone=None):  # pointed arch between two springing points
        p0, p1 = Vector(p0), Vector(p1); pts = []
        for k in range(seg + 1):
            t = k / seg; s = t * 2 if t < .5 else (1 - t) * 2; a = s * pi / 2 * .74; e = (1 - math.cos(a)) / (1 - math.cos(pi / 2 * .74)); q = math.sin(a) / math.sin(pi / 2 * .74); hor = e * .5; pts.append(p0.lerp(p1, hor if t < .5 else 1 - hor) + Vector((0, 0, h * q)))
        if gone: pts = pts[:int(len(pts) * gone)]
        m.add(tube(pts, r, n), 'stone', MARB, jit=.05)
    for s in (-1, 1):
        for i, y in enumerate(YS):
            pier(s * 16.7, y); arch((s * 16.4, y, sp - .1), (-s * 16.4, y, sp - .1), ridge - sp, .5, 40, 8, (.42 if (i * 3 + s) % 7 == 1 else None)) if s < 0 or i % 1 == 0 and s < 0 else None
            if i < 8: arch((s * 16.7, y, sp - .5), (s * 16.7, y + 10, sp - .5), 6.2, .62, 22); (i + s) % 4 != 2 and arch((s * 16.4, y, sp - .1), (-s * 16.4, y + 10, sp - .1), ridge - sp, .32, 40, 7)
        def wall(u, v, s=s): y = -44 + 88 * v; z = -5 + 24 * u - max(0, 5 * fbm((y * .09, s, 0), 1, 3, 2)) * u; w = (y + 45) % 10 - 5; return (s * (23.5 + .25 * fbm((y * .4, z * .4, 0), 1, 3, 1)), y, z)
        slab(m, wall, 30, 90, 'stone', OLD, flip=s < 0)
        for i in range(8):  # tall lancet windows with what is left of the glass
            y = YS[i] + 5; W, z0, z1 = 1.9, 3.2, 11.5; X = s * 23.05
            out = [(X, y - W, z0 + (z1 - z0) * k / 6) for k in range(7)] + [(X, y - W + W * 2 * (1 - math.cos(a)) / 2, z1 + 3.2 * math.sin(a)) for a in [pi * k / 14 for k in range(1, 14)]] + [(X, y + W, z1 - (z1 - z0) * k / 6) for k in range(7)]; m.add(tube(out, .3, 8), 'stone', MARB); m.add(tube([(X, y, z0), (X, y, z1 + 3)], .12, 6), 'stone', MARB); m.add(box(.8, W * 2.4, .4, .06, 2), 'stone', MARB, at=(X, y, z0 - .2))
            for a in range(8):
                for b in range(2):
                    zz = z0 + .1 + a * 1.35; q = z1 + 3.0 * math.sqrt(max(0, 1 - (.55) ** 2))
                    if R.random() < .24 or zz + 1.2 > q: continue
                    m.add(box(.05, W - .3, 1.22, .01, 1), 'plain', R.choice(((.05, .2, .8), (.8, .08, .05), (.95, .6, .1), (.05, .55, .3), (.45, .1, .65), (.1, .6, .75))), at=(X, y + (b - .5) * W, zz + .6), emis=.33, jit=.3, rough=.3)
    for i in range(8):  # surviving vault webs
        for s in (-1, 1):
            if (i * 5 + s * 2) % 7 in (0, 3, 4): continue
            y0 = YS[i]
            def web(u, v, s=s, y0=y0): t = u * .96; a = t * pi / 2 * .74; e = (1 - math.cos(a)) / (1 - math.cos(pi / 2 * .74)); q = math.sin(a) / math.sin(pi / 2 * .74); return (s * 16.2 * (1 - e), y0 + 10 * v, sp + (ridge - sp) * q + .5 - 1.6 * math.sin(v * pi) * (1 - u) + .15 * fbm((u * 9, v * 9, i), 1, 3))
            m.add(surf(web if s > 0 else (lambda u, v: web(1 - u, v)), 22, 14, thick=.35), 'stone', OLD, jit=.05)
    # far wall: a great pointed doorway under a rose window
    for s in (-1, 1): m.add(box(6.5, 2.4, 40, .2, 2), 'stone', OLD, at=(s * 19.2, 46, 12)); m.add(box(2.4, 3.4, 44, .2, 2), 'stone', MARB, at=(s * 23, 46, 14)); m.add(cyl(1.7, 7, 8, 0, r1=.05), 'stone', OLD, at=(s * 23, 46, 36))
    arch((-16.2, 45, 12), (16.2, 45, 12), 6.2, 1.0, 40, 10); arch((-16.2, 47, 12), (16.2, 47, 12), 6.6, .8, 40, 10)
    C = Vector((0, 45.6, 25.8)); m.add(torus(5.4, .6, 56, 10), 'stone', MARB, m=T(*C) @ Rot(x=pi / 2)); m.add(torus(1.5, .28, 32, 8), 'stone', MARB, m=T(*C) @ Rot(x=pi / 2)); m.add(torus(3.5, .2, 44, 8), 'stone', MARB, m=T(*C) @ Rot(x=pi / 2))
    for k in range(12):
        a = k * pi / 6; d = Vector((math.cos(a), 0, math.sin(a))); m.add(tube([C + d * 1.5, C + d * 5.2], .17, 8), 'stone', MARB)
        for r0, r1 in ((1.7, 3.35), (3.65, 5.1)):
            if R.random() < .12: continue
            def pane(u, v, a=a, r0=r0, r1=r1): b = a + .06 + (pi / 6 - .12) * u; r = r0 + (r1 - r0) * v; return (C.x + math.cos(b) * r, C.y, C.z + math.sin(b) * r)
            m.add(surf(pane, 5, 3, thick=.04), 'plain', ((.05, .2, .8), (.85, .08, .05), (.95, .6, .1), (.1, .6, .75))[(k + (r0 > 3)) % 4], emis=.4, jit=.2)
    for s in (-1, 1):
        def spandrel(u, v, s=s): b = pi / 2 - s * pi * u; inner = Vector((math.cos(b) * 5.8, math.sin(b) * 5.8)); ox = s * 16.4 * min(1, 1.5 * abs(math.cos(b)) + .0); oz = (12 if math.sin(b) > 0 else -8.2) * abs(math.sin(b)) ** .7; return (inner.x * (1 - v) + ox * v, 46 + .2 * fbm((u * 9, v * 9, s), 1, 3), 25.8 + inner.y * (1 - v) + oz * v)
        m.add(surf(spandrel, 26, 12, thick=.8), 'stone', OLD, jit=0)
        for i in range(0, 9, 2): y = YS[i]; ivy(m, [(s * (15.75 + k * .02), y + .8 + .3 * math.sin(k), sp + 1 - k * .75) for k in range(15)], .26, 80, .4)
        for i in range(7): x0 = R.uniform(-10, 10); y0 = R.uniform(-38, 38); ivy(m, [(x0 + .1 * math.sin(k), y0, 23 - (x0 / 16) ** 2 * 7 - k * .4) for k in range(9)], .28, 46, .36)
    moss(m, .3, 60, (.075, .12, .03), .8, 3, .5); waterline(m, .5, (.04, .06, .025), .9, .8); check(m); P.add(m, (.45,), tri=True, ao=5); P.save()
for f in sys.argv[sys.argv.index('--') + 1:]: globals()[f]()
