# Sundowner 19: white family bowrider, cup holders everywhere.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from boatparts import *
reset(); m = Model(); CR, TAN = '#f1ede2', '#b98a5a'
Y0 = -3.1; T = ('tint', '#ffffff')
Ls = [line(Y0, 2.15, 0, -.32, .42, .5, 2, .62, 2.6), line(Y0, 2.3, .48, -.2, .5, .42, 1.9, .55, 2.2), line(Y0, 2.42, .96, -.02, .58, .4, 1.9, .5, 2), line(Y0, 2.5, 1.02, .04, .62, .4, 2.0, .5, 2), line(Y0, 2.66, 1.1, .36, .8, .44, 2.3, .45, 2), line(Y0, 2.7, 1.115, .46, .85, .45, 2.4, .45, 2), line(Y0, 2.8, 1.15, .76, 1.02, .5, 2.7, .4, 2)]
h, L = hull(Ls, [dict(k=2, col=CR), dict(k=2, col=CR), dict(k=1, col=CR), dict(k=3, bulge=.012, col='#f6f5ef'), dict(k=1, mat='tint', col='#ffffff'), dict(k=3, bulge=.012, mat='tint', col='#ffffff')], 38, ('gel', '#f6f5ef')); m.add('base', h)
S = L[-1]
d, C = topside(m, h, S, [(.8, -2.42), (.93, -2.3), (.96, -1.6), (.96, -.4), (.92, .5), (.78, 1.3), (.5, 1.95), (.22, 2.22), (0, 2.28)], .045, floormat=('fabric', '#8d8a80'))
for sd in ('x', '-x'):
    m.add('base', decal(ext([(-1.2, -.012), (1.15, .0), (1.2, .012), (-1.2, .012)], .002, 0), h, (3, -1.3, .42), sd, .004, flip=sd == '-x').paint('gel', '#e0a030'))
    m.add('base', decal(text('Sundowner', .2, shear=.25), h, (3, -1.55, .63), sd, .004, flip=sd == '-x', step=.06).paint('gel', '#fbf7ea'), decal(text('19', .16, shear=.25), h, (3, -.72, .63), sd, .004, flip=sd == '-x', step=.06).paint('gel', '#e0a030'), decal(text('TM 1905 FL', .08), h, (3, 1.35, .74), sd, .004, flip=sd == '-x', step=.05).paint('gel', '#fbf7ea'))
m.add('base', decal(text('ANCHOR MANAGEMENT', .13), h, (0, -5, .55), 'y', .004, step=.1).paint('gel', '#23405a'))
# engine hatch with sun pad, transom walk
m.add('base', cushion(1.5, .62, .13, .05, .025, 9, 'x', col=CR, pipe_col=TAN, at=(0, -2.75, .84)), box(1.62, .66, .06, .02, 2, 'gel', WHITE, (0, -2.75, .76)))
platform(m, 1.9, Y0 + .01, .52, .2); m.add('base', [tube(fillet([(sx * .14 + .6, -3.6, .24), (sx * .14 + .6, -3.66, .24), (sx * .14 + .6, -3.66, -.3)], .03), .012, 8, mat='chrome', col=SS) for sx in (-1, 1)], [cyl(.012, .28, 'x', .002, 8, mat='chrome', col=SS, at=(.6, -3.66, z)) for z in (-.05, -.25)])
sterndrive(m, 0, Y0, -.05)
# rear bench, chairs, bow lounges with a cup holder each
m.add('base', cushion(1.55, .5, .16, .05, .02, 9, 'x', col=CR, pipe_col=TAN, at=(0, -2.0, .48)), box(1.55, .5, .28, .02, 2, 'gel', '#d9dcda', (0, -2.0, .26)), cushion(1.55, .13, .44, .05, .02, 9, 'x', col=CR, pipe_col=TAN).rot(x=-8).move(0, -2.29, .72))
for x in (.5, -.5): m.add('base', [p.move(x, -.95, 0) for p in bucket('#d8c4a4', CR, TAN)])
for sx in (-1, 1):
    pts = [(.24, .72), (.84, .72), (.68, 1.35), (.42, 1.86), (.2, 1.94), (.17, 1.5)]; o = [(p.x * sx, p.y) for p in fillet(pts, .08, 4, True)]; o = o if sx > 0 else o[::-1]
    m.add('base', fit(ext(o, .3, .02, 2, mat='gel', col='#d9dcda', at=(0, 0, .28)), m.bv), fit(ext(o, .11, .045, 4, mat='vinyl', col=CR, at=(0, 0, .49)), m.bv), cushion(.5, .11, .36, .045, .02, 4, 'x', col=CR, pipe_col=TAN).rot(x=10).move(sx * .56, .74, .72))
    m.add('base', tube([V((sx * (p.x - .06), p.y, p.z + .13)) for p in C[21:34]], .013, 8, mat='chrome', col=SS), [tube([V((sx * (C[i].x - .02), C[i].y, C[i].z)), V((sx * (C[i].x - .06), C[i].y, C[i].z + .13))], .011, 8, mat='chrome', col=SS) for i in (22, 27, 32)])
