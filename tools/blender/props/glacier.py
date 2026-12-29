# Glacier Fjord: ice, snow and dark wet rock.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ice import *
P = Pack('glacier.bin'); SNOW, ICE = (.86, .9, .94), (.42, .68, .8)
def frost(m, z0=.25, amt=.45, sharp=.16):
    m.bm.normal_update()
    for v in m.bm.verts:
        a = v.normal.z + .5 * fbm(v.co, 2.4, 4, 1) - amt; k = sm(0, sharp, a) if v.co.z > z0 else 0; c = v[m.col]; v[m.col] = (*(c[i] * (1 - k) + SNOW[i] * k for i in range(3)), 1)
        if k > .5: v[m.mat] = (LAYERS.index('snow'), 0, .4, 1.1)
def icicles(m, pts, r=.035, lo=.12, hi=.5):
    for p in pts: l = R.uniform(lo, hi); m.add(cyl(r * R.uniform(.6, 1.2), l, 7, 0, r1=.003), 'snow', (.62, .8, .9), m=T(*p) @ Rot(x=pi + R.uniform(-.06, .06)), rough=.2)
# ---- bergs, each its own kind: 0 a leaning twin peak, 1 a tall tower with a broken foot, 2 a table that has cracked and tipped
at = lambda x, y, z, rx=0, ry=0, rz=0: T(x, y, z) @ Rot(rx, ry, rz)
KIND = (([(block(4, 1.3, 1.4, 2.1, (.24, .05), 7, .86), at(-.55, -.2, .8, .05, -.12, .3)), (block(9, .95, 1.05, 1.6, (.35, -.1), 5, .85), at(.85, .45, .5, -.1, .2, 1.1)), (block(14, 1.9, 1.6, .85, (0, 0), 6, .2), at(0, 0, -.45, 0, .06, .5)), (block(21, .5, .7, .55, (.1, 0), 4, .4), at(1.45, -.85, .1, .1, .1, .4))], [(block(31, .28, 1.6, 1.1, (0, 0), 2, .1), at(.38, .1, 1.75, 0, .42, .35))], dict(flute=.1, melt=.52)),
        ([(block(5, 1.05, 1.2, 2.15, (-.1, .12), 8, .5), at(-.35, .35, .95, .08, .07, .7)), (block(12, .75, .8, 1.15, (.2, .1), 5, .55), at(.85, -.7, .35, .1, .25, .2)), (block(17, 1.55, 1.85, .8, (0, 0), 6, .15), at(0, 0, -.45, .05, 0, .1)), (block(24, .6, .5, .7, (-.2, 0), 4, .5), at(-1.05, -1.0, .15, 0, .1, .9))], [(block(33, 1.5, .16, 1.4, (0, .2), 1, 0), at(-.9, -.35, 1.7, .5, 0, .8)), (block(35, .8, .6, .5, (0, 0), 3, .2), at(-1.5, .9, .45, 0, 0, .4))], dict(flute=.12, melt=.4)),
        ([(block(6, 1.55, 1.5, .8, (.05, .05), 6, .1), at(.05, .1, 1.2, .16, -.2, .2)), (block(13, 1.3, 1.25, .8, (0, 0), 5, .0), at(.05, .0, .25, .05, -.05, .6)), (block(18, 1.75, 1.7, .8, (0, 0), 6, .1), at(0, 0, -.5, 0, 0, .3)), (block(25, .55, .8, .75, (.3, 0), 4, .4), at(-1.35, .55, .4, 0, -.3, .1))], [(block(34, .13, 2.4, 1.1, (.25, 0), 0, 0), at(.55, 0, 1.9, .1, .1, .45)), (block(36, .7, .55, .32, (0, 0), 3, .1), at(1.35, -.9, .75, 0, 0, .5))], dict(flute=.07, melt=.62)))
for i, (add, cut, kw) in enumerate(KIND):
    m = Model(f'solid_iceberg_{i}'); berg(m, i * 3 + 2, add, cut, .055, 12500, **kw); berg_look(m, i * 3 + 2); tree = BVHTree.FromBMesh(m.bm); rr = random.Random(i); n = 0
    for _ in range(700):  # icicles where the ice hangs over
        p = Vector((rr.uniform(-2, 2), rr.uniform(-2, 2), .42)); h = tree.ray_cast(p, Vector((0, 0, 1)), 1.6)
        if h[0] is None or h[1].z > -.45 or n > 26: continue
        n += 1; l = min(rr.uniform(.1, .42), h[0].z - .3); m.add(cyl(rr.uniform(.018, .04), l, 6, 0, r1=.002), 'snow', (.62, .8, .9), m=T(h[0].x, h[0].y, h[0].z + .03) @ Rot(x=pi), rough=.2)
    for k in range(6): a = rr.uniform(0, 2 * pi); q = rr.uniform(1.95, 2.35); m.add(block(k + i * 9, .2 * rr.uniform(.5, 1.3), .15, .1, (.2, 0), 4, .3), 'snow', (.42, .66, .82), m=T(math.cos(a) * q, math.sin(a) * q, -.085) @ Rot(rr.uniform(-.3, .3), rr.uniform(-.3, .3), a), jit=.05, rough=.5)  # crumbs, too low to count as solid
    P.add(m, (1, .1), tri=True, ao=1.3, sharp=.5)
