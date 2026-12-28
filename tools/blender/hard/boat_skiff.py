# Rusty Skiff: 4.8 m riveted steel fishing skiff with a tired outboard.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
reset(); m = Model(); R = random.Random(5)
PAINT, IN = '#5d7f78', '#8b9388'
keel = [(0, -3.1, -.2), (0, -1.5, -.22), (0, 0, -.22), (0, .95, -.16), (0, 1.45, .06), (0, 1.62, .3)]
strake = [(.42, -3.1, -.16), (.42, -1.5, -.17), (.4, 0, -.16), (.29, .95, -.06), (.1, 1.45, .16), (0, 1.64, .36)]
chine = [(.78, -3.1, -.06), (.8, -1.5, -.06), (.74, 0, -.02), (.5, .95, .12), (.18, 1.48, .31), (0, 1.68, .45)]
mid = [(.86, -3.1, .2), (.9, -1.5, .2), (.86, 0, .24), (.62, .95, .34), (.26, 1.52, .47), (0, 1.74, .56)]
sheer = [(.9, -3.1, .46), (.95, -1.5, .46), (.92, 0, .5), (.7, .95, .6), (.34, 1.56, .7), (0, 1.84, .77)]
SK = dict(mat='rust', col=PAINT)
h, L = hull([keel, strake, chine, mid, sheer], [dict(SK, k=2, col='#7d3a2b'), dict(SK, k=2, col='#7d3a2b'), dict(SK, k=3, bulge=.012), dict(SK, k=3, bulge=.01, col='#d3cdb6')], 34, ('rust', PAINT)); m.add('base', h)
N = 34; S = L[4]
# inside skin, 3 cm in, down to a floor
rim = ring(S); inn = ring(inset_line(S, .035, 0, -3.06, 1.72)); lh = [[V((max(0, p.x * (1 - .02 * k) - .05 - .15 * k), lerp(p.y, -3.05 + (p.y + 3.1) * .86, k) if k else p.y, lerp(p.z, .02, k))) for p in S] for k in (.25, .5, .75, 1)]; lo = [ring(q) for q in lh]
m.add('base', rings([rim, [p + V((0, 0, .012)) for p in rim], [p + V((0, 0, .012)) for p in inn], inn] + lo, [('rust', '#d3cdb6')] * 3 + [('rust', IN)] * 5, 'in', c=(0, -.8, .9)))
m.add('base', floor(lh[-1], 10, mat='rust', col='#6f7a70'))
# gunwale pipe, spray strakes, keel strip
g = [p + V((.012, 0, .006)) for p in S]; m.add('base', tube([V((-p.x, p.y, p.z)) for p in g][:-1] + [V((0, 1.86, .776))] + list(reversed(g))[1:], .021, 8, mat='rust', col='#46524e'))
for l, r in ((L[2], .013), (L[1], .01)): m.add('base', mir(tube([p + V((.006, 0, -.004)) for p in l[:-2]], r, 6, mat='rust', col='#46524e')))
# rivets along the plates and ribs inside
bv = BVHTree.FromBMesh(h.bm)
for z0 in (.1, .4):
    for i in range(46):
        y = -3.03 + i * .097; q = bv.ray_cast(V((3, y, z0 + .22 * smooth(.3, 1.7, y))), V((-1, 0, 0)))
        if q[0]: m.add('base', mir(bolt(.0085, q[0], q[1], 'rust', '#6d7a75', 'dome')))
for y in (-2.45, -1.5, -.55, .4):
    for i in range(7):
        q = bv.ray_cast(V((3, y + .02, -.02 + i * .075)), V((-1, 0, 0)))
        if q[0]: m.add('base', mir(bolt(.0085, q[0], q[1], 'rust', '#6d7a75', 'dome')))
    w = curve1([(-3, .87), (0, .87), (.95, .6)], y); m.add('base', mir(tube([(w * .7, y, .03), (w * .86, y, .14), (w * .96, y, .3), (w, y, .44)], .02, 6, mat='rust', col=IN, flat_=.6)))
