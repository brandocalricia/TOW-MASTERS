# Redrock Run: layered sandstone.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
P = Pack('redrock.bin'); B = [(.5, .17, .08), (.62, .26, .12), (.42, .12, .06), (.72, .4, .22), (.56, .2, .09), (.8, .55, .36), (.36, .1, .055)]
def soft(a, b, x): t = min(max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t)
def ledges(bm, seed, amt=.12, f=3.2):  # hard and soft beds weather differently; the step between two beds runs over a few points, so it never saws
    for v in bm.verts:
        c = v.co; z = c.z * f + fbm(c, .5, 3, seed) * .8; b = math.floor(z); q = z - b; n = lambda b: n3((0, 0, b), 1.7, seed) * .6
        k = (n(b) + (n(b + 1) - n(b)) * soft(.5, 1, q) - .22 * math.exp(-((q - .9) / .16) ** 2)) * amt; r = Vector((c.x, c.y, 0)); l = r.length
        if l > .05: v.co += r / l * k * min(1, l * 1.5)
    return bm
for i in range(3):
    m = Model(f'solid_boulder_{i}'); s = (1.75, 1.6, 1.55)[i]; m.add(ledges(rock(i * 9 + 2, s, s * .95, 1.6, 5, 16, .72, .1, 1.2), i, .16, 3.5), 'redrock', B[1], paint=strata(B, i), jit=0)
    m.add(ledges(rock(i + 30, .7, .6, .55, 4), i, .08), 'redrock', B[0], paint=strata(B, i + 4), at=((-1, 1, .8)[i], (.9, -.9, 1)[i], .05), jit=0); waterline(m, .05, (.12, .045, .025), .3, .8); P.add(m, (1, .12), tri=True, ao=1.6)
for i in range(3):  # hoodoos: beds of hard and soft stone, each with its own outline, joints down the sides, a broad cap
    m = Model(f'solid_pillar_{i}'); r = random.Random(i + 3); beds = []; z = -.4
    while z < 7.6: t = r.uniform(.42, 1.05); hard = r.random() < .5; beds.append((z, t, (r.uniform(.93, 1.07) if hard else r.uniform(.72, .85)) * (1.06 - max(z, 0) * .04), r.uniform(0, 50), hard)); z += t
    beds += [(z, .5, .72, 60 + i, False), (z + .5, 1.0, 1.34, 70 + i, True)]; topz = z + 1.5
    def rad(a, z, i=i, beds=beds, topz=topz):
        ca, sa = math.cos(a), math.sin(a)
        if z < -.4: return 1.22 + .1 * fbm((ca, sa, z), .9, 3, i)
        for z0, t, R0, sd, hard in beds:
            if z < z0 + t or z0 == beds[-1][0]:
                q = min(1, (z - z0) / t); e = abs(2 * q - 1); joint = -.13 * max(0, math.cos(a * (3 + int(sd) % 3) + sd)) ** 14; out = .2 * fbm((ca, sa, sd), .9, 3, sd) + .07 * fbm((ca * 2, sa * 2, z * 1.2), 1.6, 4, i) + joint
                return R0 * (1 + out) * (1 - (.1 if hard else .05) * e ** (7 if hard else 3)) * (math.sqrt(max(0, 1 - max(0, (z - topz + .55) / .55) ** 2.4)) if z > topz - .55 else 1) + max(0, .3 - z) * .5
        return 0
    rows = [-4, -2.4, -1, -.4]
    for z0, t, *_ in beds: rows += [z0 + t * q for q in (.06, .16, .34, .5, .66, .84, .95)]
    rows += [topz - .14, topz - .05, topz - .01, topz]
    rows = sorted(set(round(q, 3) for q in rows)); n = 60
    def f(u, v, i=i): z = rows[round(v * (len(rows) - 1))]; a = u * 2 * pi; q = rad(a, z); o = .3 * math.sin(z * .5 + i * 2) * min(1, max(0, z / 3)); return (math.cos(a) * q + o * .5, math.sin(a) * q + o * .3, z + .05 * fbm((math.cos(a), math.sin(a), z), 1, 2, i + 5) * (0 < z < topz - .6))
    m.add(surf(f, n, len(rows) - 1, True), 'redrock', B[1], paint=strata(B, i + 9), jit=0)
    for k in range(6): a = k * 1.13 + i; s_ = r.uniform(.28, .55); m.add(ledges(rock(k + i * 7, s_ * 1.15, s_, s_ * .8, 3, 11, .72), k, .06), 'redrock', B[k], paint=strata(B, i), at=(math.cos(a) * 1.0, math.sin(a) * 1.0, r.uniform(-.12, .06)), jit=0)
    m.warp(lambda c, k=9.2 / topz: Vector((c.x, c.y, c.z * k)) if c.z > 0 else c)
    waterline(m, .1, (.12, .045, .025), .4, .8); P.add(m, (1, .14), tri=True, ao=2)