# ---- floes: a broken plate of sea ice, snow crust on top, edges pushed up into plates
for i in range(3):
    m = Model(f'solid_icefloe_{i}'); rr = random.Random(i * 3 + 1); A = sorted(2 * pi * (k + rr.uniform(-.3, .3)) / 8 for k in range(8)); C = [Vector((math.cos(a), math.sin(a))) * rr.uniform(1.12, 1.42) for a in A]
    def rad(a):
        d = Vector((math.cos(a), math.sin(a))); best = 1.4
        for k in range(8):
            p, q = C[k], C[(k + 1) % 8]; e = q - p; den = d.x * e.y - d.y * e.x
            if abs(den) < 1e-6: continue
            t = (p.x * e.y - p.y * e.x) / den; s = (p.x * d.y - p.y * d.x) / den
            if t > 0 and -.001 <= s <= 1.001: best = t
        return best + .05 * n3((d.x * 3, d.y * 3, i), 1) + .03 * n3((d.x * 9, d.y * 9, i), 1)
    prof = [(0, .27), (.35, .27), (.7, .26), (.9, .245), (.965, .22), (.985, .17), (.95, .15), (.995, .1), (.985, -.02), (.93, -.07), (1.0, -.16), (.95, -.34), (.75, -.5), (0, -.56)]; NP = len(prof) - 1
    def plate(u, v):
        k = min(NP - 1, int(v * NP)); t = v * NP - k; r0 = prof[k][0] * (1 - t) + prof[k + 1][0] * t; z = prof[k][1] * (1 - t) + prof[k + 1][1] * t; a = u * 2 * pi; R0 = rad(a) * r0; x, y = math.cos(a) * R0, math.sin(a) * R0
        z += (.05 * fbm((x, y, i), 1.6, 4, 2) + .035 * abs(math.sin(x * 3 + y * 5 + 2 * n3((x, y, 0), 1.4)))) * (v < .32) + .03 * n3((x * 4, y * 4, z * 6), 1); return (x * (1 + .025 * n3((x * 5, y * 5, z * 7), 1)), y, z)
    m.add(surf(plate, 88, 52, True), 'snow', ICE, jit=0)
    a = i * 2 + .4; line = Vector((math.cos(a), math.sin(a)))  # broken plates pushed up all over the middle
    for k in range(8):
        q = a + 2.4 * k; o = Vector((math.cos(q), math.sin(q))) * ((.72, .12, .74, .45, .7, .3, .76, .68)[k] + rr.uniform(-.04, .04)); b = box(rr.uniform(.35, .62), rr.uniform(.07, .12), rr.uniform(.3, .46), .015, 2); bmesh.ops.subdivide_edges(b, edges=b.edges, cuts=1)
        for v in b.verts: v.co += Vector((n3(v.co, 5, k), n3(v.co, 5, k + 9), n3(v.co, 5, k + 5))) * .035
        m.add(b, 'snow', ICE, m=T(o.x, o.y, .3) @ Rot(z=q + pi / 2 + rr.uniform(-.6, .6)) @ Rot(x=rr.uniform(-.75, .1), y=rr.uniform(-.4, .4)), jit=0)
    look(m, i + 5, .55, .2, .75); P.add(m, (1, .2), tri=True, ao=.8, sharp=.55)
# ---- wet black rock with cracks and lying snow
for i in range(3):
    m = Model(f'solid_rock_{i}'); b = rock(i * 3 + 70, 1.5, 1.4, 1.35, 5, 17, .7, .1)
    for v in b.verts: c = v.co; e = noise.voronoi(c * 1.1 + Vector((i * 5, 0, 0)))[0]; c -= c.normalized() * (.07 * (1 - sm(0, .1, e[1] - e[0])) + .03 * abs(fbm(c, 3, 3, i)))
    m.add(b, 'rock', (.1, .11, .125), at=(0, 0, -.05)); m.add(rock(i + 90, .6, .5, .5, 4), 'rock', (.09, .1, .11), at=(-.9, .8 - i * .7, 0)); waterline(m, .05, (.03, .035, .04)); frost(m, .5, .72); P.add(m, (1, .12), tri=True, ao=1.5, sharp=.6)