# riveted patch plates
for y, z, w in ((-.9, .24, .34), (.55, .3, .26)): 
    p = decal(ext(rrect(w, .2, .02), .002, 0), h, (3, y, z), 'x', .006).paint('rust', '#9aa3a2'); m.add('base', p)
    for a in (-1, 0, 1):
        for b in (-1, 1): q = bv.ray_cast(V((3, y + a * w * .42, z + b * .08)), V((-1, 0, 0))); m.add('base', bolt(.008, q[0] + q[1] * .006, q[1], 'steel', '#9aa3a2', 'dome'))
for sd in ('x', '-x'):
    m.add('base', decal(text('SECOND WIND', .15, shear=.15), h, (3, .32, .39), sd, .004, flip=sd == '-x').paint('gel', '#7d2a20'))
    m.add('base', decal(text('TM 0417', .085), h, (3, 1.02, .53), sd, .004, flip=sd == '-x', step=.05).paint('gel', '#20262a'))
# benches: weathered planks on brackets
def bench(y, w, n=2, d=.15, z=.33, col='#96703f'):
    for i in range(n): m.add('base', box(w, d - .012, .032, .006, 2, 'wood', col, (R.uniform(-.006, .006), y + (i - (n - 1) / 2) * d, z + R.uniform(-.003, .003)), along=0).rot(z=R.uniform(-.4, .4)))
    m.add('base', mir(box(.05, n * d * .9, .06, .006, 1, 'rust', IN, (w / 2 - .05, y, z - .045)), [bolt(.007, (w / 2 - .06, y + s * .05, z + .017), kind='dome', mat='rust') for s in (-1, 1)]))
