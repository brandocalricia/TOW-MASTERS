# Storm Front: wreckage. The wave ramp and waterspouts are shaders, not models.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('storm.bin'); HULL, NAVY = (.42, .1, .06), (.05, .09, .14)
def plates(m, f, nu, nv, c1, c2, line=.3):
    m.add(surf(f, nu, nv, thick=.03), 'wreck', c1, paint=lambda c: (c2 if c.z > line else c1,), jit=0)
R.seed(1); m = Model('solid_wreck_0')  # broken bow, rearing up
M = T(0, -.2, -.25) @ Rot(x=.42, z=.25)
def bow(u, v): s = u * 2 - 1; t = v; w = 1.45 * (1 - t ** 2.2) ** .8 + .02; z = -1.1 + 2.3 * abs(s) ** .9 + .5 * t * t; return (math.copysign(abs(s) ** .55, s) * w * (.45 + .55 * abs(s)), -1.7 + 3.4 * t + .25 * abs(s) * t - .3 * (v < .03) * n3((u * 14, 0, 0), 1), z)
plates(m, bow, 44, 30, HULL, NAVY); 
for k in range(5): t = .06 + k * .17; m.add(tube([Vector(bow(i / 14, t)) * .97 + Vector((0, 0, .03)) for i in range(15)], .035, 6), 'rust', (.2, .09, .05))
m.add(surf(lambda u, v: ((u - .5) * 2 * (1.4 * (1 - (v * .92) ** 2.2) ** .8), -1.5 + 3.1 * v, 1.02 + .5 * (v * .92) ** 2), 14, 14, thick=.03), 'wreck', (.3, .2, .14))
for s in (0, 1): m.add(tube([Vector(bow(s, k / 16)) + Vector((0, 0, .02)) for k in range(17)], .045, 8), 'rust', (.22, .1, .05)); m.add(tube([Vector(bow(s, k / 16)) + Vector((0, 0, .42)) for k in range(2, 16)], .018, 6), 'rust', (.3, .14, .07)); [m.add(tube([Vector(bow(s, k / 16)), Vector(bow(s, k / 16)) + Vector((0, 0, .42))], .016, 6), 'rust', (.3, .14, .07)) for k in range(2, 16, 3)]
m.add(cyl(.12, .3, 14, .03), 'rust', (.2, .1, .05), at=(-.3, .4, 1.1)); m.add(cyl(.12, .3, 14, .03), 'rust', (.2, .1, .05), at=(.3, .4, 1.1)); m.add(torus(.13, .035, 18, 8), 'rust', (.18, .08, .04), at=(.52, .9, .6), rot=(0, 1.2, .3))
m.warp(lambda c: M @ c); beacon(m, 1.35, .08, (1, .4, .06), True, 0, .5); waterline(m, .1); P.add(m, (1, .2), ao=1.6)
R.seed(2); m = Model('solid_wreck_1')  # wheelhouse on its side
M = T(0, 0, .35) @ Rot(y=.55, z=.4); q = lambda *a: M @ T(*a)
for s in (-1, 1): m.add(box(.05, 2.2, .9, .012, 2), 'wreck', (.6, .56, .5), m=q(s * 1.0, 0, -.55)); [m.add(box(.07, .1, .75, .012, 1), 'wreck', (.6, .56, .5), m=q(s * 1.0, y, .25)) for y in (-1.05, -.35, .35, 1.05)]
for s in (-1, 1): m.add(box(2.0, .05, .9, .012, 2), 'wreck', (.6, .56, .5), m=q(0, s * 1.08, -.55)); [m.add(box(.1, .07, .75, .012, 1), 'wreck', (.6, .56, .5), m=q(x, s * 1.08, .25)) for x in (-.95, -.32, .32, .95)]
m.add(box(2.35, 2.5, .1, .03, 2), 'wreck', HULL, m=q(0, 0, .67)); m.add(box(2.3, 2.45, .1, .02, 2), 'rust', (.22, .1, .06), m=q(0, 0, -1.0)); m.add(cyl(.035, .9, 10, 0), 'steel', (.4, .38, .36), m=q(.4, .3, .7)); m.add(box(1.0, .1, .09, .02, 2), 'paintrust', WHITE, m=q(.4, .3, 1.3)); m.add(torus(.3, .03, 24, 8), 'wood', WOOD, m=q(0, .75, .05) @ Rot(x=1.2))
for k in range(6): m.add(tube([q(0, .75, .05) @ Rot(x=1.2) @ Vector((0, 0, 0)), q(0, .75, .05) @ Rot(x=1.2) @ Vector((math.cos(k * pi / 3) * .4, math.sin(k * pi / 3) * .4, 0))], .015, 6), 'wood', WOOD)
m.add(torus(.33, .085, 28, 12), 'plain', (.8, .25, .06), m=q(1.06, .7, -.5) @ Rot(y=pi / 2)); c = q(-.5, -.6, .75) @ Vector(); beacon(m, c.z, .08, (1, .4, .06), True, c.x, c.y)
for k in range(5): m.add(plank(.2, R.uniform(1, 1.9), .04, .03, 5), 'wood', GREY, m=T(R.uniform(-1.3, 1.3), R.uniform(-1.2, 1.2), .06) @ Rot(R.uniform(-.2, .2), R.uniform(-.2, .2), R.uniform(0, 3)))
waterline(m, .1); P.add(m, (1, .22), ao=1.6)
R.seed(3); m = Model('solid_wreck_2')  # keel and ribs, crates lashed on
m.add(tube([(-1.9, 0, .35), (-.9, 0, -.1), (.6, 0, -.05), (1.9, .05, .5)], .14, 10, True, .1), 'wood', DARK)
for k in range(7):
    x = -1.45 + k * .48; hgt = 1.15 + .3 * math.sin(k * 2)
    for s in (-1, 1):
        if (k * 2 + (s > 0)) % 5 == 3: continue
        m.add(tube([(x, 0, .02), (x, s * .55, .12), (x + .05, s * .95, .55), (x + .08, s * 1.0, hgt)], lambda t: .085 * (1 - .35 * t), 8, True, .15, 4), 'wood', (.2, .15, .11))