def cup(x, y, z): m.add('base', torus(.043, .007, 20, 7, mat='chrome', col=SS).move(x, y, z), cyl(.04, .004, 'z', 0, 18, mat='plast', col='#08090a', at=(x, y, z)))
for sx in (-1, 1):
    for y in (-2.3, -1.5, -.25, 1.0): cup(sx * (xat(S, y) - .1), y, zat(S, y) + .055 - .004)
# consoles, dash, wheel, screen halves with a walk-through
for sx in (-1, 1): m.add('base', ext(fillet([(-.12, .1), (.42, .1), (.42, .86), (.2, .97), (.06, .93), (-.12, .66)], .05, 4, True), .6, .02, 3, 'yz', 'gel', '#e6e4da', at=(sx * .58, 0, 0)))
m.add('base', dash(.52, -.02, .58, .815, '#4a3524', wood='#5a3319'), throttle((.9, -.32, .74))); m.add('wheel', wheel(.175, '#3a2a1c', SS).rot(x=62).move(.52, -.24, .8), pivot=(.52, -.24, .8), tilt=62); m.empty('driverSeat', (.5, -.95, .5), 0, 0, {'wheelR': .175})
m.add('base', box(.38, .02, .16, .01, 2, 'gel', '#d9dcda', (-.58, -.115, .66)).rot(x=0), box(.05, .012, .02, .004, 1, 'chrome', SS, (-.58, -.13, .7)))
for sx in (-1, 1): 
    b = [(.2, .52), (.45, .53), (.78, .42), (.94, .1), (.985, -.42)]; m.add('base', screen([V((sx * x, y, max(zat(S, y) + .06, .96 if x < .7 else 0) if x > .7 else .955)) for x, y in b], .34, .16, .96, c=V((0, 0, 0)), posts=(9, 17)))