for size, (L, W, h) in RAMPS.items():
    for var in (0, 1):
        R.seed(var); m = Model(f'ramp_rockramp_{size}{var}'); sd = var * 5 + 2; col = strata(B, var + 11)
        def top(c, col=col): g = fbm(c, 1.5, 4, sd); return ((WHITE if c.y / L > .455 and g > -.5 else col(c + Vector((0, 0, c.y * .3 + g * .4)))[0]),)
        nx, ny = 36, 70
        def nick(y, sx): return .55 * max(0, fbm((y * 1.7, sx * 4, 2), 1, 4, sd) - .06) + .08 * max(0, n3((y * 5, sx, 0), 1, sd))  # pieces broken out of the rim
        def across(u, y): a = (u - .5) * 2; sx = -1 if a < 0 else 1; return sx * (min(abs(a), .94) * W / 2 / .94 * .955 + max(0, abs(a) - .94) / .06 * (W * .0225 - nick(y, sx)))
        m.add(surf(lambda u, v: (across(u, (v - .5) * L), (v - .5) * L, rampz((v - .5) * L, L, h) - .02 * max(0, abs(u - .5) * 2 - .9) * 10 - .006 * abs(fbm((u * W * 2, v * L * 2, 0), 1.5, 3, sd))), nx, ny), 'redrock', B[3], paint=top, jit=0)
        chevrons(m, L, W, h, 'redrock', (.95, .68, .33), ragged=1.1, nu=5, nv=22, lift=.007)
        def flank(sx):  # broken bedding planes dropping into the water
            Q = [0, .012, .03, .05, .075, .1, .118, .13, .15] + [.15 + .85 * q / 17 for q in range(1, 18)]
            def f(u, v):  # a hard cap bed with a broken rim and an undercut below it, then softer beds down into the water
                q = Q[round(u * (len(Q) - 1))]; y = (v - .5) * L; z1 = rampz(y, L, h) - .02; nk = nick(y, sx); cap = .26 + .07 * n3((y * .8, sx, 3), 1, sd); lay = .05 * n3((y * 1.7, sx, 7), 1, sd)
                if q <= .15:
                    t = q / .15; x = -nk + (nk + .1 + lay) * soft(0, .3, t) - .05 * math.exp(-((t - .5) / .1) ** 2) - (.2 + lay) * soft(.78, 1, t); z = z1 - .012 * (t > 0) - cap * t - .3 * nk * min(1, t * 6) * (1 - t)
                else:
                    t = (q - .15) / .85; z = (z1 - cap) * (1 - t) - 1.8 * t; b = z * 3.0 + fbm((0, y, 0), .6, 2, sd); i_ = math.floor(b); g = lambda i: abs(n3((i * 3.3, y * .9, sx), 1, sd)); x = -.1 + (.12 + .3 * (g(i_) + (g(i_ + 1) - g(i_)) * soft(.5, 1, b - i_))) * soft(0, .12, t) + .12 * fbm((sx, y, z), 1.6, 3, sd) * soft(0, .1, t) + .3 * t
                return (sx * (W / 2 + x), y, z)
            return surf(f if sx < 0 else (lambda u, v: f(u, 1 - v)), 25, ny)
        for sx in (-1, 1): m.add(flank(sx), 'redrock', B[0], paint=col, jit=0)
        def back(u, v): x = (u - .5) * (W + .3); z = h * (1 - v) - 1.8 * v - .02; b = math.floor(z * 3.4); return (x, L / 2 - (0 if v < .03 else .05 + .3 * abs(n3((x * .9, b * 2.1, 5), 1, sd)) * -1 + .0), z)
        m.add(surf(lambda u, v: back(1 - u, 1 - v), 30, 24), 'redrock', B[0], paint=col, jit=0)
        for k in range(9): a = R.choice((-1, 1)); y = R.uniform(-.25, .5) * L; m.add(rock(k + var * 9, .45, .4, .35, 3), 'redrock', B[k % 7], paint=col, at=(a * (W / 2 + R.uniform(.25, .5)), y, R.uniform(-.1, .1)), jit=0)
        for sx in (-1, 1): lantern(m, (sx * (W / 2 + .12), L * .47, h - .04), 1.5)
        waterline(m, .04, (.12, .045, .025), .25, .8); P.add(m, (1, .18), tri=True, ao=1.6)
for var in range(3):
    m = Model(f'rail_archrail_m{var}'); L = 4; sd = var * 3 + 1; col = strata(B, var + 20)
    def fin(u, v):  # a stone fin with a wind-cut window under it
        y = (v - .5) * L; a = u * 2 * pi; e = min(1, (L / 2 - abs(y)) * 1.6); win = .85 * math.exp(-(y / 1.15) ** 4); zt, zb = 0, -.34 - (1 - win / .85) * 3.4; c, s = math.cos(a), math.sin(a); z = (zt + zb) / 2 + (zt - zb) / 2 * math.copysign(abs(s) ** .35, s); w = .24 + .22 * min(1, max(0, -z - .1) / 1.2) + .1 * e * fbm((c, y, z), 1.6, 3, sd) * (z < -.06); return (math.copysign(abs(c) ** .5, c) * w, y, z)
    m.add(surf(fin, 28, 40, True), 'redrock', B[1], paint=lambda c, col=col: ((.86, .55, .32),) if c.z > -.015 else col(c), jit=0); P.add(m, (1, .25), tri=True)
m = Model('rail_archrail_e0'); m.add(rock(4, .42, .4, .3, 4, 12, .75, .08), 'redrock', B[0], paint=strata(B, 3), at=(0, .12, -.31), jit=0); P.add(m, (1, .3), tri=True)
m = Model('item_redrock')  # ammonite
def am(u, v): t = v * 3.3 * 2 * pi; g = math.exp(-.13 * (3.3 * 2 * pi - t)); a = u * 2 * pi; r = .15 * g * (1 + .09 * math.cos(t * 13)); c = .33 * g; return ((c + r * math.cos(a)) * math.cos(t), r * 1.05 * math.sin(a), (c + r * math.cos(a)) * math.sin(t))
m.add(surf(am, 16, 230, True), 'steel', (.85, .5, .2), jit=0, rough=1.3, emis=.05, paint=lambda c: ((1, .55, .2) if math.sin(math.atan2(c.z, c.x) * 13) > -.2 else (.3, .75, .6),)); P.add(m, (1, .4))
P.save()