for s in (-1, 1):
    for z in (.3, .52): m.add(plank(.18, 2.6, .035, .03, 8), 'wood', GREY, m=T(-.2, s * (.72 + z * .35), z + .04) @ Rot(z=pi / 2 + .04 * s) @ Rot(y=s * 1.1))
for x, y, z, r in ((-.4, .1, .52, .2), (.35, -.12, .48, .7), (-.1, .0, 1.02, .5)):
    M = T(x, y, z) @ Rot(z=r); m.add(box(.52, .52, .46, .01, 1), 'wood', (.3, .2, .12), m=M); [m.add(box(.56, .07, .07, .008, 1), 'wood', WOOD, m=M @ T(0, sy * .25, sz * .21)) for sy in (-1, 1) for sz in (-1, 1)]; [m.add(box(.07, .07, .5, .008, 1), 'wood', WOOD, m=M @ T(sx * .25, sy * .25, 0)) for sx in (-1, 1) for sy in (-1, 1)]
m.add(rope(curve((-1.3, -.8, .7), (1.2, .85, .7), 20, -.22), .025), 'plain', (.4, .3, .17)); m.add(surf(lambda u, v: (.5 + u * 1.1, .9 - .9 * v + .1 * math.sin(u * 8), 1.1 - .9 * v ** 1.4 + .05 * math.sin(u * 9 + v * 5)), 14, 12, thick=.01), 'plain', (.5, .46, .38), rough=1.1); lantern(m, (-.1, 0, 1.26), 1.5); waterline(m, .12); P.add(m, (1, .22), ao=1.6)
for i in range(3):
    R.seed(i); m = Model(f'solid_mine_{i}'); c = ((.13, .125, .12), (.3, .1, .06), (.1, .13, .12))[i]; Q = T(0, 0, .32) @ Rot(.3 * i, .2 * i, i)
    m.add(ball(.68, 48, 32), 'wreck' if i == 1 else 'paintrust', c, m=Q, jit=0); m.add(lathe([(.685, -.05), (.72, -.045), (.72, .045), (.685, .05)], 48), 'rust', (.16, .09, .06), m=Q)
    for k in range(24): a = k * pi / 12; m.add(ball(.022, 8, 6), 'steel', (.3, .27, .25), m=Q @ T(math.cos(a) * .72, math.sin(a) * .72, 0))
    for th, n in ((.0, 1), (.75, 6), (1.25, 0), (2.2, 6)):
        for k in range(n):
            d = Vector((math.sin(th) * math.cos(k * 2 * pi / 6 + th), math.sin(th) * math.sin(k * 2 * pi / 6 + th), math.cos(th))); A, _ = between(d * .64, d); m.add(cyl(.085, .08, 14, .015), 'rust', (.17, .1, .07), m=Q @ A); m.add(cyl(.045, .2, 12, .02), 'steel', (.35, .33, .3), m=Q @ A @ T(0, 0, .06)); m.add(ball(.05, 12, 8), 'plain', (1, .1, .04), m=Q @ A @ T(0, 0, .27), emis=.8, jit=0)
    m.add(torus(.13, .03, 16, 8), 'rust', (.2, .1, .06), m=Q @ T(0, -.6, .42) @ Rot(x=.6)); 
    for k in range(9): m.add(torus(.075, .02, 12, 6), 'rust', (.17, .09, .05), m=T(.03 * math.sin(k * 2), 0, -.42 - k * .12) @ Rot(pi / 2, 0, k * pi / 2) @ S(1, 1.5, 1))
    for _ in range(50): d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.uniform(-1.2, -.1))).normalized(); A, _ = between(d * .67, d); m.add(cyl(R.uniform(.02, .045), .045, 6, 0, r1=.012), 'barnacle', (.6, .57, .5), m=T(0, 0, .32) @ A)
    waterline(m, .05); P.add(m)
