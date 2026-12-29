# Storm Front's ships and sea machines. blender --background --factory-startup --python tools/blender/props/ships.py [-- name,name]
# then: node tools/pack-props.ts      Old outline of every piece is kept: size, origin and where the bow points.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shipkit import *; from shipkit import _strip
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(max((x - a) / (b - a), 0), 1))
WHITE, CREAM, GRIME = (.66, .65, .6), (.6, .55, .42), (.42, .41, .38)
# ------------------------------------------------------------------ the tanker: 118 m, bow forward
def tanker():
    m = Machine('freighter'); L2, B = 59.0, 9.0; HULL, BOOT, DECK, MAST = (.045, .1, .15), (.36, .055, .035), (.3, .1, .06), (.62, .5, .24)
    main = lambda y: 8.7 + .9 * ss(20, 44, y) + .5 * ss(-30, -58, y); fc = lambda y: ss(42.6, 44.2, y)  # deck line, and the raised forecastle
    top = lambda y: main(y) + fc(y) * (2.5 + .9 * ss(44, 59, y)) + .25
    bow = lambda z: 52.2 + 6.8 * (min(max(z, 0), 12.6) / 12.6) ** 1.25 + (1.6 * math.sin(pi * min(max((z + 4.6) / 4.4, 0), 1)) if z < 0 else 0); aft = lambda z: -59 + (6.5 * ((2.4 - z) / 2.4) ** 1.6 if 0 < z < 2.4 else 6.5 + 3 * min(1, -z / 4) if z <= 0 else 0)
    def half(y, z):
        k = min(max(z / 12, 0), 1); d = max(bow(z) - y, 0); Le = 27 - 13 * k; a = min(d / Le, 1); f = (1 - (1 - a) ** (2.1 + .5 * k)) ** (.82 - .2 * k); e = max(y - aft(z), 0); w0 = .3 + .58 * ss(-1, 6, z); g = w0 + (1 - w0) * ss(0, 24, e); g *= (1 - (1 - min(e / 3.2, 1)) ** 2.6) ** .42
        b = B * f * g; return b * (1 - (1 - min((z + 4.48) / 2.2, 1)) ** 2.4) ** .45 if z < -2.28 else b
    t = [0]; [t.append(t[-1] + q) for q in [.5, .6, .8, 1.1, 1.5, 2, 2.6, 3.2] + [4.1] * 20 + [3, 2.4, 1.9, 1.5, 1.2, 1, .8, .6, .45, .3]]; t = [q / t[-1] for q in t]
    def side(sx, z0, z1, n, tint, cell='hull', inset=0, off=0):
        rows = []; H = []
        for j in range(n + 1):
            r = []; hh = []
            for q in t:
                y = -L2 + q * 2 * L2; zt = z1(y) if callable(z1) else z1; zb = z0(y) if callable(z0) else z0; z = zb + (zt - zb) * j / n; yy = aft(z) + q * (bow(z) - aft(z)); r.append((sx * max(half(yy, z) - inset + off, 0), yy, z)); hh.append(z)
            rows.append(r); H.append(hh)
        inn = -1 if inset else 1; return sheet(rows, lambda i, j: suv(cell, (L2 - rows[j][i][1]) / 118, 1 - (top(rows[j][i][1]) - H[j][i]) / 14), lambda c: (inn * sx, inn * (.35 if c.y > 30 else -.6 if c.y < -52 else 0), 0))
    for sx in (-1, 1):
        m.p(side(sx, 2.15, top, 7, HULL), HULL, .95); m.p(side(sx, 1.9, 2.15, 1, WHITE), WHITE, .9); m.p(side(sx, -4.48, 1.9, 6, BOOT), BOOT, 1.1)
        m.p(side(sx, lambda y: main(y) + fc(y) * 2.2, top, 1, HULL, inset=.14), (.12, .15, .16), 1)
        E = [(sx * max(half(y, top(y)) - .05, 0), y, top(y) + .03) for q in t for y in [aft(9) + q * (bow(12) - aft(9))]]; m.t(poly_tube(E, .11, 6), 'plain', (.1, .14, .16), wear=.6)
        # fender strake, draught marks, load line
        for z, y0, y1 in ((6.4, -46, 40),): m.t(poly_tube([(sx * (half(y0 + (y1 - y0) * i / 26, z) + .03), y0 + (y1 - y0) * i / 26, z) for i in range(27)], .16, 6), 'paintrust', HULL, wear=1)
        at_ = lambda y0, z0, s=sx: (lambda x, z: (s * (half(y0 + s * x, z0 + z) + .035), y0 + s * x, z0 + z)); out = lambda c, s=sx: (s, 0, 0)
        stencil(m, letters('KESTREL BAY', 1.7, 1.12), at_(43.5, 9.7), WHITE, out)
        for y0 in (47, 0, -50):
            for k in range(5): stencil(m, letters(str(3 + k * 2), .42, cut=0), at_(y0, 2.6 + k * .85), WHITE, out)
        ringp = [(math.cos(a) * r_, math.sin(a) * r_) for a in [2 * pi * i / 20 for i in range(21)] for r_ in (.62, .5)]; bm = bmesh.new(); V = [bm.verts.new((x, 0, z)) for x, z in ringp]; [bm.faces.new((V[i * 2], V[i * 2 + 1], V[i * 2 + 3], V[i * 2 + 2])) for i in range(20)]; stencil(m, bm, at_(4, 3.6), WHITE, out)
        for x0, z0, w, h in ((0, 0, 1.9, .1), (2.2, 0, .1, 1.7), (2.65, .8, .8, .09), (2.65, .4, .8, .09), (2.65, -.1, .8, .09), (2.65, -.6, .8, .09)): bm = bmesh.new(); bm.faces.new([bm.verts.new((x0 + a, 0, z0 + b)) for a, b in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]); stencil(m, bm, at_(4, 3.6), WHITE, out)
        # anchor in its pocket, hawse pipe and the rust below it
        ya, za = 48.6, 8.2; b = half(ya, za); nrm = Vector((sx, .42, -.18)).normalized(); M = T(sx * b, ya, za) @ nrm.to_track_quat('-Y', 'Z').to_matrix().to_4x4()
        m.t(torus(.62, .16, 16, 7), 'paintrust', (.06, .1, .13), m=M @ Rot(x=pi / 2) @ T(0, 0, 0)); m.t(cyl(.5, .1, 14, 0), 'plain', (.01, .01, .01), m=M @ Rot(x=pi / 2) @ T(0, 0, -.02), wear=0)
        m.t(poly_tube([(0, -.25, .1), (0, -.3, -1.75)], .13, 7), 'rust', (.14, .1, .08), m=M); m.t(prism([(-.2, -.24), (.2, -.24), (.14, .22), (-.14, .22)], 1.5, .05, 1), 'rust', (.14, .1, .08), m=M @ T(0, -.32, -1.85))
        for q in (-1, 1): m.t(prism([(-.1, 0), (.12, 0), (.03, 1.25), (-.03, 1.25)], .34, .04, 1), 'rust', (.15, .1, .08), m=M @ T(q * .62, -.42, -1.8) @ Rot(y=q * .5, x=.12))
        m.t(cyl(.2, .5, 10, .04), 'rust', (.12, .09, .07), m=M @ T(0, -.28, .15) @ Rot(x=0))
    # decks
    Y = [-58.8 + i * 2.55 for i in range(41)]; out_ = lambda ys, z: [(half(y, z(y)) - .1, y, z(y)) for y in ys]
    def deck(y0, y1, z, n, tint=DECK):
        rows = [[(s * (half(y, z(y)) - .12), y, z(y) + .1 * (1 - s * s)) for s in (-1, -.66, -.33, 0, .33, .66, 1)] for y in [y0 + (y1 - y0) * i / n for i in range(n + 1)]]; m.p(sheet(rows, lambda i, j: suv('deck', rows[j][i][1] / 64 + 3, 1 - abs(rows[j][i][0]) / 14), UP), tint, 1.1)
    deck(-58.95, 43.6, main, 44); fz = lambda y: main(y) + 2.45; deck(43.4, 57.9, fz, 9, (.27, .12, .08))
    b = half(43.5, 10); m.p(walls([(-b, 43.4), (b, 43.4), (b, 43.7), (-b, 43.7), (-b, 43.4)], main(43.5), fz(43.5) + .02), (.42, .42, .38)); [m.p(panel(.95, 1.95, 'door'), (.4, .42, .4), m=face(x, 43.36, main(43.4) + 1.15, '-y')) for x in (-3.4, 3.4)]
    stairs(m, (-5.2, 41.6, main(42)), (-5.2, 43.5, fz(43.5))); stairs(m, (5.2, 41.6, main(42)), (5.2, 43.5, fz(43.5)))
    # main deck: stiffeners across, cargo pipes, catwalk, manifold, crane, vents, hatches
    for i in range(14): y = -26 + i * 5.1; m.t(box(2 * half(y, 9) - 1.2, .34, .42, .04, 1), 'paintrust', (.3, .11, .07), at=(0, y, main(y) + .28), wear=.8)
    pipes = [(-3.5, .3), (-2.75, .3), (-2.05, .24), (1.0, .3), (1.75, .3), (2.5, .3), (3.15, .2), (3.6, .14), (-4.1, .14)]; PC = [(.45, .43, .38), (.45, .43, .38), (.5, .3, .1), (.44, .43, .39), (.44, .43, .39), (.35, .1, .06), (.13, .28, .2), (.5, .42, .12), (.4, .06, .04)]
    for k, (x, r) in enumerate(pipes):
        z = 1.05 + r; m.t(poly_tube([(x, -29, main(0) + z)] + [(x, -20 + i * 10, main(-20 + i * 10) + z) for i in range(6)] + [(x, 38 - k % 3, main(38) + z), (x, 39 - k % 3, main(39) + z - .5), (x, 39.2 - k % 3, main(39) + .1)], r, 8), 'paintrust' if k in (2, 5) else 'plain', PC[k], wear=.2)
        for i in range(9): y = -27 + i * 7.4 + k * .35; m.t(cyl(r * 1.5, .13, 8, 0), 'steel' if k % 2 else 'paintrust', (.3, .25, .2), m=T(x, y, main(y) + z) @ Rot(x=pi / 2), wear=.5)
        if r > .2:
            for y in (-14 + k * 1.7, 22 + k * 1.3): m.t(cyl(r * 1.15, .5, 8, 0), 'plain', (.5, .07, .04), at=(x, y, main(y) + z)); m.t(torus(.3, .04, 8, 3), 'plain', (.5, .07, .04), at=(x, y, main(y) + z + .85)); m.t(poly_tube([(x, y, main(y) + z + .4), (x, y, main(y) + z + .86)], .05, 4), 'steel', (.4, .4, .4))
    for i in range(12): y = -25 + i * 5.6; [m.t(box(3.0, .16, .14, 0), 'paintrust', (.32, .12, .08), at=(x, y, main(y) + .98)) for x in (-3, 2.4)]; [m.t(box(.14, .14, .95, 0), 'paintrust', (.32, .12, .08), at=(x, y, main(y) + .5)) for x in (-4.3, -1.7, .9, 3.8)]
    cat = lambda y: main(y) + 2.55
    for x, w in ((-.35, 1.25),):
        ys = [-30 + i * 6.7 for i in range(12)]; m.p(sheet([[(x - w / 2, y, cat(y)), (x + w / 2, y, cat(y))] for y in ys], lambda i, j: suv('grille', i, j % 2), UP), (.36, .37, .35)); m.p(sheet([[(x - w / 2, y, cat(y) - .05), (x + w / 2, y, cat(y) - .05)] for y in ys], lambda i, j: suv('grille', i, j % 2), lambda c: (0, 0, -1)), (.2, .2, .2))
        for q in (-w / 2, w / 2): m.t(poly_tube([(x + q, y, cat(y) - .08) for y in ys], .09, 4), 'plain', (.4, .4, .37)); rail(m, [(x + q, y, cat(y)) for y in ys], 1, 2.24, (.62, .5, .12))
        for y in ys[1:]: [m.t(poly_tube([(x + q, y, main(y)), (x + q, y, cat(y))], .07, 5), 'plain', (.4, .4, .37)) for q in (-w / 2, w / 2)]
    for y in (3.2, 4.6, 6.0, 7.4):  # manifold: crossover lines with blank flanges over drip trays
        z = main(y) + 1.95; m.t(poly_tube([(-7.3, y, z), (7.3, y, z)], .3, 10), 'paintrust', (.42, .4, .36)); [m.t(cyl(.52, .2, 12, 0), 'steel', (.35, .33, .3), m=T(x, y, z) @ Rot(y=pi / 2)) for x in (-7.4, -6.6, 6.4, 7.2)]; [m.t(cyl(.42, .6, 8, 0), 'plain', (.5, .07, .04), at=(x, y, z - .15)) for x in (-5.6, 5.6)]; [m.t(torus(.32, .045, 8, 3), 'plain', (.5, .07, .04), at=(x, y, z + .85)) for x in (-5.6, 5.6)]; [m.t(poly_tube([(x, y, z), (x, y, z + .86)], .05, 4), 'steel', (.4, .4, .4)) for x in (-5.6, 5.6)]
    for sx in (-1, 1): m.t(box(2.2, 6.6, .5, .03, 1), 'paintrust', (.3, .12, .07), at=(sx * 7.2, 5.3, main(5) + .75)); [m.t(box(.16, .16, 1.4, 0), 'paintrust', (.3, .12, .07), at=(sx * x, y, main(5) + .6)) for x in (6.3, 8.1) for y in (2.3, 5.3, 8.3)]
    for sx, yaw in ((1, .2), (-1, pi - .25)):  # hose cranes, jibs at rest
        x0 = sx * 5.2; y0 = -2.6 if sx > 0 else 13; zc = main(y0); m.t(cyl(.72, 5.2, 18, .04), 'paintrust', MAST, at=(x0, y0, zc)); m.t(cyl(.95, .3, 18, .03), 'paintrust', MAST, at=(x0, y0, zc + 5.1)); M = T(x0, y0, zc + 5.4) @ Rot(z=yaw)
        m.t(box(1.7, 2.1, 1.7, .12, 2), 'paintrust', MAST, m=M @ T(0, -.3, .85)); m.p(panel(1, 1.1, 'louvre'), (.55, .44, .2), m=M @ T(0, -1.36, .85)); m.t(box(1, 1.1, 1.5, .1, 2), 'plain', (.02, .03, .035), m=M @ T(1.2, .3, .9), rough=.2)
        J = [Vector((0, .6, 1.2)), Vector((0, 12.6, 3.2))]; m.t(prism([(0, -.45), (12.2, -.18), (12.2, .22), (0, .5)], .62, .05, 1), 'paintrust', MAST, m=M @ T(0, .6, 1.3) @ Rot(x=.16)); m.t(poly_tube([(0, -.6, 1.6), (0, -.2, 3.2), (0, 12.2, 3.55)], .035, 4), 'steel', (.12, .12, .12), m=M); m.t(poly_tube([(0, .7, .4), (0, 4.2, 1.55)], .16, 8), 'steel', (.6, .6, .6), m=M); m.t(poly_tube([(0, 12.4, 3.2), (0, 12.4, .6)], .03, 4), 'steel', (.1, .1, .1), m=M); m.t(box(.4, .3, .7, .06, 1), 'plain', (.6, .4, .03), m=M @ T(0, 12.4, .3))
    for i in range(6):
        y = -21 + i * 11
        for sx in (-1, 1):
            z = main(y); m.t(cyl(.85, .85, 14, 0), 'paintrust', (.32, .12, .08), at=(sx * 5.9, y, z)); m.t(lathe(smooth_profile([(.98, 0), (.95, .1), (.6, .24), (0, .3)], 1), 14), 'plain', (.5, .47, .4), at=(sx * 5.9, y, z + .85)); m.t(torus(.32, .04, 8, 3), 'steel', (.4, .4, .4), at=(sx * 5.9, y, z + 1.32))
            m.t(poly_tube([(sx * 7.3, y + 3, z), (sx * 7.3, y + 3, z + 3.1)], .13, 6), 'plain', (.6, .58, .5)); m.t(cyl(.27, .34, 8, 0), 'plain', (.5, .07, .04), at=(sx * 7.3, y + 3, z + 3.05)); m.t(cyl(.45, .22, 8, 0), 'paintrust', (.32, .12, .08), at=(sx * 7.3, y + 3, z))
    E = lambda y0, y1, n, z, s: [(s * (half(y0 + (y1 - y0) * i / n, z(0)) - .28), y0 + (y1 - y0) * i / n, z(y0 + (y1 - y0) * i / n)) for i in range(n + 1)]
    for s in (-1, 1): rail(m, E(-57.5, 43, 34, main, s), 1.1, 1.5); [m.t(poly_tube([(s * (half(y, 9) - .7), y + q, main(y)), (s * (half(y, 9) - .7), y + q, main(y) + .62)], .2, 7, True), 'paintrust', (.12, .12, .12)) for y in (-55, -24, -8, 16, 31, 40) for q in (-.5, .5)]; [m.t(box(.7, 1.7, .12, .02, 1), 'paintrust', (.14, .14, .14), at=(s * (half(y, 9) - .7), y, main(y) + .07)) for y in (-55, -24, -8, 16, 31, 40)]
    m.t(poly_tube([(-7, -58, main(-58)), (-3, -58.5, main(-58)), (0, -58.6, main(-58))], .01, 3), 'plain', WHITE); rail(m, [(-7.2, -57.6, main(-58)), (-5, -58.3, main(-58)), (0, -58.6, main(-58)), (5, -58.3, main(-58)), (7.2, -57.6, main(-58))], 1.1, 1.4)
    def winch(x, y, z, ry=0):
        M = T(x, y, z) @ Rot(z=ry); m.t(box(3.2, 1.6, .22, .03, 1), 'paintrust', (.12, .2, .18), m=M @ T(0, 0, .1)); m.t(cyl(.55, 1.5, 14, .02, bseg=1), 'wood', (.42, .36, .26), m=M @ T(-.3, 0, .95) @ Rot(y=pi / 2)); [m.t(cyl(.85, .1, 16, .02, bseg=1), 'paintrust', (.12, .22, .2), m=M @ T(q, 0, .95) @ Rot(y=pi / 2)) for q in (-.4, 1.2)]; m.t(box(.9, 1.1, 1.1, .08, 2), 'paintrust', (.12, .22, .2), m=M @ T(-1.05, 0, .7)); m.t(cyl(.34, .7, 12, .05), 'steel', (.4, .4, .38), m=M @ T(1.35, 0, .95) @ Rot(y=pi / 2))
    winch(-3.2, 47, fz(47)); winch(3.2, 47, fz(47)); winch(-3.6, -54, main(-54)); winch(3.6, -54, main(-54)); winch(0, 40.6, main(41))
    for s in (-1, 1):  # chain from the windlass to the hawse pipe, mushroom vents
        for i in range(12): t_ = i / 11; p_ = Vector((s * 3.2, 48.1, fz(48) + .75)).lerp(Vector((s * 4.4, 50.6, fz(50) + .1)), t_); m.t(torus(.17, .06, 6, 3), 'rust', (.12, .09, .07), m=T(*p_) @ Rot(z=.5 * s) @ Rot(y=0 if i % 2 else pi / 2) @ S(1, 1.5, 1))
        m.t(cyl(.3, 1.2, 12, .02, bseg=1), 'plain', (.5, .5, .45), at=(s * 5.6, 45.2, fz(45))); m.t(lathe(smooth_profile([(.3, 0), (.6, .06), (.56, .24), (0, .42)], 3), 14), 'plain', (.5, .5, .45), at=(s * 5.6, 45.2, fz(45) + 1.1)); [m.t(poly_tube([(s * (half(y, 11) - .8), y + q, fz(y)), (s * (half(y, 11) - .8), y + q, fz(y) + .65)], .19, 7, True), 'paintrust', (.1, .1, .1)) for y in (49.5, 53) for q in (-.45, .45)]
    # foremast
    zf = fz(50); m.t(poly_tube([(0, 50, zf), (0, 50, zf + 8), (0, 50, 25.2)], .3, 10), 'plain', WHITE); [m.t(poly_tube([(0, 50, zf + 7), (s * 1.8, 48.3, zf)], .12, 7), 'plain', WHITE) for s in (-1, 1)]; m.t(cyl(.8, .08, 12, 0), 'plain', GRIME, at=(0, 50, 19.5)); rail(m, [(math.cos(a) * .8, 50 + math.sin(a) * .8, 19.55) for a in [2 * pi * i / 8 for i in range(9)]], .95, 9, WHITE); ladder(m, 0, 49.62, zf, 19.5, .4, tint=(.5, .5, .47)); m.t(box(1.8, .1, .1, 0), 'plain', WHITE, at=(0, 50, 22.4)); lamp(m, (0, 50.32, 24.9), .3, glow=.94); lamp(m, (0, 50.36, 19.1), .2)
    for s in (-1, 1): m.t(box(.5, .3, .4, .05, 1), 'plain', (.2, .2, .2), m=T(s * .55, 49.7, 19.8) @ Rot(x=-.5)); m.t(cyl(.17, .03, 10, 0), 'plain', (1, .86, .62), m=T(s * .55, 49.52, 19.72) @ Rot(x=pi / 2 - .5), glow=.9)
    # ------------- the house: five tiers, bridge with wings, funnel, lifeboat
    z = main(-40); W, y0, y1 = 14.4, -48.5, -36.4; H = 2.75; bases = [(15.6, -50.5, -35.2), (14.6, -49, -35.8), (14.0, -48.4, -36.3), (13.4, -47.8, -36.6)]
    for i, (w, a, b) in enumerate(bases):
        c = (a + b) / 2; ring_ = [(x, y + c) for x, y in rrect(w, b - a, .55)]; z1 = z + H; bm = walls([(x, y - c) for x, y in ring_], z, z1, i * .17, top=.99 - .1 * (i % 3)); m.p(bm, WHITE, .95, m=T(0, c, 0))
        o = [(x, y + c) for x, y in rrect(w + 1.1, b - a + 1.1, .8)]; m.p(plate(o, z1 + .1), (.17, .24, .2), 1.1); m.p(plate(o, z1 - .06, down=True), GRIME); m.t(poly_tube([(x, y, z1 + .02) for x, y in o], .1, 5), 'plain', WHITE)
        if i < 4: q = [(x, y + c) for x, y in rrect(w + .9, b - a + .9, .7, 2)]; rail(m, [(x, y, z1 + .1) for x, y in q], 1.05, 1.5, WHITE)
        for x in [-w / 2 + 1.5 + k * (w - 3) / 5 for k in range(6) if i != 2 or k in (0, 5)]: window(m, face(x, b + .01, z + 1.6, 'y'), .62, .78, lit=(k_ := (i * 7 + int(x * 3)) % 5) == 0)
        for s, d in ((1, 'x'), (-1, '-x')):
            for k in range(6): yy = a + 1.6 + k * (b - a - 3) / 5; (window(m, face(s * (w / 2 + .01), yy, z + 1.6, d), .55, .7, lit=(i * 5 + k * 3 + s) % 6 == 0) if k != 1 else m.p(panel(.85, 1.9, 'door'), (.5, .5, .46), m=face(s * (w / 2 + .03), yy, z + 1.05, d)))
        for x in (-4.2, 4.2): window(m, face(x, a - .01, z + 1.6, '-y'), .6, .7, lit=i == 2)
        m.p(panel(1.4, 1.2, 'louvre'), (.5, .5, .46), m=face(1.6, a - .03, z + 1.5, '-y')); lamp(m, (w / 2 - 1, b + .16, z + 2.45), .13); lamp(m, (-w / 2 + 1, b + .16, z + 2.45), .13)
        if i < 4: stairs(m, (w / 2 + .1 - (0 if i % 2 else 0) - .1 + .55, a + 5.6, z1 + .1), (bases[i + 1][0] / 2 + .55, a + 7.3, z1 + H + .05), .7) if False else None; stairs(m, (3.2 if i % 2 else -3.2, a - .45, z1 - H + (.1 if i else 0)), ((0.2 if i % 2 else -.2), a - .45, z1 + .1), .75, WHITE)
        z = z1 + .1
    sgn = letters('NO SMOKING', 1.3, 1.12, cut=0); m.t(sgn, 'plain', (.6, .03, .02), m=face(0, bases[2][2] + .06, main(-40) + 2 * (H + .1) + 1.78, 'y') , wear=0)
    # bridge
    zb = z; w, a, b = 12.4, -44.6, -37.2; c = (a + b) / 2; m.p(walls([(x, y) for x, y in rrect(w, b - a, .7)], zb, zb + 1.05, .4), WHITE, m=T(0, c, 0)); ro = [(x, y + c) for x, y in rrect(w - .15, b - a - .15, .65, 3)]; ru = [(x * 1.03, (y - c) * 1.06 + c) for x, y in ro]
    m.t(sheet([[(x, y, zb + 1.05) for x, y in ro], [(x, y, zb + 2.15) for x, y in ru]], lambda i, j: (i * .7, j), lambda q: (q.x, q.y - c, 0)), 'plain', (.012, .022, .028), rough=.1, wear=0, jit=0)
    P_ = [Vector(p) for p in ro]; seg_ = [0]; [seg_.append(seg_[-1] + (q - p).length) for p, q in zip(P_, P_[1:])]; n = 26
    for k in range(n):
        d = seg_[-1] * k / n; i = max(j for j in range(len(P_)) if seg_[j] <= d); i = min(i, len(P_) - 2); f = (d - seg_[i]) / max(seg_[i + 1] - seg_[i], 1e-6); p, q = P_[i].lerp(P_[i + 1], f), Vector(ru[i]).lerp(Vector(ru[i + 1]), f); m.t(poly_tube([(p.x * 1.004, (p.y - c) * 1.006 + c, zb + 1), (q.x * 1.004, (q.y - c) * 1.006 + c, zb + 2.2)], .06, 4), 'plain', WHITE, wear=0)
    m.p(walls([(x * 1.04, y * 1.07) for x, y in rrect(w - .15, b - a - .15, .65)], zb + 2.15, zb + 2.75, .1), WHITE, m=T(0, c, 0)); rf = [(x, y + c) for x, y in rrect(w + 1, b - a + 1.2, .9, 2)]; m.p(plate(rf, zb + 2.85), (.17, .24, .2)); m.p(plate(rf, zb + 2.68, down=True), GRIME); m.t(poly_tube([(x, y, zb + 2.77) for x, y in rf], .1, 5), 'plain', WHITE); rail(m, [(x * .95, (y - c) * .95 + c, zb + 2.85) for x, y in rf], 1, 1.5, WHITE)
    for k in range(5): m.t(ball(.35, 8, 6), 'plain', (1, .72, .4), at=(-4 + k * 2, b - 1.2, zb + 1.75), glow=.35, wear=0) if False else None
    for s in (-1, 1):  # wings
        x0, x1 = s * 6, s * 9.45; m.t(box(3.5, 2.8, .22, .04, 1), 'plain', WHITE, at=(s * 7.75, b - 1.5, zb - .02)); wr = [(x0, b - .15), (x1, b - .15), (x1, b - 2.9), (x0, b - 2.9)]; m.p(sheet([[(x, y, q) for x, y in wr] for q in (zb, zb + 1.1)], lambda i, j: suv('wall', i * .1 + .3, .6 + j * .27), lambda q: (q.x - s * 7.7, q.y - b + 1.5, 0)), WHITE); m.p(sheet([[(x * .995, y, q) for x, y in ((x0, b - .23), (x1 - s * .08, b - .23), (x1 - s * .08, b - 2.8), (x0, b - 2.8))] for q in (zb + .1, zb + 1.1)], lambda i, j: suv('wall', i * .1 + .3, .6 + j * .27), lambda q: (s * 7.7 - q.x, b - 1.5 - q.y, 0)), GRIME)
        m.t(poly_tube([(x, y, zb + 1.12) for x, y in wr], .06, 5), 'plain', WHITE); m.t(poly_tube([(s * 9.1, b - 1.5, zb - .1), (s * 6.4, b - 1.5, zb - 2.6)], .14, 6), 'plain', WHITE); m.t(box(.5, .5, 1.2, .06, 1), 'plain', (.4, .4, .36), at=(s * 9, b - .7, zb + .7)); lamp(m, (s * 9.56, b - .9, zb + .7), .17, (1, .06, .04) if s < 0 else (.05, .9, .25))
    # mast on the wheelhouse
    zt = zb + 2.85; m.t(poly_tube([(0, c, zt), (0, c, zt + 5.0)], .26, 9), 'plain', WHITE); [m.t(poly_tube([(s * 1.1, c - 1.2, zt), (0, c, zt + 3.2)], .09, 6), 'plain', WHITE) for s in (-1, 1)]; m.t(box(2.6, .12, .12, 0), 'plain', WHITE, at=(0, c, zt + 3.4)); m.t(box(1.8, .9, .07, 0), 'plain', GRIME, at=(0, c + .4, zt + 2.2)); m.t(box(2.9, .16, .24, .05, 1), 'plain', WHITE, m=T(0, c + .5, zt + 2.75) @ Rot(z=.4)); m.t(cyl(.22, .35, 10, .03, bseg=1), 'plain', WHITE, at=(0, c + .5, zt + 2.25)); m.t(box(1.9, .12, .18, .04, 1), 'plain', WHITE, m=T(0, c + .1, zt + 4.0) @ Rot(z=-.7)); lamp(m, (0, c + .3, zt + 4.7), .24, glow=.94); lamp(m, (0, c, zt + 5.15), .14, (1, .08, .04))
    for x, y, r in ((3.6, c - 1, .65), (-3.8, c - 1.6, .5), (4.4, c + 1.5, .32)): m.t(cyl(r * .5, .7, 10, 0), 'plain', WHITE, at=(x, y, zt)); m.t(lathe(smooth_profile([(r * .75, 0), (r, r * .5), (r * .95, r * 1.1), (r * .5, r * 1.75), (0, r * 1.9)], 3), 14), 'plain', (.72, .72, .7), at=(x, y, zt + .6))
    for x, y, h in ((-5.2, c + 1, 4), (5.4, c - 2, 5), (-1.8, c - 2.6, 3)): m.t(poly_tube([(x, y, zt), (x, y, zt + h)], .025, 4), 'plain', WHITE)
    # funnel
    zf = main(-50) + H * 1.0 + .1; fy = -47.9; fr = rrect(3.9, 5.2, 1.5, 6); RED = (.42, .045, .03); hs = [(0, 1, WHITE), (6.6, .97, WHITE), (6.6, .97, (.03, .05, .08)), (10.4, .955, (.03, .05, .08)), (10.4, .955, RED), (12, .945, RED), (12, .945, (.03, .03, .03)), (13.4, .93, (.03, .03, .03))]
    for (h0, k0, c0), (h1, k1, c1) in zip(hs[::2], hs[1::2]): m.p(walls([(x * k0, y * k0) for x, y in fr], h0, h1, .6, taper=k1 / k0, top=.96), c0, .9, m=T(0, fy, zf))
    m.p(plate([(x * .9, y * .9) for x, y in fr], 13.0), (.05, .05, .05), m=T(0, fy, zf)); m.t(poly_tube([(x * .93, y * .93 + fy, zf + 13.4) for x, y in fr], .09, 6), 'plain', (.04, .04, .04))
    for x, y, r, h in ((-.6, 1, .5, 2.1), (.7, .9, .3, 2.6), (.6, -.4, .24, 2.3), (-.6, -.6, .36, 1.9)): m.t(poly_tube([(x, fy + y, zf + 12.9), (x, fy + y, zf + 12.9 + h), (x, fy + y - .55, zf + 12.9 + h + .5)], r, 10), 'rust', (.1, .08, .07)); m.t(cyl(r * .85, .02, 10, 0), 'plain', (.005, .005, .005), m=T(x, fy + y - .56, zf + 12.9 + h + .5) @ Rot(x=.8), wear=0)
    for s, d in ((1, 'x'), (-1, '-x')):
        m.p(panel(2.4, 2, 'louvre'), (.5, .5, .46), m=face(s * 1.98, fy, zf + 5.0, d)); bm = bmesh.new(); vs = [bm.verts.new((math.cos(q) * .95, 0, math.sin(q) * .95)) for q in [2 * pi * i / 20 for i in range(20)]]; bm.faces.new(vs); m.t(facing(bm, lambda q: (0, -1, 0)), 'plain', WHITE, m=face(s * 1.95, fy, zf + 8.5, d) @ T(0, -.02, 0), wear=0); m.t(letters('K', 1.5, cut=0), 'plain', RED, m=face(s * 1.95, fy, zf + 8.5, d) @ T(0, -.05, 0), wear=0)
    # free-fall lifeboat on its ramp
    M = T(4.6, -53.2, main(-54) + 3.6) @ Rot(x=.55); m.t(lathe(smooth_profile([(0, -3.4), (.55, -3.2), (1.15, -2.2), (1.35, 0), (1.25, 1.8), (.8, 3.0), (0, 3.5)], 4), 18), 'plain', (.85, .2, .015), m=M @ Rot(x=pi / 2) @ S(1, .92, 1), rough=.6); m.t(box(1.3, 1.5, .8, .25, 3), 'plain', (.85, .2, .015), m=M @ T(0, 1.4, 1.15)); m.t(box(1.0, .1, .32, .03, 1), 'plain', (.01, .02, .025), m=M @ T(0, .63, 1.3), rough=.15); m.t(poly_tube([(-1.36, 1.8, 0), (-1.4, 0, 0), (-1.2, -2, 0)], .06, 5), 'plain', (.05, .05, .05), m=M); m.t(poly_tube([(1.36, 1.8, 0), (1.4, 0, 0), (1.2, -2, 0)], .06, 5), 'plain', (.05, .05, .05), m=M)
    for s in (-1, 1): m.t(poly_tube([(s * .85, 4, -1.25), (s * .85, -5, -1.25)], .16, 4), 'paintrust', MAST, m=M); [m.t(poly_tube([(4.6 + s * .85, -53.2 + y, main(-54)), (4.6 + s * .85, -53.2 + y, main(-54) + z_)], .12, 5), 'paintrust', MAST) for y, z_ in ((3.6, 4.4), (0, 2.4), (-3.4, .5))]
    # stern: name, port, ensign staff
    out = lambda q: (0, -1, 0); stern = lambda x, z: (x, min(y for y in [aft(z) + k * .06 for k in range(110)] if half(y, z) >= abs(x)) - .06, z)
    stencil(m, letters('KESTREL BAY', 1.1, 1.1, cut=.4), lambda x, z_: stern(x, 7.6 + z_), WHITE, out); stencil(m, letters('PORT HARROW', .7, 1.1, cut=.4), lambda x, z_: stern(x, 6.1 + z_), WHITE, out); m.t(poly_tube([(0, -58.4, main(-58)), (0, -59.2, main(-58) + 4.4)], .06, 5), 'plain', WHITE)
    fit(m, (-9.5, -59, -4.48), (9.5, 59, 28.5)); return m