bench(-2.05, 1.6, 3); bench(.62, 1.24, 2); bench(-.95, 1.68, 1, .24)
m.add('base', cushion(.42, .38, .07, .03, .014, col='#7a2f28', pipe_col='#d8cfb4', at=(.38, -2.05, .385)), cushion(.42, .09, .34, .03, .012, col='#7a2f28', pipe_col=None, at=(.38, -2.28, .6)), mir(tube(fillet([(.12, -2.3, .34), (.12, -2.36, .7)], .02), .012, 7, mat='rust', col='#777777').move(.3, 0, 0))[0], tube([(.56, -2.3, .34), (.56, -2.36, .7)], .012, 7, mat='rust', col='#777777'))
# scrapyard console with one dial and somebody else's steering wheel
m.add('base', ext([(-1.52, .02), (-1.2, .02), (-1.14, .62), (-1.3, .7), (-1.46, .56)], .5, .012, 2, 'yz', 'rust', '#54736d', at=(.38, 0, 0)), box(.44, .012, .28, .004, 1, 'wood', '#7b4f29', (.38, -1.42, .59)).rot(x=0))
m.add('base', gauge(.045).rot(x=52).move(.24, -1.395, .672), gauge(.032, '#e9e4d2', '#a02a20').rot(x=52).move(.36, -1.395, .672), box(.03, .03, .02, .004, 1, 'lens', '#ff4a30', (.48, -1.38, .675)))
m.add('base', tube([(.38, -1.4, .56), (.38, -1.56, .66)], .018, 10, mat='rust', col='#777777'), tube(fillet([(.64, -1.36, .55), (.64, -1.36, .7), (.64, -1.46, .78)], .03), .01, 7, mat='chrome', col='#c9ced2'), ball(.024, 12, 8, 'plast', '#a02a20', (.64, -1.46, .785)))
# small scratched windscreen
m.add('base', ext([(-.24, 0), (.24, 0), (.2, .24), (-.2, .24)], .008, .002, 1, 'xz', 'glass', '#b9c9b4').rot(x=-20).move(.38, -1.2, .64), tube(fillet([(-.245, 0, 0), (-.205, 0, .245), (.205, 0, .245), (.245, 0, 0)], .03), .009, 7, mat='rust', col='#8a8f92').rot(x=-20).move(.38, -1.2, .64))
m.add('wheel', wheel(.165, '#2a201a', '#c9ced2', 3).rot(x=58).move(.38, -1.585, .675), pivot=(.38, -1.585, .675), tilt=58); m.empty('driverSeat', (.38, -2.05, .43), 0, 0, {'wheelR': .165})
# ---------- outboard
def outboard(node, s, cowl, band, name, dent=True, y=-3.22):
    q = []
    prof = [(.0, .5), (.105, .49), (.15, .45), (.165, .37), (.17, .2), (.16, .06), (.14, .0), (0, .0)]
    c = rev(prof, 28, 'z', 'rust' if dent else 'gel', cowl).warp(lambda p: (p.x * (.92 if p.y > 0 else 1), p.y * 1.42 - .05 + (.05 * p.z), p.z + .05 * max(0, p.y) * 2)); 
    if dent: c.warp(lambda p: p - V((.045, 0, .01)) * math.exp(-((p - V((.15, -.05, .3))).length / .09) ** 2))
    c.paint(None, band, lambda f: .1 < f.calc_center_median().z < .2); q.append(c)
    q += [box(.012, .22, .012, .003, 1, 'plast', '#17191d', (sx * .162, -.05, .33 + i * .025)) for sx in (-1, 1) for i in range(3)]
    q += [rev([(0, .04), (.15, .035), (.155, 0), (.13, -.05), (0, -.06)], 24, 'z', 'plast', '#23272b').scale(1, 1.4, 1).move(0, -.05, 0), tube(fillet([(-.05, -.28, .42), (-.05, -.33, .42), (.05, -.33, .42), (.05, -.28, .42)], .02), .01, 6, mat='rubber', col='#17191d')]
    leg = strut([(-.02, -.05, .24), (-.3, -.06, .2), (-.62, -.07, .17), (-.78, -.05, .2)], 'gel' if not dent else 'rust', '#3a4145', 8, .42); q += [leg, box(.17, .34, .014, .005, 2, 'gel' if not dent else 'rust', '#3a4145', (0, -.13, -.55)), rev([(0, .16), (.03, .12), (.052, .04), (.052, -.1), (.045, -.12), (0, -.12)], 18, 'y', 'gel' if not dent else 'rust', '#3a4145').move(0, -.07, -.74), ext([(.06, 0), (-.1, 0), (-.12, -.16), (-.06, -.17)], .014, .004, 1, 'yz', 'gel' if not dent else 'rust', '#3a4145', at=(0, -.03, -.77))]
    q += [box(.24, .1, .28, .012, 2, 'steel' if not dent else 'rust', '#6d7478', (0, .1, -.13)), box(.2, .1, .03, .006, 1, 'steel' if not dent else 'rust', '#6d7478', (0, .14, .03))] + [tube([(sx * .08, .2, -.02), (sx * .08, .27, -.02)], .01, 8, mat='steel') for sx in (-1, 1)] + [cyl(.028, .012, 'y', .003, 14, mat='steel', at=(sx * .08, .275, -.02)) for sx in (-1, 1)]
    t = [decal(text(name, .062), c, (3, -.05, .245), sd, .003, flip=sd == '-x', step=.04).paint('gel', '#e8e2cc') for sd in ('x', '-x')]
    for p in q + t: p.scale(s).move(0, y, .52); m.add(node, p)
    return prop(.17 * s, 3, 'steel' if not dent else 'rust', '#b9a06a').move(0, y - .24 * s, .52 - .74 * s), (0, y - .2 * s, .52 - .74 * s)
