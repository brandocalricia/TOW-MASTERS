# Old Hollowback's head and lower jaw. Nose points forward (y); the neck joins at y = -3.2 with radius 1.35.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('monster.bin'); DK, MID, PALE, GLOW = (.025, .05, .055), (.05, .13, .125), (.42, .44, .34), (.12, 1, .75)
def cr(ks, t):  # smooth keyed value
    ks = [ks[0]] + ks + [ks[-1]]
    for a, b, c, d in zip(ks, ks[1:], ks[2:], ks[3:]):
        if b[0] <= t <= c[0] and c[0] > b[0]:
            u = (t - b[0]) / (c[0] - b[0]); u2, u3 = u * u, u * u * u; return .5 * (2 * b[1] + (c[1] - a[1]) * u + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * u2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * u3)
    return ks[-1][1]
W = [(-3.2, 1.35), (-1.8, 1.5), (-.6, 1.62), (.5, 1.42), (1.6, 1.06), (2.8, .84), (3.7, .66), (4.2, .3), (4.35, .02)]
TOP = [(-3.2, 1.35), (-1.8, 1.45), (-.6, 1.55), (.5, 1.3), (1.6, .86), (2.8, .66), (3.7, .6), (4.2, .36), (4.35, .1)]
BOT = [(-3.2, -1.35), (-1.8, -.7), (-.6, -.2), (.5, -.12), (1.6, -.1), (2.8, -.12), (3.7, -.16), (4.2, -.1), (4.35, .02)]
def skin(c, belly=False):
    n = fbm(c, 1.4, 4, 2); k = min(1, max(0, (c.z - .1) * .9 + n * .9)); q = [a * k + b * (1 - k) for a, b in zip(DK, MID)]
    if n3(c, 3.1, 4) > .42: q = [x * 2.4 for x in q]
    return (tuple(q),)
m = Model('head')
def sk(u, v):
    y = -3.2 + 7.55 * v; w, t, b = cr(W, y), cr(TOP, y), cr(BOT, y); a = u * 2 * pi; c, s = math.cos(a), math.sin(a); mid = 0; z = (t if s > 0 else -b) * math.copysign(abs(s) ** .85, s); x = math.copysign(abs(c) ** .8, c) * w
    brow = .32 * math.exp(-((y - .55) / .5) ** 2 - ((a if a < pi else a - pi) - (.85 if a < pi / 2 else 2.29)) ** 2 / .07) * (s > 0); p = Vector((x, y, z)); r = p - Vector((0, y, 0)); r = r.normalized() if r.length > .01 else Vector((0, 0, 1))
    rid = .12 * max(0, math.sin(y * 3.4)) * math.exp(-((abs(x) - .28) / .14) ** 2) * (s > 0) * (y > .9); p += r * (brow + rid + .07 * fbm(p, 1.3, 4, 3) + .05 * abs(fbm(p, 4, 3, 1)))
    if s < -.2 and y > -.7: p.z += .18 * (1 - abs(c)) + .1  # roof of the mouth
    return p
m.add(surf(sk, 96, 110, True), 'lichen' if 0 else 'plain', DK, paint=lambda c: ((.3, .07, .09),) if c.z < -.02 and c.y > -.4 and abs(c.x) < .8 * cr(W, min(4.3, c.y)) else skin(c), rough=.5, jit=0)
for s in (-1, 1):
    for y, z, x, r in ((.62, .72, 1.22, .3), (-.25, .98, 1.32, .19)):  # two pairs of eyes under heavy brows
        o = Vector((s * x, y, z)); m.add(torus(r * 1.05, r * .28, 28, 10), 'plain', DK, m=T(*o) @ Rot(y=s * 1.15) , rough=.5); m.add(ball(r, 28, 20), 'plain', (1, .55, .06), m=T(*(o - Vector((s * .05, 0, .02)))), emis=.7, rough=.05, jit=0, paint=lambda c, o=o, r=r, s=s: ((.01, .01, .01),) if abs((c - o).y) < r * .16 and (c - o).x * s > 0 else ((1, .2, .02),) if (c - o).length > 0 and math.hypot((c - o).y, (c - o).z) > r * .72 else (None,))
    for k in range(17):  # upper teeth
        y = -.3 + k * .27; w = cr(W, y) * .93; l = (.34 + .3 * (k % 3 == 0) + (.35 if k in (13, 14) else 0)) * (.7 + .3 * R.random()); m.add(tube([(s * w, y, -.02), (s * (w - .02), y - .02, -.05 - l * .5), (s * (w - .1), y - .1, -.05 - l)], lambda t: .075 * (1 - t) + .006, 8), 'plain', (.78, .72, .55), rough=.3)
    for k in range(6):  # swept horns and frill spines
        a = .5 + k * .33; b = Vector((s * math.cos(a) * 1.4, -1.5 - .12 * k, math.sin(a) * 1.35)); l = 2.5 - .22 * abs(k - 1.5); d = Vector((s * math.cos(a) * .85, -1, math.sin(a) * .8)).normalized(); m.add(tube([b, b + d * l * .5 + Vector((0, 0, .12)), b + d * l + Vector((0, -.25, .5))], lambda t: .15 * (1 - t) ** .8 + .012, 10, True, .12, 5), 'plain', (.16, .15, .12), rough=.7)
        if k < 5:
            a2 = a + .33; b2 = Vector((s * math.cos(a2) * 1.4, -1.5 - .12 * (k + 1), math.sin(a2) * 1.35)); l2 = 2.5 - .22 * abs(k - .5); d2 = Vector((s * math.cos(a2) * .85, -1, math.sin(a2) * .8)).normalized()
            def web(u, v, b=b, d=d, l=l, b2=b2, d2=d2, l2=l2): e = v * (.86 - .22 * math.sin(u * pi)); return (b + d * l * e).lerp(b2 + d2 * l2 * e, u)
            m.add(surf(web, 8, 10, thick=.012), 'plain', (.03, .3, .27), emis=.05, rough=.6, jit=0, paint=lambda c: ((.05, .55, .45),) if fbm(c, 3, 3, 2) > .1 else (None,))
    for k in range(7): y = -2.6 + k * .75; w = cr(W, y); m.add(ball(.075, 10, 8), 'plain', GLOW, at=(s * (w + .02), y, .12 - .03 * k), emis=.9, jit=0)
    m.add(ball(.1, 12, 8), 'plain', (.01, .012, .012), m=T(s * .3, 3.95, .47) @ S(.8, 1.6, .5))