# ------------------------------------------------------------------ the wreck: an old general cargo ship, 92 m, broken behind the second hatch
def wreck():
    m = Machine('ship2'); L2, B = 46.0, 8.6; PAINT, LOW, DECK = (.2, .17, .13), (.16, .06, .04), (.2, .12, .08); r = random.Random(4)
    main = lambda y: 6.4 + .8 * ss(10, 34, y); fc = lambda y: ss(33.4, 34.4, y); top = lambda y: main(y) + 2.6 * fc(y) + .9
    bow = lambda z: 41.5 + 4.5 * (min(max(z, 0), 10.7) / 10.7) ** 1.3; aft = lambda z: -46 + (5 * ((2.2 - z) / 2.2) ** 1.6 if 0 < z < 2.2 else 5 + 2 * min(1, -z / 4) if z <= 0 else 0)
    def half(y, z):
        k = min(max(z / 10, 0), 1); a = min(max(bow(z) - y, 0) / (22 - 10 * k), 1); f = (1 - (1 - a) ** 2.3) ** (.8 - .18 * k); e = max(y - aft(z), 0); w0 = .3 + .55 * ss(-1, 5, z); g = (w0 + (1 - w0) * ss(0, 20, e)) * (1 - (1 - min(e / 3, 1)) ** 2.6) ** .42; b = B * f * g; return b * (1 - (1 - min((z + 4.7) / 2, 1)) ** 2.4) ** .45 if z < -2.7 else b
    def piece(y0, y1, M, holes):
        """One half of the hull between two ends; the broken end is torn."""
        p = Machine('half'); n = 34; nz = 11; torn = [1.6 * n3((0, j * 1.7, 3), 1, y0) + 1.3 * math.sin(j * 2.1 + y0) for j in range(nz + 1)]
        def pt(sx, i, j, inset=0):
            q = i / n; y_ = y0 + (y1 - y0) * q; z = -4.7 + (top(min(max(y_, -46), 46)) + 4.7) * j / nz; lo, hi = max(aft(z), y0) if y0 < -40 else y0, min(bow(z), y1) if y1 > 40 else y1; y = lo + (hi - lo) * q
            if y0 > -40: y += torn[j] * max(0, 1 - q * 9)
            if y1 < 40: y += torn[j] * max(0, 1 - (1 - q) * 9)
            dent = .28 * n3((y * .21, z * .3, sx), 1, 5) + .12 * n3((y * .7, z * .9, sx), 1, 2); return Vector((sx * max(half(y, z) - inset + dent * min(half(y, z) / 4, 1), 0), y, z))
        for sx in (-1, 1):
            G = [[pt(sx, i, j) for i in range(n + 1)] for j in range(nz + 1)]; uvf = lambda i, j: suv('wreckhull', (L2 - G[j][i].y) / 92 + (.37 if sx > 0 else 0), 1 - (top(G[j][i].y) - G[j][i].z) / 12); out = lambda c, sx=sx: (sx, .35 if c.y > 26 else -.6 if c.y < -42 else 0, 0)
            gone = lambda c, sx=sx: any(abs(c.y - a) < w and abs(c.z - b) < h and s == sx for a, b, w, h, s in holes) or (c.z > -1 and n3((c.y * .16, c.z * .2, sx * 3), 1, 7) > .47)
            bm = sheet(G, uvf, out); bmesh.ops.delete(bm, geom=[f for f in bm.faces if gone(f.calc_center_median())], context='FACES'); p.p(bm, PAINT, 1.15, wear=1, paint=lambda c: LOW if c.z < 1.6 else PAINT)
            H = [[pt(sx, i, j, .16) for i in range(n + 1)] for j in range(nz + 1)]; bm = sheet(H, uvf, lambda c: Vector(out(c)) * -1); bmesh.ops.delete(bm, geom=[f for f in bm.faces if gone(f.calc_center_median())], context='FACES'); p.p(bm, (.09, .06, .045), 1.3, wear=0)
            for i in range(1, n, 1): p.t(poly_tube([pt(sx, i + .5, j, .3) for j in (2, 4, 6, 8, 10)], .13, 4), 'rust', (.12, .07, .05), wear=.3)
            for j in (4, 7, 9): p.t(poly_tube([pt(sx, i, j, .34) for i in range(0, n + 1, 3)], .15, 4), 'rust', (.12, .07, .05), wear=.3)
            E = [pt(sx, i, nz) for i in range(n + 1)]; p.t(poly_tube(E, .1, 5), 'rust', (.15, .08, .05))
        a, b = max(y0, -45.6), min(y1, 45); k = max(4, round((b - a) / 2.4)); ys = [a + (b - a) * i / k for i in range(k + 1)]; q = lambda y: 1 if -45 < y < 33 else 1
        rows = [[(s * (half(y, main(y)) - .2), y + (torn[7] * .5 * math.cos(s * 2.6) if (i == 0 and y0 > -40) or (i == k and y1 < 40) else 0), main(y) + .08 * (1 - s * s) - .25 * abs(n3((s * 3, y * .4, 1), 1, 3))) for s in (-1, -.68, -.36, 0, .36, .68, 1)] for i, y in enumerate(ys) if y < 34.2]
        if len(rows) > 1: p.p(sheet(rows, lambda i, j: suv('deck', rows[j][i][1] / 64 + 3.4, 1 - abs(rows[j][i][0]) / 14), UP), DECK, 1.2); low = [[(x, y, z - .2) for x, y, z in w] for w in rows]; p.p(sheet(low, lambda i, j: suv('deck', rows[j][i][1] / 64, 1 - abs(rows[j][i][0]) / 14), lambda c: (0, 0, -1)), (.09, .055, .04), 1.3)
        return p, M
    sP = piece(-46, -1.5, T(0, 0, 0), [(-22, 2.6, 2.6, 1.5, 1), (-9, 1.2, 1.7, 1.3, -1)])[0]; bP = piece(1.5, 46, T(0, 0, 0), [(17, 1.6, 3.4, 1.8, 1), (27, 3.4, 1.6, 1.1, -1), (9, 4, 1.8, 1, -1)])[0]
    # bow half: forecastle deck, windlass, foremast, hatch with its covers thrown about
    p = bP; fz = lambda y: main(y) + 2.3; rows = [[(s * (half(y, fz(y)) - .15), y, fz(y)) for s in (-1, -.5, 0, .5, 1)] for y in [34.2 + i * 1.8 for i in range(7)]]; p.p(sheet(rows, lambda i, j: suv('deck', rows[j][i][1] / 64 + 1, 1 - abs(rows[j][i][0]) / 14), UP), DECK, 1.2); b = half(34.2, 8); p.p(walls([(-b, 34.1), (b, 34.1), (b, 34.4), (-b, 34.4), (-b, 34.1)], main(34), fz(34)), PAINT, 1.1); p.p(panel(.95, 1.9, 'door'), (.24, .2, .15), m=face(-2.6, 34.05, main(34) + 1.05, '-y')); p.t(box(.95, .05, 1.8, 0), 'plain', (.01, .01, .01), at=(2.6, 34.06, main(34) + 1.05), wear=0)
    def hatch(p, y0, y1, w=8.6, covers=3):
        z = main((y0 + y1) / 2); c = (y0 + y1) / 2; o = rrect(w, y1 - y0, .5, 2); p.p(walls(o, 0, 1.15, .3, 'wreckhull', .9), (.22, .18, .13), 1.1, m=T(0, c, z)); p.p(walls([(x * .97, y * .985) for x, y in o][::-1], -1.6, 1.15, .1, 'wreckhull', .9), (.08, .05, .04), 1.2, m=T(0, c, z)); p.t(poly_tube([(x, y + c, z + 1.15) for x, y in o], .12, 5), 'rust', (.16, .09, .05)); p.t(box(w * .93, (y1 - y0) * .96, .04, 0), 'plain', (.006, .006, .008), at=(0, c, z + .12), wear=0, rough=.3)
        k = 5
        for i in range(k):
            if i in (1, 3) and covers < 5: continue
            y = y0 + (i + .5) * (y1 - y0) / k; M = T(r.uniform(-.2, .2), y, z + 1.3 + (i == 2) * .1) @ Rot(y=r.uniform(-.04, .04) + (.16 if i == 2 else 0), z=r.uniform(-.05, .05)); p.t(box(w * 1.02, (y1 - y0) / k * .95, .3, .05), 'paintrust', (.26, .2, .13), m=M); [p.p(sheet([[(x0, -((y1 - y0) / k * .44), .155), (x0 + w * .24, -((y1 - y0) / k * .44), .155)], [(x0, (y1 - y0) / k * .44, .155), (x0 + w * .24, (y1 - y0) / k * .44, .155)]], lambda a, b: suv('hatch', a, b), UP), (.26, .2, .13), 1.1, m=M) for x0 in (-w * .49, -w * .245, .005, w * .25)]
    hatch(bP, 6.2, 16.5); hatch(bP, 20.6, 30.4); hatch(sP, -15.5, -4.6); hatch(sP, -26, -19.4, 7.4, 5)
    def derricks(p, y, H, lean=(0, 0), booms=()):
        z = main(y); M = T(0, y, z) @ Rot(x=lean[0], y=lean[1])
        for s in (-1, 1): p.t(poly_tube([(s * 2.4, 0, 0), (s * 2.3, 0, H * .62), (s * 2.2, 0, H)], .42, 9), 'paintrust', (.3, .24, .14), m=M); p.t(cyl(.62, .5, 10, .05), 'rust', (.16, .1, .06), m=M @ T(s * 2.2, 0, H))
        p.t(box(5.6, .8, .7, .06), 'paintrust', (.3, .24, .14), m=M @ T(0, 0, H * .86)); p.t(box(6.4, 1.9, .14, 0), 'rust', (.16, .1, .06), m=M @ T(0, 0, H * .72)); ladder(p, 2.4, y - .5, z, z + H * .7, .4)
        p.t(box(6.6, 3, 2.4, .1), 'paintrust', (.26, .22, .16), m=T(0, y, z + 1.2)); [p.p(panel(.85, 1.8, 'door'), (.26, .22, .16), m=face(s * 1.8, y - 1.53, z + 1.05, '-y')) for s in (-1, 1)]; p.t(cyl(.3, .9, 10, .03), 'paintrust', (.26, .22, .16), at=(-2, y, z + 2.4))
        for a, b_ in booms: p.t(poly_tube([Vector((a[0], y + a[1], z + a[2])), Vector((a[0], y + a[1], z + a[2])).lerp(Vector((b_[0], y + b_[1], z + b_[2])), .5), Vector((b_[0], y + b_[1], z + b_[2]))], .24, 7, True), 'paintrust', (.3, .24, .14)); p.t(poly_tube([M @ Vector((a[0], 0, H)), (b_[0], y + b_[1], z + b_[2])], .035, 3), 'rust', (.08, .06, .05), wear=0)
    derricks(bP, 18.5, 15.5, (.05, .03), [((2.4, .9, 2.4), (3.9, 11.4, 8.4)), ((-2.4, -.9, 2.4), (-5.6, -9.5, 1.7))]); derricks(sP, -17.4, 14.5, (-.06, -.07), [((-2.4, .9, 2.4), (-7.2, 10.6, 4.4)), ((2.4, .9, 2.4), (3.6, 9.5, 9.5))])
    zf = fz(40); p.t(poly_tube([(0, 39.4, zf), (.5, 39.6, zf + 6.5), (2.2, 40.2, zf + 10)], .24, 8), 'paintrust', (.3, .24, .14)); p.t(cyl(.6, 1.3, 12, .03), 'rust', (.16, .1, .06), m=T(-1.3, 37.6, zf + .8) @ Rot(y=pi / 2)); p.t(box(3.2, 1.4, .5, .05), 'rust', (.15, .09, .06), at=(-.6, 37.6, zf + .25))
    for s in (-1, 1):
        E = [Vector((s * (half(y, top(y)) - .2), y, main(y) + .9)) for y in (-3, -7, -12, -17, -22, -26)]; rail(sP, E[:3], .95, 1.7, (.2, .12, .08)); rail(sP, [E[4], E[5] + Vector((0, 0, -.3))], .95, 1.7, (.2, .12, .08))
        ya, za = 37.4, 6.6; hb = half(ya, za); M = T(s * hb, ya, za) @ Vector((s, .42, -.18)).normalized().to_track_quat('-Y', 'Z').to_matrix().to_4x4(); bP.t(torus(.5, .15, 14, 6), 'rust', (.12, .08, .06), m=M @ Rot(x=pi / 2)); bP.t(cyl(.42, .08, 12, 0), 'plain', (.005, .005, .005), m=M @ Rot(x=pi / 2), wear=0)
        at_ = lambda x, z, s=s: (s * (half(34.5 + s * x, 6.9 + z) + .32), 34.5 + s * x, 6.9 + z); stencil(bP, letters('OLD MARGARET', 1.05, 1.1), at_, (.4, .37, .3), lambda c, s=s: (s, 0, 0))
    # containers that did not fall overboard
    def box20(p, M, tint, L=6.06):
        for s in (-1, 1): p.p(panel(L, 2.59, 'box', u1=L / 12.2), tint, 1, m=M @ T(s * 1.22, 0, 0) @ Rot(z=s * pi / 2)); p.p(panel(2.44, 2.59, 'boxend'), tint, 1, m=M @ T(0, s * L / 2, 0) @ Rot(z=0 if s < 0 else pi))
        p.p(sheet([[(-1.22, -L / 2, 1.295), (1.22, -L / 2, 1.295)], [(-1.22, L / 2, 1.295), (1.22, L / 2, 1.295)]], lambda a, b: suv('roof', b * .5, a * .6), UP), tint, 1.1, m=M)
        for x in (-1.2, 1.2):
            for y in (-L / 2 + .02, L / 2 - .02): p.t(box(.17, .17, 2.6, .02), 'paintrust', tint, m=M @ T(x, y, 0))
            for z in (-1.23, 1.23): p.t(box(.12, L, .14, 0), 'paintrust', tint, m=M @ T(x, 0, z))
    C = [(.34, .08, .04), (.05, .14, .2), (.1, .2, .12), (.36, .24, .06), (.3, .29, .26)]
    for y, x, z, c, a in ((-9.6, -2.6, 2.75, 0, .02), (-9.8, .1, 2.8, 1, -.03), (-9.5, 2.7, 2.75, 3, .04), (-9.7, -1.4, 5.4, 4, .1)): box20(sP, T(x, y, main(-10) + z) @ Rot(z=a, y=.05 * (z > 5)), C[c])
    for y, x, z, c, a, ro in ((25.6, -2.3, 2.8, 2, .08, 0), (25.3, .6, 2.8, 0, -.05, 0), (12, 4.4, 2.1, 1, .5, .5)): box20(bP, T(x, y, main(y) + z) @ Rot(z=a, y=ro), C[c])
    # the house at the stern: three tiers, wheelhouse, funnel, all glass gone
    z = main(-36); p = sP; T_ = [(13.2, -41.5, -28.6, 2.6), (11.6, -40.6, -29.4, 2.6), (10.2, -39, -29.8, 2.6)]; HOUSE = (.42, .38, .3)
    for i, (w, a, b_, H) in enumerate(T_):
        c = (a + b_) / 2; o = rrect(w, b_ - a, .5, 3); p.p(walls(o, z, z + H, i * .3, 'wall' if i else 'wreckhull', .98), HOUSE, 1.1, m=T(0, c, 0)); q = [(x, y + c) for x, y in rrect(w + 1, b_ - a + 1, .7, 2)]; p.p(plate(q, z + H + .1), DECK, 1.2); p.p(plate(q, z + H - .04, down=True), (.16, .12, .09)); p.t(poly_tube([(x, y, z + H + .03) for x, y in q], .1, 5), 'rust', (.17, .1, .06))
        if i < 2: rail(p, [(x, y, z + H + .1) for x, y in q[2:]] , 1, 1.6, (.22, .14, .09))
        for x in [-w / 2 + 1.4 + k * (w - 2.8) / 4 for k in range(5)]: window(p, face(x, b_ + .01, z + 1.5, 'y'), .6, .7, frame=(.2, .13, .09), glass=(.006, .006, .007))
        for s, d in ((1, 'x'), (-1, '-x')):
            for k in range(5): yy = a + 1.5 + k * (b_ - a - 3) / 4; (window(p, face(s * (w / 2 + .01), yy, z + 1.5, d), .5, .6, frame=(.2, .13, .09), glass=(.006, .006, .007)) if k != 2 else p.p(panel(.85, 1.9, 'door'), (.3, .25, .18), m=face(s * (w / 2 + .03), yy, z + 1.05, d)))
        z += H + .1
    c = -33.4; w, d = 9, 6.4; o = rrect(w, d, .5, 3); p.p(walls(o, z, z + 1.05, .5), HOUSE, 1.1, m=T(0, c, 0)); p.p(walls([(x * .9, y * .9) for x, y in o][::-1], z, z + 2.3, .2), (.05, .04, .035), 1.2, m=T(0, c, 0))
    for k in range(18): i = k * (len(o) - 1) / 18; j = int(i); q = Vector(o[j]).lerp(Vector(o[j + 1]), i - j); p.t(poly_tube([(q.x, q.y + c, z + 1), (q.x, q.y + c, z + 2.05)], .07, 4), 'rust', (.2, .13, .09), wear=0)
    p.p(walls([(x * 1.02, y * 1.03) for x, y in o], z + 2, z + 2.6, .1), HOUSE, 1.1, m=T(0, c, 0)); q = [(x, y + c) for x, y in rrect(w + .9, d + 1, .7, 2)]; p.p(plate(q, z + 2.7), DECK, 1.2); p.p(plate(q, z + 2.55, down=True), (.16, .12, .09)); p.t(poly_tube([(x, y, z + 2.63) for x, y in q], .1, 5), 'rust', (.17, .1, .06)); p.t(poly_tube([(0, c, z + 2.7), (.3, c, z + 5), (1.5, c + .8, z + 6.6)], .15, 7), 'paintrust', HOUSE); p.t(box(2.2, .1, .1, 0), 'rust', (.2, .13, .09), m=T(.25, c, z + 4.6) @ Rot(y=.3))
    fr = rrect(3, 3.8, 1.2, 4); zf = main(-36) + 5.4; [p.p(walls(fr, h0, h1, .4, 'wreckhull', .95), c_, 1.1, m=T(.2, -38.4, zf) @ Rot(x=-.05, y=.04)) for h0, h1, c_ in ((0, 4.6, (.2, .19, .17)), (4.6, 6.4, (.34, .08, .04)), (6.4, 7.8, (.05, .045, .04)))]; p.t(poly_tube([(x, y, 7.8) for x, y in fr], .1, 5), 'rust', (.1, .07, .05), m=T(.2, -38.4, zf) @ Rot(x=-.05, y=.04)); p.p(plate([(x * .95, y * .95) for x, y in fr], 7.3), (.02, .02, .02), m=T(.2, -38.4, zf) @ Rot(x=-.05, y=.04))
    for s in (-1, 1): p.t(poly_tube([(s * 5.9, -40, main(-36) + 2.8), (s * 6.1, -40, main(-36) + 5.4), (s * 7.6, -40, main(-36) + 5.9)], .13, 5), 'rust', (.18, .11, .07)); p.t(poly_tube([(s * 5.9, -36, main(-36) + 2.8), (s * 6.1, -36, main(-36) + 5.4), (s * 7.6, -36, main(-36) + 5.9)], .13, 5), 'rust', (.18, .11, .07))
    m.join(sP, T(0, -.6, -.2) @ Rot(y=.035, x=-.022)); m.join(bP, T(0, .8, -.1) @ T(0, 2, -4.7) @ Rot(x=.075, y=-.045) @ T(0, -2, 4.7))
    for k in range(9): m.t(poly_tube([(r.uniform(-6, 6), r.uniform(-2.5, 0), r.uniform(-1, 5.5)), (r.uniform(-6, 6), r.uniform(0, 2.4), r.uniform(-2, 4)), (r.uniform(-6, 6), r.uniform(1, 4), r.uniform(-3, 3))], .09, 4), 'rust', (.12, .07, .05), wear=.3)
    fit(m, (-8.8, -46, -4.8), (8.8, 46, 25.1)); return m