pr, pv = outboard('up_engine_0_2', 1, '#c5b79a', '#a5392b', 'PUTTERMAN 9.9'); m.add('prop', pr, pivot=pv)
outboard('up_engine_3', 1.16, '#1d2226', '#e0a526', 'PUTTERMAN 40', False)
m.add('base', box(.5, .05, .3, .01, 2, 'wood', '#7b5a34', (0, -3.09, .36)), [bolt(.01, (x, -3.118, z), (0, -1, 0), 'rust') for x in (-.2, .2) for z in (.27, .45)])
# junk that makes it somebody's boat
def can(x, y, s=1, col='#a5281e'): m.add('base', box(.3 * s, .2 * s, .26 * s, .03, 3, 'rust', col, (x, y, .02 + .13 * s)), cyl(.03, .035, 'z', .005, 14, mat='plast', col='#17191d', at=(x + .08, y, .02 + .27 * s)), tube(fillet([(x - .1, y, .27 * s), (x - .1, y, .33 * s), (x + .02, y, .33 * s), (x + .02, y, .27 * s)], .02), .008, 6, mat='rust', col=col))
can(-.42, -2.62); m.add('base', tube(spline([(-.36, -2.62, .32), (-.3, -2.8, .38), (-.1, -2.95, .4), (-.03, -3.05, .55)], 14), .008, 6, mat='rubber', col='#20140f'))
m.add('base', rev([(0, .012), (.1, .01), (.13, .24), (.137, .24), (.137, .25), (.126, .25), (.1, .03), (0, .03)], 22, 'z', 'rust', '#b9c0c0').move(-.55, -1.35, .02), torus(.13, .004, 18, 5, 'y', pi, mat='steel').rot(x=68).move(-.55, -1.35, .26))
m.add('base', box(.36, .2, .15, .012, 2, 'gel', '#3f6b46', (-.35, .62, .425)), box(.37, .21, .025, .008, 2, 'gel', '#345a3a', (-.35, .62, .51)), box(.05, .012, .03, .003, 1, 'steel', '#c9ced2', (-.35, .51, .5)), tube(fillet([(-.42, .62, .52), (-.42, .62, .56), (-.28, .62, .56), (-.28, .62, .52)], .015), .007, 6, mat='plast', col='#17191d'))
m.add('base', rope_coil(.15, .011, 4, '#cdb98c').move(.1, 1.05, .06), rope_coil(.1, .009, 3, '#5a88a0', 4).move(-.55, .1, .03))
for sx in (-1, 1): # oars along the sides
    m.add('base', tube([(sx * .68, -1.9, .4), (sx * .7, .1, .42)], .02, 8, mat='wood', col='#b08a55'), ext([(-.07, 0), (.07, 0), (.075, .32), (.04, .45), (-.04, .45), (-.075, .32)], .018, .007, 2, 'xy', 'wood', '#a5392b').rot(x=90).rot(z=0).move(sx * .7, .08, .42) if False else ext([(0, -.07), (.32, -.075), (.45, -.04), (.45, .04), (.32, .075), (0, .07)], .018, .007, 2, 'xy', 'wood', '#a5392b').rot(y=70 * sx).rot(z=0).move(sx * .7, .1, .42) if False else box(.02, .42, .14, .009, 2, 'wood', '#a5392b', (sx * .705, .28, .425)))
