# Coins, power-ups and the hidden-area marker, used on every map. All face forward (y) and spin about z.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('pickups.bin'); GOLD, BRASS = (1, .62, .13), (.75, .48, .16)
face = Rot(x=pi / 2)  # a thing modelled lying flat stands up facing the rider
def plate(poly, d, b=.012, seg=2): return prism(poly, d, b, seg)  # polygon in yz, thickness along x
up = Rot(z=pi / 2)
def outline(fn, n=40): return [fn(2 * pi * i / n) for i in range(n)]
R.seed(1)
m = Model('coin'); r, t = .43, .05
prof = [(0, -t * .55), (r * .74, -t * .55), (r * .78, -t), (r * .93, -t), (r, -t * .7), (r, t * .7), (r * .93, t), (r * .78, t), (r * .74, t * .55), (0, t * .55)]
m.add(lathe(prof, 40), 'steel', GOLD, m=face, jit=0, rough=.75)
for i in range(48): m.add(box(.012, .012, t * 1.5, .003, 1), 'steel', (.8, .45, .08), m=face @ Rot(z=i * pi / 24) @ T(r, 0, 0), jit=0)
for s in (0, pi):  # rope handle emblem, both sides
    Q = Rot(z=s) @ T(0, -t * .5, 0) @ face
    m.add(tube([(-.2, -.13, 0), (.2, -.13, 0)], .034, 10), 'steel', (1, .7, .25), m=Q, jit=0); m.add(tube([(-.17, -.13, 0), (0, .12, 0), (.17, -.13, 0)], .02, 8), 'steel', (1, .7, .25), m=Q, jit=0); m.add(tube([(0, .12, 0), (0, .24, 0)], .02, 8), 'steel', (1, .7, .25), m=Q, jit=0)
P.add(m, (1, .25))
m = Model('power_magnet'); arc = [(math.cos(a) * .3, math.sin(a) * .3) for a in [pi * i / 14 for i in range(15)]]
def horse(p, w): return surf(lambda u, v: p(u, v), 16, 40, True)
def mag(u, v):
    s = v * 2.0; q = u * 2 * pi; k = 5; cx = math.copysign(abs(math.cos(q)) ** (2 / k), math.cos(q)) * .13; cz = math.copysign(abs(math.sin(q)) ** (2 / k), math.sin(q)) * .13
    if s < .45: b, d = Vector((.33, 0, -.45 + s)), Vector((1, 0, 0))
    elif s > 1.55: b, d = Vector((-.33, 0, -(s - 1.55))), Vector((-1, 0, 0))
    else: a = (s - .45) / 1.1 * pi; b, d = Vector((math.cos(a) * .33, 0, math.sin(a) * .33)), Vector((math.cos(a), 0, math.sin(a)))
    return b + d * cx + Vector((0, cz, 0))
bm = surf(mag, 24, 44, True); m.add(bm, 'plain', (.85, .03, .02), jit=0, rough=.35, emis=.06)
for x in (-.33, .33): m.add(box(.27, .27, .2, .03, 3), 'steel', (.85, .87, .9), at=(x, 0, -.5), jit=0); m.add(box(.29, .29, .02, .005, 1), 'plain', (.2, .75, 1), at=(x, 0, -.38), emis=1, jit=0)
P.add(m, (1, .3))
m = Model('power_boost'); bolt_ = [(-.1, .62), (.3, .62), (.12, .16), (.36, .16), (-.18, -.66), (-.02, -.1), (-.3, -.1)]
m.add(plate(bolt_, .2, .035, 3), 'steel', (1, .55, .05), m=up, jit=0, emis=.12); k = [(y * 1.25, z * 1.17 + .0) for y, z in bolt_]; m.add(plate(k, .07, .02, 2), 'plain', (1, .75, .12), m=up, jit=0, emis=.9); P.add(m, (1, .3))
m = Model('power_slowmo')  # hourglass
m.add(lathe(smooth_profile([(.03, -.5), (.27, -.46), (.3, -.32), (.16, -.12), (.035, 0), (.16, .12), (.3, .32), (.27, .46), (.03, .5)], 5), 28), 'plain', (.35, .85, .95), rough=.12, jit=0, emis=.1)
m.add(cyl(.29, .2, 24, .02, r1=.1), 'plain', (.2, 1, .75), at=(0, 0, -.47), emis=1, jit=0)
for z in (-.55, .5): m.add(cyl(.38, .07, 28, .018), 'steel', BRASS, at=(0, 0, z), jit=0)
for i in range(4): a = i * pi / 2 + pi / 4; m.add(lathe(smooth_profile([(.02, -.5), (.035, -.4), (.02, -.2), (.035, 0), (.02, .2), (.035, .4), (.02, .5)], 3), 10), 'steel', BRASS, at=(math.cos(a) * .32, math.sin(a) * .32, 0), jit=0)
P.add(m, (1, .3))
m = Model('power_shield')  # life ring
m.add(torus(.42, .15, 48, 16), 'plain', (.85, .83, .78), m=face, rough=.6, jit=0, emis=.05, paint=lambda c: ((.9, .1, .03),) if abs((math.atan2(c.z, c.x) / (pi / 2) + .5) % 1 - .5) < .22 else (None,))
for i in range(4): a = i * pi / 2 + pi / 4; b = a + pi / 2; m.add(rope([(math.cos(a + (b - a) * k / 12) * (.6 + .07 * math.sin(pi * k / 12)), 0, math.sin(a + (b - a) * k / 12) * (.6 + .07 * math.sin(pi * k / 12))) for k in range(13)], .022), 'plain', (.55, .42, .22)); m.add(torus(.155, .022, 18, 6), 'plain', (.25, .7, 1), m=T(math.cos(a) * .42, 0, math.sin(a) * .42) @ Rot(y=-a) @ Rot(x=pi / 2) @ Rot(x=pi / 2), emis=.8, jit=0)
P.add(m, (1, .3))
m = Model('secret')  # brass armillary with a glowing shard
for k, (r, a, b) in enumerate(((.95, 0, 0), (.86, 1.1, .4), (.77, .5, 1.3))):
    m.add(lathe([(r - .02, -.045), (r + .02, -.045), (r + .035, 0), (r + .02, .045), (r - .02, .045), (r - .02, -.045)], 56), 'steel', BRASS, rot=(a + pi / 2, b, 0), jit=0)
    for i in range(12): m.add(ball(.024, 8, 6), 'plain', (.6, .25, 1), m=Rot(a + pi / 2, b, 0) @ Rot(z=i * pi / 6) @ T(r + .035, 0, 0), emis=1, jit=0)
m.add(lathe([(0, -.42), (.15, -.1), (.17, .06), (0, .46)], 6), 'plain', (.62, .3, 1), emis=.9, rough=.2, jit=0); P.add(m, (1, .3))
P.save()