# ---- ramps: sawn ice blocks laid in bond, a groomed deck, a wind lip of snow, marker poles with flags
def courses(y, z, sd):
    """Blocks 1.05 x .46 m: how deep a point lies in a joint (0..1) and the number of its block."""
    r = math.floor((z + 4) / .46); q = (y + (r % 2) * .52 + 40) / 1.05 + .06 * n3((r * 3.1, y, sd), .7); c = math.floor(q); e = min((q - c) * 1.05, (1 - q + c) * 1.05, ((z + 4) / .46 - r) * .46, (1 - (z + 4) / .46 + r) * .46); return 1 - sm(.0, .035, e), h2(c, r, sd)
def wallcol(c, k, joint): return (mix(mix((.66, .82, .9), (.24, .55, .76), k), (.86, .9, .94) if joint > .5 else (.5, .74, .86), .6 * joint + .15 * (.5 + fbm(c, 2, 3, 4))),)
for size, (L, W, h) in RAMPS.items():
    for var in (0, 1):
        m = Model(f'ramp_ice_{size}{var}'); sd = var * 3 + 1; col = (.01, .06, .34) if var == 0 else (.62, .05, .025)
        def top(c, L=L, W=W):
            if c.y / L > .465: return (col,)
            g = fbm((c.x * 2.2, c.y * .22, 0), 1.3, 4, sd); s = fbm(c, .8, 4, sd + 5); t = mix((.50, .74, .86), (.24, .53, .72), .5 + g); return (mix(t, SNOW, sm(.35, .6, s * .7 + .62 * sm(.38, .5, abs(c.x) / W + .12 * s) + .5 * sm(.4, .5, -c.y / L))),)
        m.add(surf(lambda u, v: ((u - .5) * W, (v - .5) * L, rampz((v - .5) * L, L, h) - .012 * abs(math.sin(u * W * 9)) * 0), 40, 84), 'snow', ICE, paint=top, jit=0, rough=.34)
        chevrons(m, L, W, h, 'plain', col, rough=.55)
        def flank(sx):
            def f(u, v): y = (v - .5) * L; z1 = rampz(y, L, h) - .01; z = z1 - (z1 + 1.1) * u; j, k = courses(y, z, sd); return (sx * (W / 2 - .03 + (.05 * k - .055 * j + .02 * n3((y * 3, z * 3, sx), 1)) * sm(0, .05, u) + .04 * u), y, z)
            return surf(f if sx < 0 else (lambda u, v: f(u, 1 - v)), max(14, int((h + 1.1) * 13)), int(L * 13))
        for sx in (-1, 1):
            m.add(flank(sx), 'snow', ICE, paint=lambda c: (lambda j: wallcol(c, j[1], j[0]))(courses(c.y, c.z, sd)), jit=0, rough=.4)
            def lip(u, v, sx=sx): y = -L * .47 + v * L * .95; e = sm(0, .06, v) * sm(1, .97, v); a = pi * u; w = (.17 + .05 * n3((y * 1.6, sx, sd), 1)) * e + .005; t = (.13 + .055 * n3((y * 2.3, sx, sd + 3), 1) + .02 * n3((y * 8, u * 3, sd), 1)) * e; return (sx * (W / 2 - .02) - math.cos(a) * w * sx, y, rampz(y, L, h) - .03 + math.sin(a) ** .8 * t)
            m.add(surf(lip if sx > 0 else (lambda u, v: lip(1 - u, v)), 9, int(L * 9)), 'snow', SNOW, jit=0)
            m.add(tube([(sx * (W / 2 + .12), L * .48, h - .4), (sx * (W / 2 + .12), L * .48, h + .62)], .024, 10), 'plain', (.85, .2, .02)); beacon(m, h + .6, .055, (1, .5, .1), False, sx * (W / 2 + .12), L * .48)
            for z0 in (.1, .28): m.add(torus(.026, .008, 12, 6), 'plain', (.8, .78, .72), at=(sx * (W / 2 + .12), L * .48, h + z0))
            f = lambda u, v, sx=sx: (sx * (W / 2 + .12) + .05 * math.sin(u * 7) * u, L * .48 + .022 + u * .34, h + .56 - .02 * u - v * (.2 - .12 * u))
            m.add(surf(f, 10, 4, thick=.006), 'plain', col, jit=0)
        def back(u, v): x = (u - .5) * W; z = h - .01 - (h + 1.1) * v; j, k = courses(x + 3, z, sd + 9); return (x, L / 2 + (.05 * k - .055 * j + .015 * n3((x * 3, 1, z * 3), 1)) * sm(0, .04, v), z)
        m.add(surf(lambda u, v: back(1 - u, 1 - v), int(W * 11), int((h + 1.1) * 12)), 'snow', ICE, paint=lambda c: (lambda j: wallcol(c, j[1], j[0]))(courses(c.x + 3, c.z, sd + 9)), jit=0, rough=.4)
        m.add(surf(lambda u, v: ((.5 - u) * W, -L / 2 - .1 * v + .02, -.005 - 1.05 * (1 - v)), 20, 6), 'snow', ICE, paint=lambda c: ((.3, .56, .72),), jit=0, rough=.4)
        icicles(m, [(-W / 2 + W * (k + .5 + .3 * R.uniform(-1, 1)) / 22, L / 2 + .05, h - .05) for k in range(22)]); m.add(tube([(-W / 2, L / 2 + .015, h - .01), (W / 2, L / 2 + .015, h - .01)], .035, 8, True, .3, 5), 'snow', SNOW, jit=0)
        P.add(m, (1, .18), tri=True, ao=1.2, sharp=.6)