m.add('base', tube([(-.62, -2.7, .3), (-.72, -2.95, 1.0), (-.8, -3.15, 1.6)], [.013, .008, .003], 6, mat='carbon', col='#3a2a1e'), cyl(.032, .05, 'x', .006, 14, mat='steel', at=(-.665, -2.72, .5)))
m.add('base', torus(.27, .062, 28, 12, mat='gel', col='#d8542f').paint('gel', '#efe9da', lambda f: (math.atan2(f.calc_center_median().y, f.calc_center_median().x) + pi) % (pi / 2) < .5).rot(x=76).move(-.45, -1.05 + .23, .3)) if False else m.add('base', torus(.25, .055, 28, 12, mat='gel', col='#d8542f').paint('gel', '#efe9da', lambda f: (math.atan2(f.calc_center_median().y, f.calc_center_median().x) + pi) % (pi / 2) < .5).move(-.35, -2.05, .4))
m.add('base', [cleat((x, y, z), 0, .9, 'rust', '#777777') for x, y, z in ((0, 1.6, .73), (-.86, -2.85, .475), (.86, -2.85, .475))], tube([(0, 1.86, .74), (0, 1.9, .6), (0, 1.86, .5)], .012, 7, mat='rust', col='#777777'), mir([torus(.06, .012, 18, 6, 'x', mat='rubber', col='#17191d').move(.97, y, .28) for y in ()]))
for y in (-2.2, -.4): m.add('base', torus(.2, .075, 26, 10, 'x', mat='rubber', col='#1c1d1f').scale(1, 1, 1).move(1.01 - .02 * (y > -1), y, .22), tube([(.97, y, .42), (.93, y, .49)], .009, 6, mat='fabric', col='#cdb98c')) # tyre fenders
# nav light on the bow
m.add('base', rev([(0, .05), (.03, .045), (.036, .02), (.036, 0), (0, 0)], 16, 'z', 'chrome', '#c9ced2').move(0, 1.5, .79), box(.018, .03, .024, .006, 2, 'lens', '#ff2a1a', (-.034, 1.51, .81)), box(.018, .03, .024, .006, 2, 'lens', '#18ff5a', (.034, 1.51, .81)))
# ---------- tow post: welded pipe, feet on the gunwales. Tow eye at (0, 2.15) and y = -.4
def pole(node, r, top, col, mat): m.add(node, tube(fillet([(-.86, -.6, .5), (-.6, -.46, 1.3), (-.12, -.4, top), (.12, -.4, top), (.6, -.46, 1.3), (.86, -.6, .5)], .14), r, 10, mat=mat, col=col), mir(tube([(.62, -.46, 1.25), (.8, .45, .55)], r * .75, 8, mat=mat, col=col)))
pole('tower', .026, 2.08, '#c08a2a', 'rust'); m.piv['tower'] = V((0, 0, .5)); m.add('base', mir(box(.09, .16, .014, .004, 1, 'rust', '#777777', (.87, -.6, .497)), box(.09, .16, .014, .004, 1, 'rust', '#777777', (.81, .45, .54))))
m.add('towerTop', cyl(.03, .1, 'z', .006, 14, mat='rust', col='#8a8f92', at=(0, -.4, 2.12)), torus(.036, .01, 18, 7, 'x', mat='steel').move(0, -.4, 2.17), rev([(0, .1), (.028, .09), (.034, .05), (.034, 0), (0, 0)], 14, 'z', 'lens', '#fff4dc').move(.16, -.4, 2.1), cyl(.02, .02, 'z', .004, 12, mat='plast', col='#17191d', at=(.16, -.4, 2.09)))
m.empty('stern', (0, -3.2, 0)); m.empty('spot', (0, -.4, 1.95))
# ---------- upgrades
m.add('up_engine_1', tube(fillet([(.12, -3.3, .85), (.22, -3.34, .85), (.22, -3.5, 1.05)], .04), .022, 10, mat='rust', col='#8a8f92')); can(.55, -2.75, .9, '#d8a020'); 
m.nodes['up_engine_2'] = m.nodes['base'][-3:]; m.nodes['base'] = m.nodes['base'][:-3]
m.add('up_engine_4', box(.26, .3, .1, .03, 3, 'carbon', '#2a2c30', (0, -3.28, 1.12)), box(.2, .02, .05, .006, 1, 'plast', '#0c0d0f', (0, -3.12, 1.125)))
m.add('up_engine_5', [tube(fillet([(sx * .17, -3.25, .8), (sx * .27, -3.27, .8), (sx * .27, -3.55, 1.02)], .05), .026, 12, mat='chrome', col='#dfe3e6') for sx in (-1, 1)])
def bag(node, x, y, sx, sy, sz, col, z=.02): m.add(node, cushion(sx, sy, sz, min(sz * .48, .1), .04, col=col, n=4, at=(x, y, z + sz / 2)), cyl(.03, .02, 'z', .004, 12, mat='plast', col='#e8e8e8', at=(x, y - sy * .3, z + sz + .035)))
bag('up_ballast_1', -.2, -1.55, .5, .5, .16, '#c9b27a'); bag('up_ballast_2', .1, -.35, .9, .55, .22, '#3b6f9a'); bag('up_ballast_3', -.1, .22, .7, .4, .2, '#3b6f9a'); m.add('up_ballast_4', [rev([(0, .3), (.13, .3), (.14, .28), (.14, .2), (.145, .19), (.14, .1), (.14, .02), (.13, 0), (0, 0)], 20, 'z', 'rust', '#6b8f9a').move(x, .98, .02) for x in (-.17, .17)]); bag('up_ballast_5', 0, -2.72, 1.0, .42, .28, '#c23a2a')
def shelf(node, sx): # board rack welded to the frame
    for y in (-.62, -.3): m.add(node, tube(fillet([(sx * .62, y, 1.28), (sx * .86, y, 1.26), (sx * .9, y, 1.38)], .03), .013, 8, mat='rust', col='#c08a2a'), tube(fillet([(sx * .62, y, 1.46), (sx * .84, y, 1.45), (sx * .87, y, 1.53)], .03), .011, 8, mat='rubber', col='#1a1c1f'))