for k in range(12): y = -2.9 + k * .42; z = cr(TOP, y); h = .75 - .035 * k; m.add(tube([(0, y, z - .1), (0, y - .22, z + h * .6), (0, y - .55, z + h)], lambda t: .16 * (1 - t) + .01, 9), 'plain', (.13, .13, .11), rough=.7)
P.add(m, (1, .3), ao=1.6)
m = Model('jaw')  # pivot at the origin, which sits at (0, -.7, -.25) on the head
def jw(u, v):
    y = 0 + 4.75 * v; w = cr(W, y - .7) * .94 + .02 * math.sin(y * 5); a = u * 2 * pi; c, s = math.cos(a), math.sin(a); d = (.95 - .5 * v) * (1 - v ** 6 * .6); x = math.copysign(abs(c) ** .8, c) * max(w, .02); z = -.05 + (.02 if s > 0 else d * s); z += -.14 * (1 - abs(c)) * (s > 0); p = Vector((x, y, z)); p += Vector((0, 0, -1 if s < 0 else 0)) * .08 * fbm(p, 1.5, 4, 6); return p
m.add(surf(jw, 72, 70, True), 'plain', MID, paint=lambda c: ((.32, .07, .09),) if c.z > -.22 and abs(c.x) < .86 * cr(W, min(4.3, c.y - .7)) else ((PALE if fbm(c, 2, 3) > -.2 else (.2, .24, .19)) if c.z < -.35 else skin(c)[0],), rough=.55, jit=0)
m.add(surf(lambda u, v: ((u - .5) * .9 * (1 - v ** 3 * .7), .4 + 3.2 * v, .08 + .1 * math.sin(v * 5) - .5 * (u - .5) ** 2), 10, 18, thick=.1), 'plain', (.45, .1, .16), rough=.3, jit=0); m.add(ball(.5, 20, 14), 'plain', GLOW, m=T(0, -.1, -.1) @ S(1.4, .6, .8), emis=.8, jit=0)
for s in (-1, 1):
    for k in range(15): y = .55 + k * .27; w = cr(W, y - .7) * .86; l = (.3 + .3 * (k % 3 == 1) + (.3 if k == 12 else 0)) * (.7 + .3 * R.random()); m.add(tube([(s * w, y, -.05), (s * (w - .01), y, l * .5), (s * (w - .06), y - .1, l)], lambda t: .07 * (1 - t) + .006, 8), 'plain', (.78, .72, .55), rough=.3)
    for k in range(5): p = Vector((s * (.25 + .1 * k), 3.4 - k * .55, -.55 - .06 * k)); m.add(tube([p, p + Vector((s * .05, -.15, -.45)), p + Vector((s * .12, -.4, -.8 - .1 * k))], lambda t: .05 * (1 - t) + .008, 6), 'plain', (.05, .12, .11)); m.add(ball(.05, 8, 6), 'plain', GLOW, at=tuple(p + Vector((s * .12, -.4, -.82 - .1 * k))), emis=1, jit=0)
P.add(m, (1, .3), ao=1); P.save()