for var in range(3):  # broken mast, sail rags and rigging
    R.seed(var); m = Model(f'rail_mast_m{var}'); L = 4; r = .21
    bm = tube([(0, -L / 2 + L * k / 10, -r) for k in range(11)], r, 20, False)
    for v in bm.verts: v.co.z = min(v.co.z, 0) if v.co.z < -.03 else 0
    m.add(bm, 'wood', (.36, .25, .15), paint=lambda c: ((.55, .4, .24),) if c.z > -.03 else (None,), jit=0)
    for y in (-1.98, 1.98): m.add(tube([(0, y - .06, -r), (0, y + .06, -r)], r + .008, 20, False), 'rust', (.18, .09, .05))
    for y in (-1, 1): bark_log(m, [(R.uniform(-.7, .7), y, -4), (0, y, -.3)], .1, 'wood', (.2, .15, .1), 0, .1, 10); m.add(rope([(math.cos(t) * .235, y - .08 + t * .012, -r + math.sin(t) * .235) for t in [k * .5 for k in range(28)]], .02), 'plain', (.4, .3, .17))
    if var == 0: m.add(surf(lambda u, v: (.2 + .25 * math.sin(v * 3 + u * 5) * v, -1.6 + 3 * u, -.3 - v * (1.1 + .4 * math.sin(u * 9))), 26, 12, thick=.008), 'plain', (.5, .45, .37), rough=1.2)
    if var == 1: [m.add(rope(curve((0, y, -.4), (1.5 * s, y + .5, -2.4), 12, .1), .018), 'plain', (.38, .28, .16)) for y, s in ((-1.4, 1), (.2, -1), (1.4, 1))]; [m.add(rope([(.42 + k * .33, -1.3 + .16 * k, -.95 - k * .55), (.42 + k * .33, -.1, -.95 - k * .55)], .015), 'plain', (.38, .28, .16)) for k in range(3)]
    if var == 2: lantern(m, (.36, .3, -.62), 1.3); m.add(tube([(.36, .3, -.26), (.18, .3, -.22)], .01, 6), 'steel', IRON); m.add(torus(.33, .08, 28, 12), 'plain', (.75, .22, .06), at=(-.28, -.4, -.5), rot=(0, pi / 2, 0))
    P.add(m, (1, .3))
m = Model('rail_mast_e0'); r = .21
for k in range(12): a = k * pi / 6; m.add(cyl(.045, R.uniform(.12, .42), 5, 0, r1=.008), 'wood', (.55, .4, .24), m=T(math.cos(a) * .13, 0, -r + math.sin(a) * .13) @ Rot(x=-pi / 2))
m.add(tube([(0, -.06, -r), (0, .06, -r)], r + .012, 20, True), 'rust', (.18, .09, .05)); P.add(m, (1, .5))
m = Model('item_storm')  # message in a bottle
m.add(lathe(smooth_profile([(0, -.5), (.2, -.5), (.22, -.44), (.22, .08), (.18, .2), (.08, .3), (.07, .46), (.085, .48), (.085, .52)], 6), 32), 'plain', (.08, .42, .25), rough=.12, jit=0, emis=.12); m.add(cyl(.065, .16, 14, .01), 'bark', (.5, .33, .18), at=(0, 0, .47)); m.add(cyl(.235, .3, 28, .01), 'plain', (.85, .7, .42), at=(0, 0, -.33), rough=1.2, jit=0, emis=.1); m.add(torus(.09, .025, 18, 8), 'plain', (.4, .3, .17), at=(0, 0, .34)); m.add(ball(.05, 14, 10), 'plain', (.6, .04, .03), m=T(0, -.235, -.18) @ S(1, .4, 1)); P.add(m, (1, .6)); P.save()