# ---- rail: a sawn beam of ice standing on ice, blue inside, frosted on its shoulders
for var in range(3):
    m = Model(f'rail_icerail_m{var}'); L = 4; sd = var + 1
    def fin(u, v):
        y = (v - .5) * L; a = u * 2 * pi; win = math.exp(-(y / 1.25) ** 4); zb = -.3 - (1 - win) * 3.2; c, s = math.cos(a), math.sin(a); z = zb / 2 - zb / 2 * math.copysign(abs(s) ** .3, s); e = min(1, (L / 2 - abs(y)) * 2); w = .23 + .3 * min(1, max(0, -z - .15)) + .1 * e * fbm((c, y * 2, z * .5), 1.6, 3, sd) * (z < -.05)
        if z < -.12: w -= e * (.05 * max(0, .5 - f1((c * .3, y, z), 2.1, sd)) + .022 * (1 - sm(0, .05, abs((z * 1.55) % 1 - .5) / 1.55)))
        w -= .012 * (1 - sm(0, .02, abs(abs(y) - L / 2 + .012))); return (math.copysign(abs(c) ** .45, c) * w, y, z)
    def tone(c): k = .5 + .5 * fbm(c, 1.1, 3, sd); return ((mix((.80, .9, .95), SNOW, .5 + n3(c, 3, sd)) if c.z > -.03 else mix(mix((.62, .82, .91), (.16, .46, .72), sm(.1, .9, k + .25 * sm(-.2, -1.4, c.z))), SNOW, .5 * sm(-.1, -.02, c.z))),)
    m.add(surf(fin, 44, 64, True), 'snow', ICE, paint=tone, jit=0, rough=.3)
    icicles(m, [(R.uniform(-.13, .13), R.uniform(-.95, .95), -.27) for _ in range(12)], .035, .12, .5); P.add(m, (1, .3), tri=True, ao=1.2, sharp=.6)
m = Model('rail_icerail_e0'); m.add(body(9, .32, .34, .24, .34, 7, 4, .03, 0), 'snow', ICE, at=(0, .1, -.24), jit=0); look(m, 3, .6, -1, .4); m.add(cyl(.026, .55, 10, .004), 'plain', (.85, .2, .02), at=(.32, .1, -.4)); m.add(torus(.028, .008, 12, 6), 'plain', (.8, .78, .72), at=(.32, .1, .02)); P.add(m, (1, .4), tri=True)
m = Model('item_glacier')  # ice crystal star
for i in range(6):
    A = Rot(y=i * pi / 3); m.add(cyl(.05, .56, 6, .0, r1=.035), 'steel', (.55, .85, 1), m=A, rough=.5, emis=.15, jit=0); m.add(cyl(.06, .14, 6, 0, r1=.0), 'steel', (.7, .92, 1), m=A @ T(0, 0, .55), rough=.4, emis=.25, jit=0)
    for z, l in ((.24, .2), (.4, .14)):
        for s in (-1, 1): m.add(cyl(.032, l, 6, 0, r1=.012), 'steel', (.6, .88, 1), m=A @ T(0, 0, z) @ Rot(y=s * 1.0), rough=.5, emis=.15, jit=0)
m.add(rock(3, .13, .1, .13, 2, 8, .7, 0), 'plain', (.5, .85, 1), emis=.8, jit=0); P.add(m, (1, .6)); P.save()