shelf('up_tower_1', -1); shelf('up_tower_2', 1)
m.add('up_tower_2', ext([(q[0], q[1]) for q in [(.2 * (1 - abs(s) ** 2.6) ** .5 * k, s * .65) for k, rr in ((1, 1), (-1, -1)) for s in [r * rr * .999 for r in [i / 10 - 1 for i in range(21)]]]], .022, .008, 2, 'xy', 'tint', '#ffffff').rot(y=90).rot(z=2).move(.76, -.46, 1.49))
m.add('up_tower_3_top', [box(.09, .05, .07, .012, 2, 'plast', '#1a1c1f', (x, -.38, 2.05 - .12)) for x in (-.2, .2)], [box(.075, .012, .055, .004, 1, 'lens', '#fff2d0', (x, -.41, 1.93)) for x in (-.2, .2)])
for sx in (-1, 1): m.add('up_tower_4', cyl(.1, .24, 'y', .02, 22, mat='gel', col='#1d2226', at=(sx * .5, -.5, 1.62)), cyl(.085, .012, 'y', .003, 22, mat='rubber', col='#2f3338', at=(sx * .5, -.625, 1.62)), cyl(.03, .02, 'y', .005, 14, mat='chrome', col='#dfe3e6', at=(sx * .5, -.63, 1.62)))
m.add('up_tower_5_top', tube([(0, -.4, 2.1), (0, -.35, 2.75)], [.012, .004], 6, mat='steel'), ext([(0, 0), (.42, .06), (.36, .13), (.44, .22), (0, .26)], .006, .001, 1, 'yz', 'fabric', '#c23a2a').rot(z=180).move(0, -.36, 2.42))
m.add('up_hull_1', mir(box(.34, .24, .012, .004, 1, 'steel', '#aeb4b8', (.56, -3.2, -.07)).rot(x=0), tube([(.56, -3.12, .16), (.56, -3.24, -.05)], .012, 8, mat='steel')))
m.add('up_hull_2', mir([decal(ext([(-1.9, -.03), (1.55, -.03), (1.7, .03), (-1.9, .03)], .002, 0), h, (3, -1.1, .3), 'x', .005).paint('tint', '#ffffff')]))
m.add('up_hull_3', mir(tube([p + V((.012, 0, .02)) for p in L[2][:-3]], .024, 6, mat='gel', col='#e9e4d2', flat_=.6)))
m.add('up_hull_4', mir(tube([p + V((.03, 0, -.03)) for p in S[:-1]], .03, 8, mat='rubber', col='#17191d')))
m.add('up_hull_5', mir([decal(ext([(-.55, -.09), (.3, -.09), (.55, .1), (-.35, .1)], .002, 0), h, (3, -2.3, .3), 'x', .007).paint('tint', '#ffffff'), box(.03, .5, .2, .008, 2, 'steel', '#c9ced2', (.36, -2.8, -.24))]))
m.export('boats/skiff.glb')