# ------------------------------------------------------------------ the oil platform: jacket, two decks full of plant, derrick, flare, helideck
def rig():
    m = Machine('rig'); r = random.Random(12); LEG, GREYP, YEL, DK = (.5, .3, .06), (.36, .37, .36), (.62, .44, .06), (.2, .24, .22)
    # jacket. Below 5 m the tide leaves it black and shelly
    X, Y = 18, 14
    for x in (-X, X):
        for y in (-Y, Y):
            for z0, z1, c, l in ((-15, 2.4, (.05, .05, .035), 'barnacle'), (2.4, 5.2, (.09, .075, .04), 'rust'), (5.2, 31, LEG, 'paintrust')): m.t(poly_tube([(x, y, z0 + (z1 - z0) * i / 3) for i in range(4)], 2.25 if z0 > -9 else 2.35, 18), l, c, scale=3, wear=0)
            for z in (4, 15, 26.5): m.t(cyl(2.7, 1.5, 18, .15), 'paintrust', LEG, at=(x, y, z - .75), scale=2)
            m.t(cyl(3.1, .9, 18, .1), 'paintrust', DK, at=(x, y, 28.6), scale=2); ladder(m, x + 2.4 * (1 if x > 0 else -1), y, 3, 29, .6, pi / 2, r=.05, step=.6)
    lv = [4, 15, 26.5]
    for a, b in (((-X, -Y), (X, -Y)), ((X, -Y), (X, Y)), ((X, Y), (-X, Y)), ((-X, Y), (-X, -Y))):
        for z in lv: m.t(poly_tube([(*a, z), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z), (*b, z)], .62, 10), 'paintrust', LEG if z > 5 else (.1, .08, .045), scale=2)
        for z0, z1 in zip(lv, lv[1:]): c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z0 + z1) / 2); [m.t(poly_tube([(*p, z0), c, (*q, z1)], .55, 10), 'paintrust', LEG, scale=2) for p, q in ((a, b), (b, a))]; m.t(ball(.95, 12, 8), 'paintrust', LEG, at=c)
    for i in range(6): x, y = -6 + (i % 3) * 2.6, -1.6 + (i // 3) * 3; m.t(poly_tube([(x, y, -15), (x, y, 5), (x, y, 31)], .42, 9), 'paintrust', (.34, .33, .3) if i % 2 else (.44, .1, .05), scale=2)
    for z in lv[1:]: m.t(box(9, 6.4, .5, .05), 'paintrust', LEG, at=(-3.4, -.1, z), scale=2)
    for i in range(3): m.t(poly_tube([(X + 1.2, -6 + i * 1.6, -15), (X + 1.2, -6 + i * 1.6, 27), (X - 2, -6 + i * 1.6, 31)], .28, 8), 'paintrust', (.5, .5, .46))
    walkway(m, (X + 3.2, -8, 4.2), (X + 3.2, 8, 4.2), 2, step=2); [m.t(poly_tube([(X, y, 3), (X + 4.2, y, 4)], .22, 6), 'paintrust', YEL) for y in (-7, 0, 7)]; [m.t(poly_tube([(X + 4.4, y, 1), (X + 4.4, y, 5)], .32, 8, True), 'rust', (.05, .05, .05)) for y in (-7, -3.5, 0, 3.5, 7)]
    P_ = [(X + 3.2, 7.4, 4.3), (X + 3.2, -4, 12), (X + 3.2, 7.4, 20), (X + 3.2, -4, 28.5)]
    for a, b in zip(P_, P_[1:]): stairs(m, a, b, 1.1, YEL) if False else walkway(m, a, b, 1.1, step=3); m.t(box(1.8, 2, .12, 0), 'steel', (.3, .3, .3), at=(b[0], b[1] + (-1 if b[1] < 0 else 1), b[2]))
    # decks: plated floors, deep edge girders, trusses between them
    def deck(w, d, z, t, tint=DK, notch=None):
        o = [(0, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2), (-w / 2, -d / 2), (0, -d / 2)]; m.p(plate(o, z, step=4), tint, 1.1); m.p(plate(o, z - t, down=True, step=5), (.2, .19, .17), 1.2)
        for a, b in (((-w / 2, -d / 2), (w / 2, -d / 2)), ((w / 2, -d / 2), (w / 2, d / 2)), ((w / 2, d / 2), (-w / 2, d / 2)), ((-w / 2, d / 2), (-w / 2, -d / 2))):
            A, B = Vector((*a, z - t / 2)), Vector((*b, z - t / 2)); girder(m, A, B, .7, t, YEL, 'wall'); L = (B - A).length; n = int(L / 4)
            for i in range(n + 1): q = A.lerp(B, i / n); o_ = Vector((q.x / w, q.y / d, 0)); o_ = Vector((1 if q.x > 0 else -1, 0, 0)) if abs(a[0] - b[0]) < 1 else Vector((0, 1 if q.y > 0 else -1, 0)); m.t(box(.22 if o_.y else .3, .22 if o_.x else .3, t, 0), 'paintrust', YEL, at=q + o_ * .45)
        for i in range(9): x = -w / 2 + (i + .5) * w / 9; m.t(box(.4, d - 1, .8, 0), 'paintrust', (.3, .22, .08), at=(x, 0, z - t - .4), scale=2)
        rail(m, [(-w / 2 + .3, -d / 2 + .3, z), (w / 2 - .3, -d / 2 + .3, z), (w / 2 - .3, d / 2 - .3, z), (-w / 2 + .3, d / 2 - .3, z), (-w / 2 + .3, -d / 2 + .3, z)], 1.2, 2.2, YEL, r=.045, post=.055)
    deck(52, 40, 32.2, 2.2); deck(48, 36, 38.6, 1.1)
    for x in (-22, -11, 0, 11, 22):
        for y in (-16.5, 16.5): m.t(box(.6, .6, 5.4, .06), 'paintrust', YEL, at=(x, y, 34.9)); x < 22 and [m.t(poly_tube([(x, y, 32.3 if k else 37.4), (x + 11, y, 37.4 if k else 32.3)], .2, 6), 'paintrust', YEL) for k in (0, 1)]
    def module(x, y, z, w, d, h, tint, kind):
        o = rrect(w, d, .25, 2); m.p(walls(o, 0, h, r.random(), top=.98), tint, 1, m=T(x, y, z)); q = rrect(w + .4, d + .4, .3, 2); m.p(plate(q, z + h + .05, 'roof' if w * d < 40 and False else 'deck', step=3), tuple(c * .7 for c in tint), 1.1, m=T(x, y, 0)); m.t(poly_tube([(a + x, b + y, z + h) for a, b in q], .12, 5), 'paintrust', tint)
        for s, dd, wd in ((-1, '-y', w), (1, 'y', w), (1, 'x', d), (-1, '-x', d)):
            M = face(x + (s * w / 2 if 'x' in dd else 0), y + (s * d / 2 if 'y' in dd else 0), z, dd); n = max(1, int(wd / 2.4))
            for i in range(n):
                u = -wd / 2 + (i + .5) * wd / n; k = r.random()
                if kind == 'quarters':
                    for f in range(int(h / 2.9)): window(m, M @ T(u, -.01, 1.7 + f * 2.9), .9, .8, lit=r.random() < .55)
                elif k < .3: m.p(panel(1.7, 1.7, 'louvre'), tuple(c * .8 for c in tint), m=M @ T(u, -.03, h * .6))
                elif k < .45: m.p(panel(1, 2.1, 'door'), tuple(c * .7 for c in tint), m=M @ T(u, -.03, 1.15)); lamp(m, M @ Vector((u, -.2, 2.6)), .16)
                elif k < .6: m.p(panel(1.8, 1.8, 'fan'), tuple(c * .8 for c in tint), m=M @ T(u, -.03, h * .55))
                elif k < .75: m.t(poly_tube([(u, -.25, 0), (u, -.25, h * .8), (u + .9, -.25, h * .8), (u + .9, -.05, h * .8)], .16, 6), 'paintrust', (.45, .43, .38), m=M)
        if kind != 'quarters' and w > 5: [m.t(box(1.6, 1.8, 1.2, .1), 'plain', GREYP, at=(x + q_, y, z + h + .65)) or m.p(sheet([[(x + q_ - .7, y - .7, z + h + 1.27), (x + q_ + .7, y - .7, z + h + 1.27)], [(x + q_ - .7, y + .7, z + h + 1.27), (x + q_ + .7, y + .7, z + h + 1.27)]], lambda a, b: suv('fan', a, b), UP), GREYP) for q_ in (-w * .25, w * .25)]
    def tank(x, y, z, r0, L, tint, flat=True):
        p = smooth_profile([(0, -L / 2 - r0 * .5), (r0 * .7, -L / 2 - r0 * .3), (r0, -L / 2)], 3) + smooth_profile([(r0, L / 2), (r0 * .7, L / 2 + r0 * .3), (0, L / 2 + r0 * .5)], 3); M = T(x, y, z + r0 + .6) @ Rot(y=pi / 2) if flat else T(x, y, z + L / 2 + r0 * .5); m.t(lathe(p, 18), 'paintrust', tint, m=M, scale=2)
        for k in (-.32, .32): m.t(box(.4, r0 * 1.7, r0 + .7, .04), 'paintrust', DK, at=(x + k * L, y, z + r0 * .5)) if flat else m.t(torus(r0 * 1.01, .07, 18, 4), 'paintrust', tint, m=M @ T(0, 0, k * L))
        m.t(poly_tube([(x, y, z + (2 * r0 + .5 if flat else L + r0)), (x, y, z + (2 * r0 + 1.6 if flat else L + r0 + 1)), (x + 2.4, y, z + (2 * r0 + 1.6 if flat else L + r0 + 1)), (x + 2.4, y, z + .3)], .16, 7), 'paintrust', (.5, .48, .42))
    WH, RD, GN = (.56, .55, .5), (.42, .12, .06), (.14, .3, .22)
    for a in ((-15, -10, 32.2, 9, 8, 4.9, (.42, .36, .2), 'x'), (12, 9, 32.2, 12, 9, 4.9, WH, 'x'), (-17, 9, 32.2, 7, 9, 4.6, GN, 'x'), (15, -9, 32.2, 8, 8, 4.8, RD, 'x')): module(*a)
    for a in ((-18.5, -11.5, 38.6, 10, 11, 8.8, WH, 'quarters'), (15.5, 8, 38.6, 13, 9, 5.4, GREYP, 'x'), (-18, 9, 38.6, 9, 11, 4.6, (.42, .36, .2), 'x'), (17, -10.5, 38.6, 9, 8, 6.2, GN, 'x'), (0, -14, 38.6, 10, 5, 3.6, RD, 'x')): module(*a)
    for a in ((-2, 11, 32.2, 1.5, 7, WH), (4, -10, 32.2, 1.3, 6, GN), (2, 14.4, 38.6, 1.4, 7, WH), (7.4, 15, 44, .9, 4, WH)): tank(*a)
    for x, y, r0, h, c in ((9.2, -13, 1.2, 8, WH), (9.2, -9.6, .9, 9.5, WH), (-9.6, 13, 1.5, 6.5, RD), (-9.8, 8.8, 1.1, 8, WH)): tank(x, y, 38.6, r0, h, c, False)
    for k in range(6): y = -5.2 + k * .75; m.t(poly_tube([(-22, y, 40.6 + k % 2 * .7), (-10, y, 40.6 + k % 2 * .7), (-8, y, 41.6), (22, y, 41.6)], .17 + .06 * (k % 3), 7), 'paintrust', [(.5, .48, .42), RD, YEL, (.5, .48, .42), GN, WH][k])
    for x in (-21, -14, 10, 16, 21): m.t(poly_tube([(x, -5.6, 38.6), (x, -5.6, 42), (x, -1, 42), (x, -1, 38.6)], .14, 5), 'paintrust', YEL)
    # derrick on its floor, clad at the foot
    m.t(box(12.4, 12.4, 1.2, .1), 'paintrust', YEL, at=(0, 0, 44.3), scale=2); [m.t(poly_tube([(x, y, 38.6), (x, y, 44)], .4, 8), 'paintrust', YEL) for x in (-5.2, 5.2) for y in (-5.2, 5.2)]; o = rrect(11, 11, .3, 1); m.p(walls(o, 44.9, 50.4, .2, taper=.95), (.5, .28, .06)); m.p(panel(5, 4.2, 'grille'), (.3, .3, .3), m=face(0, 5.42, 47, 'y'))
    lattice(m, (0, 0, 44.9), (0, 0, 81), 10.4, 2.6, 9, .24, .11, YEL, 'paintrust', (0, 1, 0), 6, True); m.t(box(4, 4, .3, .04), 'steel', (.3, .3, .3), at=(0, 0, 81)); rail(m, [(1.9, 1.9, 81.1), (-1.9, 1.9, 81.1), (-1.9, -1.9, 81.1), (1.9, -1.9, 81.1), (1.9, 1.9, 81.1)], 1.1, 1.9, YEL, r=.05, post=.06); m.t(cyl(1.1, .5, 14, .06), 'steel', (.4, .4, .4), m=T(-.25, 0, 82.2) @ Rot(y=pi / 2)); m.t(poly_tube([(0, 0, 81), (0, 0, 62)], .08, 4), 'steel', (.15, .15, .15)); m.t(box(1.8, 1.2, 2.6, .2, 2), 'plain', (.75, .5, .05), at=(0, 0, 61)); m.t(poly_tube([(0, 0, 60), (0, 0, 45)], .16, 6), 'steel', (.4, .4, .4)); lamp(m, (0, 0, 83.4), .45, (1, .06, .03), .94)
    # flare boom toward +x, back to the old flame at 50, 62, 22 (game y up)
    lattice(m, (22, -12, 38), (50, -22, 58), 3.4, 1.4, 11, .2, .09, YEL, 'paintrust'); m.t(poly_tube([(22, -12, 38.4), (50, -22, 58.4), (50, -22, 59.6)], .3, 8), 'rust', (.14, .1, .08)); m.t(lathe([(.3, 0), (.55, .3), (.7, 1.6), (.6, 1.7), (.45, .5)], 12), 'rust', (.1, .08, .07), at=(50, -22, 58.9))
    m.t(lathe(smooth_profile([(.5, 0), (1.25, 1.3), (.95, 3), (.5, 4.6), (0, 6.6)], 4), 10, wob=.3, seed=3), 'plain', (1, .42, .1), m=T(50, -22, 60.2) @ Rot(x=.1, y=.28), glow=.94, wear=0)
    # two pedestal cranes with lattice jibs
    for x, y, az, el, L in ((-15.5, 1.5, 2.55, .72, 34), (21.5, -1.5, -.55, .95, 26)):
        z = 38.6; m.t(cyl(1.3, 8.4, 18, .05), 'paintrust', YEL, at=(x, y, z), scale=2); m.t(cyl(1.8, .5, 18, .06), 'steel', (.3, .3, .3), at=(x, y, z + 8.3)); M = T(x, y, z + 8.8) @ Rot(z=az); m.t(box(3.2, 5, 2.6, .2, 2), 'paintrust', YEL, m=M @ T(0, -.8, 1.4), scale=2); m.p(panel(2.2, 1.8, 'louvre'), (.5, .38, .1), m=M @ T(0, -3.33, 1.4)); m.t(box(1.4, 2, 2, .15, 2), 'plain', (.015, .03, .035), m=M @ T(2.2, 1, 1.5), rough=.2)
        a = M @ Vector((0, 1.8, .8)); b = M @ Vector((0, 1.8 + math.cos(el) * L, .8 + math.sin(el) * L)); lattice(m, a, b, 1.9, 1, 11, .13, .06, YEL, 'plain'); A = [M @ Vector((s * .8, -2.6, 2.6)) for s in (-1, 1)]; top = M @ Vector((0, -1.4, 8.6)); [m.t(poly_tube([q, top], .17, 6), 'paintrust', YEL) for q in A + [M @ Vector((s * .8, 1, 2.6)) for s in (-1, 1)]]; [m.t(poly_tube([top, b + (M.to_3x3() @ Vector((s * .4, 0, 0)))], .045, 4), 'steel', (.12, .12, .12)) for s in (-1, 1)]; m.t(poly_tube([b, b - Vector((0, 0, 9))], .05, 4), 'steel', (.1, .1, .1)); m.t(box(.7, .5, 1.3, .1, 2), 'plain', (.6, .08, .04), at=b - Vector((0, 0, 9.4)))
    # helideck on its lattice cone, over the quarters
    hx, hy, hz = -24, 18, 44.0; O = [(math.cos(a) * 9, math.sin(a) * 9) for a in [pi / 8 + 2 * pi * i / 8 for i in range(9)]]; m.p(plate(O, hz + .4, step=3), (.1, .2, .15), 1, m=T(hx, hy, 0)); m.p(plate(O, hz - .1, down=True), (.3, .3, .28), m=T(hx, hy, 0)); m.t(poly_tube([(x + hx, y + hy, hz + .15) for x, y in O], .3, 6), 'plain', (.6, .6, .56)); m.t(poly_tube([(x * 1.17 + hx, y * 1.17 + hy, hz + .1) for x, y in O], .06, 4), 'plain', (.6, .6, .56))
    m.p(sheet([[(x * k + hx, y * k + hy, hz + .1) for x, y in O] for k in (1, 1.17)], lambda i, j: suv('grille', i % 2, j), UP), (.34, .34, .32)); m.p(sheet([[(x * k + hx, y * k + hy, hz + .06) for x, y in O] for k in (1, 1.17)], lambda i, j: suv('grille', i % 2, j), lambda c: (0, 0, -1)), (.2, .2, .2)); m.t(torus(4.6, .22, 32, 4), 'plain', (.75, .6, .08), m=T(hx, hy, hz + .3) @ S(1, 1, .7), wear=0); bm = letters('H', 5, cut=0); m.t(bm, 'plain', (.75, .75, .72), m=T(hx, hy, hz + .43) @ Rot(x=-pi / 2) @ Rot(z=0), wear=0)
    for i in range(8): a = pi / 8 + i * pi / 4; m.t(poly_tube([(hx + math.cos(a) * 8.6, hy + math.sin(a) * 8.6, hz), (hx + math.cos(a) * 3, hy + math.sin(a) * 3, 37.4 if hx + math.cos(a) * 3 > -24 else 38)], .16, 6), 'paintrust', YEL); lamp(m, (hx + math.cos(a) * 9.1, hy + math.sin(a) * 9.1, hz + .55), .14, (.2, 1, .4) if i % 2 else (1, .8, .4))
    m.t(poly_tube([(hx, hy, 31), (hx, hy, hz)], .9, 12), 'paintrust', YEL); walkway(m, (hx + 7, hy - 6, hz + .3), (-13, 2.5, 43.4), 1.1)
    for i in range(24): x, y = ((r.uniform(-25, 25), (-1) ** i * 20.3) if i % 3 else ((-1) ** (i // 3) * 26.3, r.uniform(-18, 18))); lamp(m, (x, y, 33.4 + (i % 4 == 0) * 5.8), .24, (1, .1, .05) if i % 9 == 0 else (1, .76, .46))
    sg = letters('HALLOWAY  7', 2.0, cut=0); m.t(sg, 'plain', (.68, .67, .62), m=face(-6, -20.42, 31.1, '-y') @ T(0, 0, 0), wear=0); m.t(letters('HALLOWAY  7', 2.0, cut=0), 'plain', (.68, .67, .62), m=face(6, 20.42, 31.1, 'y'), wear=0)
    fit(m, (-42.3, -23, -15), (51.4, 27, 84)); return m
# ------------------------------------------------------------------ small things on the open sea
def container(m, M, L=6.06, own=True, tint=(1, 1, 1), name='BRISK & SONS', code='BSKU 417 306 2', dents=0):
    """A real container: folded walls, corner castings, door gear, floor beams. Long side along y, doors toward +y."""
    W, H = 2.44, 2.59; K = dict(own=own) if own else dict(tint=tint); L0 = L
    def ribs(length, d=.036):
        n = int(length / .278); p = length / n; o = []
        for i in range(n): a = -length / 2 + i * p; o += [(a, 0), (a + p * .26, 0), (a + p * .38, d), (a + p * .62, d), (a + p * .74, 0)]
        o.append((length / 2, 0)); return o
    def side(length, h, seed=0, rows=(0, .25, .5, .75, 1)):
        o = ribs(length); hit = lambda x, z: dents * .11 * max(0, n3((x * .9, z * 1.1, seed), 1, 4)) * (1 - abs(z / h * 2) ** 4)
        return sheet([[(x, y * -1 + hit(x, -h / 2 + h * k) + .036, -h / 2 + h * k) for x, y in o] for k in rows], lambda i, j: suv('box', (o[i][0] / length + .5) * min(1, length / 12.2) * .98, .06 + .88 * rows[j]), lambda c: (0, -1, 0))
    for s in (-1, 1): m.p(side(L - .3, H - .28, s * 3), rough=.9, m=M @ T(s * (W / 2 - .04), 0, 0) @ Rot(z=s * pi / 2), **K)
    m.p(side(W - .3, H - .28, 9), rough=.9, m=M @ T(0, -L / 2 + .04, 0), **K); o = ribs(L - .3, .02); m.p(sheet([[(x, y, H / 2 - .06 + d) for y, d in o] for x in (-W / 2 + .1, 0, W / 2 - .1)], lambda i, j: suv('roof', o[i][0] / 13 + .5, j / 2 * .6), UP), rough=1.1, m=M, **K)
    m.p(sheet([[(x, y, -H / 2 + .02) for y in (-L / 2, 0, L / 2)] for x in (-1.2, 1.2)], lambda i, j: suv('wreckhull', i * .05, j * .2), lambda c: (0, 0, -1)), (.2, .13, .09), m=M); n = int(L / .6); [m.t(box(W, .1, .13, 0), 'rust', (.2, .13, .09), m=M @ T(0, -L / 2 + (i + .5) * L / n, -H / 2 + .02), wear=.4) for i in range(n)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            m.t(box(.16, .16, H, .025), 'paintrust', m=M @ T(sx * (W / 2 - .08), sy * (L / 2 - .08), 0), **K)
            for sz in (-1, 1): m.t(box(.19, .19, .13, .025, 2), 'steel', (.3, .28, .26), m=M @ T(sx * (W / 2 - .085), sy * (L / 2 - .085), sz * (H / 2 - .055))); m.t(cyl(.034, .012, 8, 0), 'plain', (.01, .01, .01), m=M @ T(sx * (W / 2 + .004), sy * (L / 2 - .085), sz * (H / 2 - .055)) @ Rot(y=pi / 2), wear=0)
        for z in (-1, 1): m.t(box(.12, L - .3, .15, .02), 'paintrust', m=M @ T(sx * (W / 2 - .06), 0, z * (H / 2 - .075)), **K)
    for sy in (-1, 1): [m.t(box(W - .3, .12, .15, .02), 'paintrust', m=M @ T(0, sy * (L / 2 - .06), z * (H / 2 - .075)), **K) for z in (-1, 1)]
    D = M @ T(0, L / 2 - .05, 0) @ Rot(z=pi)
    for s in (-1, 1):
        m.p(side(1.07, H - .32, 0, (0, 1)), rough=.9, m=D @ T(s * .545, 0, 0), **K); m.t(box(.05, .06, H - .3, .01), 'plain', (.02, .02, .02), m=D @ T(s * .03, -.04, 0))
        for q in (.26, .8): x = s * q; m.t(poly_tube([(x, -.1, -H / 2 + .1), (x, -.1, H / 2 - .1)], .02, 7), 'steel', (.5, .5, .48), m=D, wear=.4); [m.t(box(.1, .07, .07, .012), 'steel', (.42, .42, .4), m=D @ T(x, -.09, z), wear=.6) for z in (-1.1, -.55, .3, 1.1)]; m.t(box(.4, .025, .045, .008), 'steel', (.5, .5, .48), m=D @ T(x - s * .16, -.13, -.18 - .1 * (q > .5)), wear=.6)
        for z in (-.95, -.32, .32, .95): m.t(box(.12, .05, .1, .01), 'paintrust', m=D @ T(s * 1.12, -.05, z), **K)
    INK = (.6, .59, .55)
    for s in (-1, 1): m.t(letters(name, .62, 1.08, cut=0), 'plain', INK, m=M @ T(s * (W / 2 + .012), -.2, .5) @ Rot(z=s * pi / 2), wear=.6)
    m.t(letters(code, .15, cut=0), 'plain', INK, m=D @ T(-.52, -.045, .88), wear=0); m.p(panel(.3, .22, 'bolts'), (.55, .55, .5), m=D @ T(.5, -.05, -.62))
def adrift():
    """A lost container, one corner down in the water. Colour from the copy's seed."""
    m = Machine('adrift'); container(m, Rot(x=.16) @ Rot(y=-.22) @ T(0, 0, .1), dents=1)
    for v in m.bm.verts:  # weed and slime along the flooded edge
        a = ss(.35, -.25, v.co.z + .12 * n3(v.co, 1.7, 3)); c = v[m.col]
        if a > 0: v[m.col] = (c.x * (1 - a * .72), c.y * (1 - a * .6), c.z * (1 - a * .75), 1)
    fit(m, (-1.49, -3.25, -1.89), (1.49, 3.25, 2.09)); return m
def navbuoy():
    m = Machine('navbuoy')
    m.t(lathe(smooth_profile([(0, -.5), (1.2, -.48), (1.48, -.3), (1.52, 0), (1.5, .4), (1.4, .6), (1.15, .68), (0, .7)], 3), 32), 'plain', own=True, rough=.8); m.t(torus(1.52, .1, 36, 8), 'plain', (.02, .02, .02), at=(0, 0, .1), rough=1.2); m.t(torus(1.52, .06, 36, 6), 'plain', (.02, .02, .02), at=(0, 0, .34)); m.p(plate([(math.cos(a) * 1.16, math.sin(a) * 1.16) for a in [2 * pi * i / 20 for i in range(21)]], .71), (.4, .38, .34))
    for i in range(12): a = i * pi / 6; m.t(bolt(.05, .035), 'steel', (.3, .3, .3), at=(math.cos(a) * 1.28, math.sin(a) * 1.28, .655))
    for a in (0, pi): m.t(torus(.17, .04, 14, 6), 'steel', (.4, .38, .35), m=T(math.cos(a) * 1.05, math.sin(a) * 1.05, .8) @ Rot(x=pi / 2)); m.t(box(.34, .14, .12, .02), 'paintrust', own=True, at=(math.cos(a) * 1.05, math.sin(a) * 1.05, .72))
    c = lambda a, z: Vector((math.cos(a), math.sin(a), 0)) * (1.12 - (z - .6) * .215) + Vector((0, 0, z)); A = [pi / 4 + i * pi / 2 for i in range(4)]
    for i, a in enumerate(A):
        b = A[(i + 1) % 4]; m.t(poly_tube([c(a, .66), c(a, 4.35)], .06, 8), 'plain', own=True); m.t(box(.3, .3, .04, .01), 'paintrust', own=True, m=T(*c(a, .7)) @ Rot(z=a)); [m.t(poly_tube([c(a, z), c(b, z)], .035, 6), 'plain', own=True) for z in (1.6, 2.6, 3.6)]
        for z0, z1 in ((.7, 1.6), (1.6, 2.6)): m.t(poly_tube([c(a, z0), c(b, z1)] if (i + (z0 > 1)) % 2 else [c(b, z0), c(a, z1)], .025, 5), 'paintrust', own=True, wear=0)
        n = (c(a, 3.1) + c(b, 3.1)) / 2; q = a + pi / 4; m.t(box(.86, .03, .95, .008), 'plain', own=True, m=T(n.x, n.y, 3.1) @ Rot(z=q + pi / 2) @ Rot(x=.18))
        if i % 2 == 0: m.t(letters('7', .7, cut=0), 'plain', (.72, .71, .66), m=T(n.x * 1.06, n.y * 1.06, 3.1) @ Rot(z=q + pi / 2) @ Rot(x=.18) @ T(0, -.02, 0), wear=0)
        m.t(box(.52, .035, .42, .008), 'plain', (.01, .02, .06), m=T(math.cos(q) * .62, math.sin(q) * .62, 4.22) @ Rot(z=q + pi / 2) @ Rot(x=-.6), rough=.25, wear=.3)
    [m.t(poly_tube([(q, -1.02, .74), (q, -.36, 4.3)], .022, 5), 'plain', (.5, .5, .46), wear=0) for q in (-.18, .18)]; [m.t(poly_tube([(-.18, -1.02 + .66 * k / 12, .74 + 3.56 * k / 12), (.18, -1.02 + .66 * k / 12, .74 + 3.56 * k / 12)], .016, 4), 'plain', (.5, .5, .46), wear=0) for k in range(1, 12)]; m.t(cyl(.56, .09, 22, .015), 'paintrust', own=True, at=(0, 0, 4.36)); rail(m, [(math.cos(a) * .52, math.sin(a) * .52, 4.44) for a in [2 * pi * i / 10 for i in range(11)]], .34, 9, (.6, .6, .57), (1,), .02, post=.02)
    m.t(cyl(.17, .12, 16, .02), 'steel', (.2, .2, .2), at=(0, 0, 4.44)); m.t(lathe([(.15, 0), (.165, .05), (.15, .1), (.165, .15), (.15, .2), (.165, .25), (.1, .33), (0, .34)], 16), 'plain', (1, .1, .035), at=(0, 0, 4.55), glow=.94, rough=.2, wear=0); m.t(poly_tube([(0, 0, 4.9), (0, 0, 4.97)], .02, 5, True), 'steel', (.3, .3, .3)); m.t(cyl(.24, .5, 14, .03), 'plain', (.5, .5, .46), at=(0, 0, .72)); m.t(box(.44, .44, .36, .04, 2), 'plain', (.32, .33, .32), at=(0, 0, 1.38))
    [m.t(prism([(-.24, 0), (0, .24), (.24, 0), (0, -.24)], .02, 0, 1), 'steel', (.5, .5, .5), m=T(0, 0, 2.15) @ Rot(z=a)) for a in (0, pi / 2)]; m.t(cyl(.24, .02, 10, 0), 'steel', (.5, .5, .5), at=(0, 0, 2.14)); m.t(poly_tube([(0, 0, 1.5), (0, 0, 4.4)], .03, 5), 'steel', (.4, .4, .4))
    for v in m.bm.verts:
        a = ss(.2, -.12, v.co.z + .1 * n3(v.co, 3, 1)); k = v[m.col]
        if a > 0 and v.co.xy.length > .5: v[m.col] = (k.x * (1 - a * .8), k.y * (1 - a * .62), k.z * (1 - a * .82), 1)
    fit(m, (-1.55, -1.55, -.45), (1.55, 1.55, 4.97)); return m
def sail():
    """A 9.5 m cruising yacht riding out the weather with her sails down. Bow forward."""
    m = Machine('sail'); GEL, TEAK, BLUE, AL = (.68, .67, .63), (.42, .27, .14), (.05, .12, .26), (.6, .61, .62)
    sheer = lambda y: .72 + .32 * ss(0, 4.75, y) + .06 * ss(0, -4.75, y); bow = lambda z: 3.75 + 1.0 * min(max((z + .45) / 1.5, 0), 1) ** .8; aft = lambda z: -4.55 - .2 * min(max(z / .8, -1), 1)
    def half(y, z): k = min(max((z + .5) / 1.3, 0), 1); a = min(max(bow(z) - y, 0) / (5.6 - 1.2 * k), 1); f = (1 - (1 - a) ** 2) ** (.95 - .2 * k); g = .74 + .26 * ss(-4.6, -.5, y); return 1.5 * f * g * (1 - (1 - k) ** 2.4) ** .55
    ts = [(1 - math.cos(pi * i / 36)) / 2 for i in range(37)]
    def shell(sx, z0, z1, n, tint, **k):
        rows = []
        for j in range(n + 1):
            r_ = []
            for q in ts: yy = -4.6 + q * 9.35; zt = z1(yy) if callable(z1) else z1; z = z0 + (zt - z0) * j / n; y = aft(z) + q * (bow(z) - aft(z)); r_.append((sx * half(y, z), y, z))
            rows.append(r_)
        m.t(facing(_strip(rows, False, lambda i, j: (i * .26, j * .2)), lambda c: (sx, .4 if c.y > 2 else 0, -.3 if c.z < 0 else 0)), 'plain', tint, wear=0, **k)
    for s in (-1, 1): shell(s, -.499, 0, 6, (.2, .035, .03), rough=1.1); shell(s, 0, .09, 1, BLUE, rough=.5); shell(s, .09, sheer, 6, GEL, rough=.42); E = [(s * (half(y, sheer(y)) - .01), y, sheer(y) + .02) for q in ts for y in [aft(.9) + q * (bow(1) - aft(.9))]]; m.t(poly_tube(E, .035, 6), 'wood', TEAK, wear=.6); m.t(poly_tube([(s * (half(y, sheer(y) - .16) + .006), y, sheer(y) - .16) for q in ts[2:-1] for y in [-4.5 + q * 9]], .016, 4), 'plain', BLUE, wear=0)
    T0 = [(half(aft(z) + .01, z), aft(z), z) for z in (-.3, 0, .3, .55, sheer(-4.6))]; m.t(facing(_strip([[(x * k, y, z) for k in (-1, -.5, 0, .5, 1)] for x, y, z in T0], False, lambda i, j: (i * .5, j * .3)), lambda c: (0, -1, 0)), 'plain', GEL, rough=.42, wear=0); stencil(m, letters('PATIENCE', .2, 1.1, cut=0), lambda x, z: (x, aft(.52 + z) - .015, .52 + z), BLUE, lambda c: (0, -1, 0))
    D = [[(s * (half(y, sheer(y)) - .03), y, sheer(y) + .05 * (1 - s * s)) for s in (-1, -.8, -.5, 0, .5, .8, 1)] for y in [-4.72] + [-4.45 + i * .36 for i in range(26)]]; bm = facing(_strip(D, False, lambda i, j: (D[j][i][0], D[j][i][1])), UP); bmesh.ops.delete(bm, geom=[f for f in bm.faces if abs(f.calc_center_median().x) < .72 and -3.95 < f.calc_center_median().y < -1.9], context='FACES'); m.t(bm, 'wood', (.52, .38, .24), wear=0)
    # cabin with portlights, hatch, sprayhood
    cb = lambda k: [(0, -1.95), (.92 - k * .12, -1.9), (1.0 - k * .12, -.95), (.92 - k * .12, .55), (.55 - k * .1, 1.65 - k * .3), (0, 1.9 - k * .4)]; ring_ = lambda k: cb(k) + [(-x, y) for x, y in cb(k)[-2:0:-1]] + cb(k)[:1]
    m.t(facing(_strip([[(x, y, z) for x, y in ring_(k)] for z, k in ((.7, 0), (.95, .1), (1.18, .25), (1.27, .7), (1.3, 1.4))], False, lambda i, j: (i * .5, j * .25)), lambda c: (c.x, c.y, .4)), 'plain', GEL, rough=.5, wear=0); m.t(plate(ring_(1.4), 1.3, step=.8), 'plain', (.6, .59, .54), wear=0)
    for s in (-1, 1):
        for y, w, lit in ((-1.45, .55, 1), (-.65, .62, 1), (.15, .42, 0)): x = .98 - abs(y + .95) * (.05 if y > -.95 else .08); rot = s * (.055 if y > -.95 else -.08); m.t(box(.05, w, .2, .015, 2), 'steel', AL, m=T(s * x, y, 1.0) @ Rot(z=rot)); m.t(box(.056, w - .06, .14, .01), 'plain', (.95, .7, .38) if lit else (.02, .03, .035), m=T(s * x, y, 1.0) @ Rot(z=rot), rough=.15, glow=.6 if lit else 0, wear=0)
        m.t(poly_tube([(s * .62, -1.5, 1.38), (s * .6, 0, 1.39), (s * .4, 1.0, 1.38)], .02, 6), 'wood', TEAK)
    m.t(box(.6, .6, .07, .02, 2), 'plain', (.03, .04, .05), at=(0, .35, 1.35), rough=.2); m.t(box(.66, .75, .06, .02), 'plain', GEL, at=(0, -1.45, 1.36)); m.t(box(.56, .03, .55, .01), 'wood', TEAK, at=(0, -1.97, 1.02))
    m.t(surf(lambda u, v: (math.cos(pi * (1 - u)) * (.92 - .1 * v), -2.35 + v * 1.0, 1.2 + math.sin(pi * u) ** .6 * .62 * (1 - v * v * .9)), 14, 6, thick=.012), 'plain', BLUE, rough=1.6, wear=0)
    # cockpit
    o = [(-.72, -3.95), (.72, -3.95), (.72, -1.9), (-.72, -1.9), (-.72, -3.95)]; m.t(facing(_strip([[(x, y, z) for x, y in o] for z in (.22, .82)], False, lambda i, j: (i, j * .6)), lambda c: (-c.x, -(c.y + 2.92), 0)), 'plain', (.6, .59, .55), wear=0); m.t(plate(o, .23, step=.5), 'wood', (.45, .32, .2), wear=0)
    for s in (-1, 1): m.t(box(.4, 1.95, .05, .02), 'wood', TEAK, at=(s * .5, -2.92, .6)); m.t(box(.12, 2.15, .24, .05, 2), 'plain', GEL, at=(s * .8, -2.92, .9)); m.t(cyl(.085, .14, 14, .015), 'steel', AL, at=(s * .82, -2.6, 1.02)); m.t(cyl(.07, .12, 14, .015), 'steel', AL, at=(s * .5, -1.75, 1.36))
    W_ = T(0, -3.47, 1.0) @ Rot(x=pi / 2 - .15); m.t(cyl(.11, .75, 14, .02), 'plain', GEL, at=(0, -3.3, .23)); m.t(torus(.4, .02, 28, 6), 'steel', AL, m=W_); [m.t(poly_tube([(0, 0, 0), (math.cos(a) * .4, math.sin(a) * .4, 0)], .012, 5), 'steel', AL, m=W_, wear=0) for a in [i * pi / 3 for i in range(6)]]; m.t(cyl(.1, .1, 14, .03), 'plain', (.03, .03, .03), at=(0, -3.3, 1.0))
    # rig: mast, spreaders, boom with the mainsail tied down, rolled foresail, wires
    X0 = 1.2; m.t(poly_tube([(0, X0, 1.28), (0, X0, 6), (0, X0, 12.1)], .085, 10, True), 'steel', AL, wear=0); m.t(box(.34, .34, .05, .01), 'steel', AL, at=(0, X0, 1.33)); WR = (.35, .35, .36)
    for z, w in ((5.2, .95), (8.7, .7)): [m.t(poly_tube([(0, X0, z), (s * w, X0 - .1, z + .06)], .03, 6), 'steel', AL) for s in (-1, 1)]
    for s in (-1, 1):
        for q in ([(s * 1.38, X0 - .15, sheer(1)), (s * .95, X0 - .1, 5.26), (s * .7, X0 - .1, 8.76), (0, X0, 11.9)], [(s * 1.36, X0 - .5, sheer(1)), (0, X0, 5.15)], [(s * .35, -4.45, sheer(-4.5)), (0, -3.2, 3.6)]): m.t(poly_tube(q, .012, 4), 'steel', WR, wear=0)
    m.t(poly_tube([(0, -3.2, 3.6), (0, X0, 11.95)], .01, 4), 'steel', WR, wear=0); m.t(poly_tube([(0, 4.6, 1.12), (0, 2.9, 6.4), (0, X0 + .08, 11.6)], .06, 9), 'plain', (.7, .69, .64), wear=0); m.t(poly_tube([(0, 4.45, 1.55), (0, 2.6, 7.3)], .075, 9), 'plain', BLUE, wear=0); m.t(cyl(.11, .12, 14, .02), 'plain', (.03, .03, .03), at=(0, 4.6, 1.14))
    m.t(poly_tube([(0, X0 - .1, 2.02), (0, -3.25, 2.1)], .06, 9, True), 'steel', AL); m.t(tube([(0, X0 - .15, 2.42), (0, X0 - .5, 2.32), (0, -.8, 2.26), (0, -2.2, 2.22), (0, -3.1, 2.16)], lambda t: .19 - .09 * t, 10, True, .22, 2.2, 5), 'plain', BLUE, rough=1.6, wear=0); [m.t(torus(.19 - .016 * i, .014, 12, 4), 'plain', (.6, .59, .55), m=T(0, .6 - i * .75, 2.26 - i * .015) @ Rot(x=pi / 2), wear=0) for i in range(5)]; [m.t(poly_tube([(x, -2.6, 2.05), (x * .6, -2.45, 1.1)], .012, 4), 'plain', (.55, .54, .5), wear=0) for x in (-.06, 0, .06)]
    # rails, anchor, liferaft, ring, lights, flag
    G = lambda y, s, h=0: (s * (half(y, sheer(y)) - .07), y, sheer(y) + h)
    for s in (-1, 1):
        rail(m, [G(y, s) for y in (-4.1, -2.9, -1.4, .2, 1.8, 3.2)], .62, 9, AL, (.5, 1), .009, 'steel', .016)
        for q in ([G(3.2, s, .62), (s * .28, 4.4, sheer(4.4) + .66), (0, 4.72, sheer(4.6) + .66)], [(s * .28, 4.4, sheer(4.4) + .66), (s * .22, 4.3, sheer(4.3))], [G(-4.1, s, .62), (s * .95, -4.5, sheer(-4.5) + .62), (s * .45, -4.52, sheer(-4.5) + .62)], [(s * .95, -4.5, sheer(-4.5) + .62), (s * .95, -4.48, sheer(-4.5))]): m.t(poly_tube(q, .017, 6), 'steel', AL, wear=0)
        lamp(m, (s * .13, 4.62, sheer(4.5) + .7), .04, (1, .05, .04) if s < 0 else (.05, .9, .25))
    m.t(poly_tube([(0, 4.2, sheer(4.2) + .06), (0, 4.8, sheer(4.7) + .05)], .03, 6), 'steel', AL); m.t(prism([(-.14, -.2), (.16, -.12), (.16, -.06), (-.05, .02)], .3, .01, 1), 'steel', (.42, .42, .42), at=(0, 4.6, sheer(4.7) - .08)); m.t(box(.5, .7, .24, .06, 2), 'plain', (.66, .65, .6), at=(0, 1.75, 1.2)); m.t(torus(.26, .06, 18, 8), 'plain', (.85, .2, .02), m=T(.75, -4.55, sheer(-4.5) + .38) @ Rot(x=pi / 2))
    lamp(m, (0, X0, 12.2), .09, glow=.94); m.t(poly_tube([(0, X0, 12.1), (0, X0 - .02, 12.44)], .008, 4), 'steel', (.3, .3, .3), wear=0); m.t(surf(lambda u, v: (.05 * math.sin(v * 7), -4.7 - v * .75, 1.55 + u * .45 - v * .12), 3, 9, thick=.008), 'plain', own=True, wear=0, rough=1.6); m.t(poly_tube([(0, -4.5, .8), (0, -4.75, 2.08)], .014, 5), 'wood', TEAK)
    fit(m, (-1.51, -4.75, -.48), (1.51, 4.75, 12.44)); return m
def lighthouse():
    m = Machine('lighthouse'); r = random.Random(31); WHT, RED, IRON_ = (.62, .61, .57), (.46, .045, .03), (.05, .055, .06); R.seed(31)
    for i in range(27):  # the reef: broken blocks, biggest in the middle
        a = r.random() * 6.28; d = r.random() ** .7 * 10.4; q = 3.5 + r.random() * 3.2 - d * .13; bm = rock(i + 5, q, q * (.7 + r.random() * .4), q * .85, 4, 26, .5, .2, 2.3); z = 1.6 - d * .34; m.t(bm, 'rock', (.17 + r.random() * .05, .165, .17), m=T(math.cos(a) * d, math.sin(a) * d, z) @ Rot(z=r.random() * 6), rough=1.1, scale=2.2, jit=.12)
    for v in m.bm.verts:
        z = v.co.z + .8 * n3(v.co, .5, 2); a = ss(3.0, 1.2, z); g = ss(1.2, -.6, z); c = v[m.col]; v[m.col] = (c.x * (1 - .55 * a) * (1 - .5 * g), c.y * (1 - .42 * a) * (1 - .3 * g), c.z * (1 - .62 * a) * (1 - .6 * g), 1)
    # tower: stone foot, six painted bands with weather stains, deep windows
    rad = lambda z: 3.16 - .0612 * (z - 4) + .5 * max(0, 1 - (z - 3.4) / 2.2) ** 2.2; circ = lambda k, n=28: [(math.cos(2 * pi * i / n) * k, math.sin(2 * pi * i / n) * k) for i in range(n + 1)]; m.t(lathe([(4.6, 1.2), (4.55, 3.2), (4.35, 3.45), (3.6, 3.5)], 28), 'stone', (.32, .31, .29), scale=1.6)
    for i in range(6):
        z0, z1 = 3.4 if i == 0 else 4 + i * 4, 8 + i * 4; n = 3; rows = [[(x, y, z0 + (z1 - z0) * j / n) for x, y in circ(rad(z0 + (z1 - z0) * j / n))] for j in range(n + 1)]; m.p(sheet(rows, lambda a, b: suv('wall', a / 28 * .6 + i * .13, .02 + .96 * b / n), lambda q: (q.x, q.y, 0)), RED if i % 2 else WHT, 1.35)
    for z, a in ((9.5, 0), (14, 1.9), (18.6, 3.7), (23.2, 5.4), (17, 5.9), (11, 3.5)):
        M = T(math.cos(a) * rad(z), math.sin(a) * rad(z), z) @ Rot(z=a + pi / 2); m.t(box(1.1, .5, 1.75, .06, 2), 'stone', (.5, .49, .46), m=M); m.t(box(.7, .54, 1.3, .02), 'plain', (1, .72, .4), m=M, glow=.5, rough=.3, wear=0); m.t(box(.06, .58, 1.3, 0), 'plain', WHT, m=M, wear=0); m.t(box(.7, .58, .06, 0), 'plain', WHT, m=M, wear=0); m.t(box(1.3, .7, .14, .03), 'stone', (.42, .41, .38), m=M @ T(0, 0, -.92))
    M = T(-rad(4.6) * .72, rad(4.6) * .72, 4.75) @ Rot(z=pi * 1.25); m.t(box(1.7, .8, 2.7, .08, 2), 'stone', (.42, .41, .38), m=M); m.p(panel(1.15, 2.2, 'door'), (.05, .16, .12), m=M @ T(0, -.42, -.12)); lamp(m, M @ Vector((0, -.6, 1.6)), .14)
    # gallery on brackets, lantern room, lens, dome
    m.t(lathe([(1.75, 26.9), (1.95, 27.2), (2.0, 27.5), (2.5, 27.95), (2.55, 28.05), (2.55, 28.28), (2.45, 28.34), (1.3, 28.36)], 32), 'plain', IRON_); [m.t(prism([(0, 0), (.75, .72), (.75, .85), (0, .85)], .14, .02, 1), 'paintrust', IRON_, m=Rot(z=i * pi / 8) @ T(0, 1.75, 27.2)) for i in range(16)]
    ring_ = lambda k, z, n=20: [(math.cos(2 * pi * i / n) * k, math.sin(2 * pi * i / n) * k, z) for i in range(n + 1)]; rail(m, ring_(2.4, 28.32), 1.1, .7, (.09, .09, .09), (.33, .66, 1), .028, post=.035, seg=4); m.t(lathe([(1.42, 28.3), (1.42, 28.8), (1.5, 28.85), (1.38, 28.92)], 20), 'paintrust', RED)
    for i in range(12): a, b = 2 * pi * i / 12, 2 * pi * (i + 1) / 12; p = lambda q, z: (math.cos(q) * 1.36, math.sin(q) * 1.36, z); m.t(poly_tube([p(a, 28.85), p(a, 30.45)], .045, 5), 'plain', IRON_, wear=0); m.t(poly_tube([p(a, 28.9), p(b, 29.65), p(a, 30.4)] if i % 2 else [p(b, 28.9), p(a, 29.65), p(b, 30.4)], .025, 4), 'plain', IRON_, wear=0)
    m.t(poly_tube(ring_(1.36, 29.65, 12), .03, 4), 'plain', IRON_, wear=0); m.t(cyl(.5, .5, 16, .05), 'steel', (.4, .32, .14), at=(0, 0, 28.4)); m.t(lathe([(.3, 28.9), (.62, 29.05), (.55, 29.12), (.82, 29.3), (.74, 29.36), (.95, 29.62), (.95, 29.7), (.74, 29.96), (.82, 30.02), (.55, 30.2), (.62, 30.27), (.3, 30.42)], 20), 'plain', (1, .84, .54), glow=.94, rough=.2, wear=0, jit=0)
    m.t(lathe(smooth_profile([(1.72, 30.4), (1.66, 30.55), (1.35, 30.95), (.75, 31.35), (.3, 31.5)], 4), 24), 'paintrust', RED); m.t(torus(1.7, .06, 24, 6), 'plain', IRON_, at=(0, 0, 30.42)); [m.t(poly_tube([(math.cos(a) * 1.7, math.sin(a) * 1.7, 30.5), (math.cos(a) * 1.36, math.sin(a) * 1.36, 30.99), (math.cos(a) * .3, math.sin(a) * .3, 31.55)], .03, 4), 'plain', RED, wear=0) for a in [i * pi / 6 for i in range(12)]]; m.t(ball(.32, 14, 10), 'steel', (.45, .36, .16), at=(0, 0, 31.68)); m.t(poly_tube([(0, 0, 31.8), (0, 0, 31.98)], .025, 5, True), 'steel', (.3, .3, .3))
    # keeper's house on a stone platform: tiled roof, chimney, porch, tank, steps
    H = T(-1.5, -7.2, 0) @ Rot(z=.15); m.t(box(9.2, 10.4, 3.6, .25, 2), 'stone', (.3, .29, .27), m=T(-1, -7, 1.9) @ Rot(z=.2), scale=1.6); hw, hl, h0, h1 = 5, 6, 3.6, 6.6; m.p(walls(rrect(hw, hl, .06, 1), h0, h1, .2, top=.9), WHT, 1.35, m=H)
    for s in (-1, 1):
        bm = bmesh.new(); bm.faces.new([bm.verts.new(q) for q in ((-hw / 2, s * hl / 2, h1), (hw / 2, s * hl / 2, h1), (0, s * hl / 2, h1 + 2.0))]); m.t(facing(bm, lambda c, s=s: (0, s, 0)), 'plain', WHT, m=H, wear=0); n = 9; a, b = Vector((s * (hw / 2 + .45), 0, h1 - .34)), Vector((0, 0, h1 + 2.08))
        for i in range(n): p, q = a.lerp(b, i / n), a.lerp(b, (i + 1.18) / n); d = q - p; c = (p + q) / 2; m.t(box(d.length, hl + .7, .07, .015), 'stone', (.2 + .03 * (i % 2), .075, .055), m=H @ T(c.x, 0, c.z + .04) @ Rot(y=-math.atan2(d.z, d.x)), jit=.12, scale=1.4)
        m.t(poly_tube([(s * (hw / 2 + .52), -hl / 2 - .3, h1 - .42), (s * (hw / 2 + .52), hl / 2 + .3, h1 - .42)], .08, 6), 'plain', (.3, .3, .3), m=H)
    m.t(poly_tube([(0, -hl / 2 - .36, h1 + 2.15), (0, hl / 2 + .36, h1 + 2.15)], .12, 7, True), 'stone', (.22, .08, .06), m=H); m.t(box(.8, .8, 2, .05, 2), 'stone', (.36, .2, .15), m=H @ T(.9, 1.7, h1 + 1.9)); m.t(box(.95, .95, .14, .03), 'stone', (.4, .39, .36), m=H @ T(.9, 1.7, h1 + 2.95)); [m.t(lathe([(.15, 0), (.17, .45), (.12, .46)], 10), 'stone', (.4, .16, .1), m=H @ T(.9 + q, 1.7, h1 + 3)) for q in (-.2, .2)]
    for s, d in ((-1, '-x'), (1, 'x')):
        for y in (-1.7, 1.7): M = H @ face(s * hw / 2, y, 5.15, d); window(m, M @ T(0, -.02, 0), .9, 1.1, True, d=.09); m.t(box(.05, .06, 1.1, 0), 'plain', WHT, m=M @ T(0, -.03, 0), wear=0); m.t(box(.95, .06, .05, 0), 'plain', WHT, m=M @ T(0, -.03, 0), wear=0); m.t(box(1.3, .3, .1, .02), 'stone', (.4, .39, .36), m=M @ T(0, -.08, -.72)); [m.t(box(.48, .06, 1.2, .015), 'wood', (.06, .2, .16), m=M @ T(q * .85, -.06, 0)) for q in (-1, 1)]
    m.p(panel(1, 2.1, 'door'), (.06, .2, .16), m=H @ face(-hw / 2 - .03, 0, 4.68, '-x')); m.t(box(1.2, 1.6, .1, .03), 'stone', (.2, .075, .055), m=H @ T(-hw / 2 - .5, 0, 5.95) @ Rot(y=-.25)); [m.t(poly_tube([(-hw / 2 - .95, y, 3.6), (-hw / 2 - .95, y, 5.8)], .06, 6), 'wood', (.45, .4, .32), m=H) for y in (-.7, .7)]; lamp(m, H @ Vector((-hw / 2 - .2, .75, 5.6)), .13)
    m.t(lathe(smooth_profile([(0, -1.3), (.55, -1.2), (.75, -.9), (.75, .9), (.55, 1.2), (0, 1.3)], 2), 14), 'paintrust', (.45, .44, .4), m=T(2.6, -9.6, 4.5) @ Rot(x=pi / 2)); [m.t(box(1.2, .2, .8, .03), 'stone', (.36, .35, .33), at=(2.6, y, 3.9)) for y in (-10.4, -8.8)]
    for i in range(12): m.t(box(1.7, .5, .3, .04), 'stone', (.34, .33, .31), m=T(-5.9 - i * .36, -4.4, 3.5 - i * .29) @ Rot(z=pi / 2 + .05))
    rail(m, [(-5.8, -3.45, 3.7), (-9.8, -3.3, .3)], 1, 1.2, (.09, .09, .09), (.5, 1)); rail(m, [(-4.6, -12.6, 3.7), (4.2, -11, 3.7), (3, -5.2, 3.7)], 1.05, 1.6, (.09, .09, .09), (.5, 1))
    m.t(poly_tube([(3, -3.9, 3.4), (3, -3.9, 9.4)], .06, 6), 'wood', (.6, .59, .55)); m.t(surf(lambda u, v: (3 + .1 * math.sin(v * 6), -3.95 - v * 1.7, 8.2 + u * 1.05 - v * .15), 3, 10, thick=.01), 'plain', RED, rough=1.6, wear=0)
    fit(m, (-10.8, -14.5, -6.9), (14.1, 12.9, 31.95)); return m
MAKE = {'freighter': (tanker, 3.5), 'ship2': (wreck, 3), 'rig': (rig, 4), 'adrift': (adrift, .8), 'navbuoy': (navbuoy, 1), 'sail': (sail, 1), 'lighthouse': (lighthouse, 2)}
if __name__ == '__main__':
    want = sys.argv[sys.argv.index('--') + 1].split(',') if '--' in sys.argv else list(MAKE); pk = Pack('try_ships.bin' if '--' in sys.argv else 'ships.bin')
    for n in want: f, ao = MAKE[n]; pk.add(f(), lods=(1, .2), ao=ao, sharp=.6)
    pk.save()