# gear on deck
m.add('base', mir(cleat((.98, -2.7, .83)), cleat((.99, -.1, .86)), handrail([(.55, 2.05, .99), (.42, 2.3, 1.08), (.2, 2.55, 1.1)], .012)), cleat((0, 2.62, 1.05)), tube([(0, 2.66, .78), (0, 2.74, .68), (0, 2.5, .62)], .012, 8, mat='chrome', col=SS))
m.add('base', box(.44, .3, .26, .03, 3, 'gel', '#d8342a', (-.35, -1.5, .25)), box(.46, .32, .06, .02, 3, 'gel', '#f6f5ef', (-.35, -1.5, .4)), rope_coil(.14, .01, 4, '#e8c32a').move(.45, -1.5, .13))
lights(m, S, ((-.62, .62),), zl=.02)
# tower: slim aluminium hoop, legs on the gunwale
m.piv['tower'] = V((0, 0, .85)); A = ('steel', '#d0d5d9')
m.add('tower', tube(fillet([(-1.03, -.72, .83), (-.93, -.46, 1.85), (-.55, -.4, 2.09), (.55, -.4, 2.09), (.93, -.46, 1.85), (1.03, -.72, .83)], .2, 7), .029, 12, mat=A[0], col=A[1]), mir(tube(fillet([(1.0, .3, .86), (.95, -.1, 1.55), (.9, -.42, 1.8)], .2), .024, 10, mat=A[0], col=A[1])), tube([(-.86, -.41, 1.92), (.86, -.41, 1.92)], .018, 10, mat=A[0], col=A[1]))
m.add('base', mir(box(.09, .15, .025, .008, 2, *A, (1.03, -.72, .835)), box(.09, .13, .025, .008, 2, *A, (1.0, .3, .86)))); towtop(m); m.empty('stern', (0, -3.2, 0)); m.empty('spot', (0, -.42, 1.95))
# upgrades
pipes('up_engine_1', m, (-.8, .8), z=.3, r=.04); scoop('up_engine_2_3', m, 0, -2.72, .78, .4, .4, .24, 'gel', WHITE); scoop('up_engine_4', m, 0, -2.72, .78, .62, .5, .32, 'tint', '#ffffff'); m.add('up_engine_3', box(.36, .34, .2, .05, 3, 'gel', BLK, (0, Y0 - .24, .12)), [box(.3, .01, .02, .003, 1, 'chrome', SS, (0, Y0 - .415, .1 + i * .035)) for i in range(3)]); pipes('up_engine_5', m, (-.66, .66), z=.3, r=.06, L=.34)
bag('up_ballast_1', m, .0, 1.2, .3, .7, .2); bag('up_ballast_2', m, 0, -1.55, .5, .3, .2); bag('up_ballast_3', m, -.75, -1.5, .3, .8, .26); bag('up_ballast_4', m, .78, -1.55, .3, .7, .26); bag('up_ballast_5', m, 0, -.45, .42, .8, .34)
rack('up_tower_1', m, -.98, -.5, 1.45, -1); rack('up_tower_2', m, .98, -.5, 1.45, 1); board('up_tower_2', m, 1.1, -.5, 1.68); board('up_tower_3', m, -1.1, -.5, 1.68, '#2f6f73', mat='gel')
for x in (-.42, .42): speaker('up_tower_4_top', m, x, -.44, 1.9, .1, WHITE)
rows = [[(x, y, 2.2 + .1 * (1 - (x / .95) ** 2) + .05 * (1 - ((y + .5) / .9) ** 2)) for x in [lerp(-.95, .95, i / 14) for i in range(15)]] for y in [lerp(-1.4, .4, j / 10) for j in range(11)]]
m.add('up_tower_5_top', grid_rows(rows, mat='fabric', col='#23405a', to='up', ang=80).solid(.012), mir(tube([(.93, -1.38, 2.2), (.93, -.4, 2.12), (.93, .38, 2.2)], .013, 8, mat=A[0], col=A[1])))
tabs('up_hull_1', m, .72); hullbands(m, h, L, 'up_hull_2', 3, '#e0a030', 'gel', .018); hullbands(m, h, L, 'up_hull_3', 1, CR, 'gel', .026); m.add('up_hull_4', mir(box(.03, .8, .16, .01, 2, 'steel', '#c9ced2', (.62, -2.6, -.2))))
for sd in ('x', '-x'): m.add('up_hull_5', decal(ext([(-.9, -.1), (.5, -.1), (1.1, .16), (.9, .16), (.3, -.03), (-.9, -.03)], .002, 0), h, (3, .6, .3), sd, .005, flip=sd == '-x').paint('gel', '#e0a030'))
m.export('boats/bowrider.glb')
