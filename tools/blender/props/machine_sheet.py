# Paints the shared picture for ships and machines: hull plates with weld seams, rust runs, deck plates, container walls, vents, doors, tyres.
# Everything starts as a height field in metres; normals, cavity dirt and rust come out of it. Paint is neutral grey (the model's tint colours it), rust is coloured.
# blender --background --factory-startup --python tools/blender/props/machine_sheet.py
import bpy, numpy as np, os, subprocess, sys, tempfile
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/models/props/tex')
W = H = 2048
col = np.full((H, W, 3), .5, np.float32); nor = np.zeros((H, W, 3), np.float32); nor[..., :2] = .5; nor[..., 2] = .6
rng = np.random.default_rng(7)
def noise(h, w, size, beta=1.0, seed=0, ax=1.0):
    """Tiling cloud noise, about -1..1. size: largest feature in pixels, ax > 1 stretches it downwards."""
    r = np.random.default_rng(seed); fy = np.fft.fftfreq(h)[:, None] * ax; fx = np.fft.fftfreq(w)[None]; f = np.sqrt(fx * fx + fy * fy); a = np.where(f < 1 / size, 0, 1 / np.maximum(f, 1e-6) ** (1 + beta)); a[0, 0] = 0
    z = np.fft.ifft2(np.fft.fft2(r.standard_normal((h, w))) * a).real; return (z / (z.std() * 2.2)).astype(np.float32)
def blur(a, r):
    for ax in (0, 1):
        n = a.shape[ax]; f = np.exp(-2 * (np.pi * np.fft.rfftfreq(n) * r) ** 2); f = f[:, None] if ax == 0 else f[None]; a = np.fft.irfft(np.fft.rfft(a, axis=ax) * f, n, axis=ax)
    return a.astype(np.float32)
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def runs(src, length, seed=0, wob=.35):
    """Rust carried down by water: every row passes a little less on. length in pixels."""
    h, w = src.shape; r = np.random.default_rng(seed); k = np.exp(-1 / (length * (.35 + r.random(w) * 1.1))); out = np.zeros_like(src); c = np.zeros(w, np.float32)
    for y in range(h):
        c = np.maximum(c * k, src[y]); s = (np.roll(c, 1) + np.roll(c, -1)) * .5; c = c * (1 - wob * .12) + s * wob * .12; out[y] = c
    return out
RUST = np.array([[.27, .096, .034], [.14, .05, .022], [.36, .155, .055]], np.float32)
def put(y0, x0, mpp, hgt, rust=None, dark=None, tone=None, rough=.55, seed=0, vm=None):
    """Finishes one field: mpp metres per pixel (x), vm (y)."""
    h, w = hgt.shape; vm = vm or mpp; gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) / (2 * mpp); gy = np.gradient(hgt, axis=0) / vm
    if rust is None: rust = np.zeros_like(hgt)
    rust = np.clip(rust, 0, 1); n1 = noise(h, w, 60, .6, seed + 1); n2 = noise(h, w, 500, 1, seed + 2)
    gx += np.gradient(n1 * rust * .004 / 1, axis=1) / .02; gy += np.gradient(n1 * rust * .004, axis=0) / .02
    q = 1 / np.sqrt(gx * gx + gy * gy + 1); cav = np.clip((blur(hgt, 5) - hgt) / (mpp * 3), 0, 1)
    p = np.full((h, w), .5, np.float32) * (1 + n2 * .09 + n1 * .04) * (1 - cav * .75)
    if tone is not None: p *= tone
    c = np.repeat(p[..., None], 3, 2); k = np.clip(n1 * .5 + .5, 0, 1)[..., None]; rc = np.where(k < .5, RUST[1] + (RUST[0] - RUST[1]) * k * 2, RUST[0] + (RUST[2] - RUST[0]) * (k * 2 - 1)); rc = rc * (1 - cav[..., None] * .5)
    a = rust[..., None]; c = c * (1 - a) + rc * a
    if dark is not None: c *= (1 - np.clip(dark, 0, 1))[..., None]
    ro = rough + n1 * .05 + rust * (.92 - rough)
    col[y0:y0 + h, x0:x0 + w] = c; nor[y0:y0 + h, x0:x0 + w] = np.dstack([-gx * q * .5 + .5, gy * q * .5 + .5, np.clip(ro, 0, 1)])  # +y up in the picture
def grid(h, w): return np.mgrid[0:h, 0:w].astype(np.float32)
def seam(d, w): return np.exp(-(d / w) ** 2)
def plates(h, w, mx, my, strake, length, seed, bead=.012, dent=.02, frames=.75):
    """Rows of welded plates; frames press through the thin skin between them."""
    y, x = grid(h, w); X = x * mx; Y = y * my; L = w * mx; r = np.random.default_rng(seed); n = int(round(h * my / strake)); s = h * my / n; hg = np.zeros((h, w), np.float32); tone = np.ones((h, w), np.float32); mask = np.zeros((h, w), np.float32)
    row = np.minimum((Y / s).astype(int), n - 1); d = np.minimum(np.abs(Y - row * s), np.abs(Y - (row + 1) * s)); m1 = seam(d, max(.03, my)); m1[:2] = 0; m1[-2:] = 0; hg += m1 * bead; mask = np.maximum(mask, m1)
    for i in range(n):
        q = row == i; c = max(1, int(round(L / length))); step = L / c; off = r.random() * step; u = (X + off) % L; k = (u / step).astype(int); dx = np.minimum(u % step, step - u % step); m2 = seam(dx, max(.03, mx)) * q; hg += m2 * bead; mask = np.maximum(mask, m2); t = 1 + (r.random(c + 1) - .5) * .13; tone = np.where(q, t[np.minimum(k, c)], tone)
    f = max(1, int(round(L / frames))); hg += -dent * (.5 + .5 * noise(h, w, 400, 1, seed + 5)) * (np.abs(np.sin(np.pi * X * f / L)) ** .7) * (np.abs(np.sin(np.pi * Y / s)) ** .5); hg += noise(h, w, 300, 1.4, seed + 9) * dent * .5
    return hg, mask, tone, X, Y
# 0..448 hull side, 118 x 14 m, top row = deck edge
h, w = 448, W; mx, my = 118 / w, 14 / h; hg, mask, tone, X, Y = plates(h, w, mx, my, 2.0, 9.5, 11, .014, .03); n = noise(h, w, 90, .7, 3); big = noise(h, w, 700, .9, 4); src = np.zeros((h, w), np.float32)
for i, x0 in enumerate(np.arange(6, 116, 7.3)):  # scuppers: a slot and what ran out of it
    q = (np.abs(X - x0) < .32) & (np.abs(Y - .95) < .13); hg[q] -= .09; rim = (np.abs(X - x0) < .42) & (np.abs(Y - .95) < .22) & ~q; hg[rim] += .02; src[(np.abs(X - x0) < .3 + .1 * (i % 3)) & (np.abs(Y - 1.1) < .1)] = .75 + .25 * rng.random()
fine = noise(h, w, 24, .4, 6); src = np.maximum(src, (mask > .5) * (fine > .55) * np.clip(big + .5, 0, 1) * .75); src = np.maximum(src, sst(.88, 1.2, fine + n * .5 + big * .45) * .95); src[:5] = np.maximum(src[:5], (fine[:5] > .35) * .7)
rs = np.maximum(runs(src * .9, 95, 5) * (.72 + .28 * n), src * .9); wl = sst(8.2, 9.4, Y) * sst(10.6, 9.9, Y); rs = np.maximum(rs, wl * sst(.1, 1.1, fine + big) * .7); scr = noise(h, w, 260, .9, 21, .05); rs = np.maximum(rs, sst(.95, 1.25, scr) * sst(3, 5, Y) * sst(8.6, 7.6, Y) * .6)  # fender scrapes
white = runs(sst(.8, 1.1, noise(h, w, 40, .5, 8)) * .5, 60, 9); put(0, 0, mx, hg, sst(.08, .85, rs) * .92, sst(9.6, 14, Y) * .35 + white * .25, tone, .5, 30, my)
# 448..832 wreck: the same trade, forty years later. 92 x 12 m
h = 384; mx, my = 92 / w, 12 / h; hg, mask, tone, X, Y = plates(h, w, mx, my, 2.0, 8, 12, .016, .085); n = noise(h, w, 110, .7, 13); big = noise(h, w, 600, .9, 14); rs = np.maximum(sst(-.75, .1, n * .6 + big), runs(sst(.3, .8, n), 120, 15)); flake = sst(.05, .12, n * .6 + big + .55); hg += (1 - flake) * .02
st = noise(h, w, 300, .7, 18, .07); put(448, 0, mx, hg, rs * .94, runs(sst(.8, 1.2, noise(h, w, 50, .6, 17)), 55, 19) * .4 + sst(.1, 1.2, st) * .45 + sst(6.5, 11, Y) * .5, tone, .6, 40, my)
# 832..1088 painted house wall, 32 x 4 m: panels, stiffeners behind the plate, weeping bolts
h = 256; mx, my = 32 / w, 4 / h; hg, mask, tone, X, Y = plates(h, w, mx, my, 2.0, 5.3, 21, .007, .008, .8); n = noise(h, w, 80, .6, 23); src = np.zeros((h, w), np.float32)
for i in range(46): x0, y0 = rng.random() * 32, rng.random() * 3.2; src[(X - x0) ** 2 + (Y - y0) ** 2 < (.02 + .03 * rng.random()) ** 2] = .5 + .5 * rng.random()
src = np.maximum(src, (mask > .6) * (n > .75) * .8); put(832, 0, mx, hg, sst(.12, .9, runs(src, 60, 24)), runs(sst(.7, 1.1, n) * .3, 70, 25) * .5, tone, .42, 50, my)
# 1088..1344 container side 12.2 x 2.6 m (left 1024), door end and two plain panels (right)
h, w2 = 256, 1024; y, x = grid(h, w2); X, Y = x * 12.2 / w2, y * 2.6 / h; t = (X / .278) % 1; rib = sst(.1, .24, t) * sst(.74, .6, t); inn = (Y > .17) & (Y < 2.43) & (X > .16) & (X < 12.04); hg = np.where(inn, -.045 + rib * .036, 0) + np.where((Y < .17) | (Y > 2.43), .01, 0); n = noise(h, w2, 70, .6, 31); b = noise(h, w2, 500, .9, 32)
src = np.maximum(sst(.8, 1.1, n + b * .4), (np.abs(Y - 2.43) < .03) * (n > .1) * .9); src = np.maximum(src, (np.abs(Y - .17) < .02) * (n > .45) * .8); put(1088, 0, 12.2 / w2, hg, sst(.15, .8, runs(src, 34, 33)), None, 1 + b * .08, .5, 60, 2.6 / h)
y, x = grid(256, 256); X, Y = x / 256 * 2.44, y / 256 * 2.6; hg = np.zeros((256, 256), np.float32); hg[(np.abs(X - 1.22) < .014)] = -.04; hg[((X > .1) & (X < 1.17) | (X > 1.27) & (X < 2.34)) & (Y > .14) & (Y < 2.46)] = -.02
for k in range(4): hg[((X > .1) & (X < 1.17) | (X > 1.27) & (X < 2.34)) & (np.abs(Y - .55 - k * .5) < .05)] = -.04
for q in (.38, .86, 1.58, 2.06): rod = np.abs(X - q) < .03; hg[rod] = .035; hg[(np.abs(X - q) < .07) & (np.abs(Y - 1.55) < .05)] = .05; hg[(np.abs(X - q - .14) < .15) & (np.abs(Y - 1.55) < .018)] = .06
n = noise(256, 256, 60, .6, 35); put(1088, 1024, 2.44 / 256, hg, sst(.2, .8, runs(sst(.65, 1, n) + (hg > .03) * (n > .3) * .8, 26, 36)), None, None, .5, 70, 2.6 / 256)
def cell(i, f, seed, row=1344, **k): y, x = grid(256, 256); u, v = x / 256, y / 256; hg, rs, dk, tn = f(u, v, noise(256, 256, 60, .6, seed)); put(row, i * 256, 1 / 256, hg, rs, dk, tn, k.get('rough', .5), seed)
def louvre(u, v, n): t = (v * 9) % 1; a = (np.abs(u - .5) < .43) & (np.abs(v - .5) < .444); return np.where(a, -.05 + .05 * t, .012), sst(.35, .9, n) * .8, np.where(a, .55 * (1 - t), 0), None
def door(u, v, n):
    d = np.maximum(np.abs(u - .5) - .3, np.abs(v - .5) - .38); d2 = np.where(d > 0, np.hypot(np.maximum(np.abs(u - .5) - .3, 0), np.maximum(np.abs(v - .5) - .38, 0)), d); hg = sst(.05, .03, d2) * .03 - np.exp(-((d2 - .05) / .01) ** 2) * .02; r = np.hypot(u - .5, v - .5); hg += np.exp(-((r - .1) / .013) ** 2) * .03 + (r < .025) * .03
    for a in (.2, .8): hg += ((np.abs(v - a) < .02) & (np.abs(u - .82) < .07)) * .03 + ((np.abs(v - a) < .015) & (np.abs(u - .2) < .06)) * .03
    return hg, sst(.25, .85, runs((np.abs(d2 - .05) < .012) * (n > .2) * .9, 40, 4)), None, None
def fan(u, v, n): r = np.hypot(u - .5, v - .5); a = np.arctan2(v - .5, u - .5); g = np.abs((r * 22) % 1 - .5) < .22; b = sst(.2, .9, np.sin(a * 6 + r * 9)); return np.where(r < .42, np.where(g, .012, -.05), .02 * (r < .46)), sst(.6, 1, n) * .7, np.where((r < .42) & ~g, .75 - .3 * b, 0), None
def hatch(u, v, n): d = .5 - np.maximum(np.abs(u - .5), np.abs(v - .5)); hg = sst(.05, .075, d) * .05; b = (((u * 8) % 1 - .5) ** 2 + ((v * 8) % 1 - .5) ** 2 < .012) & (d < .07) & (d > .02); return hg + b * .02 + noise(256, 256, 150, 1.2, 5) * .008, sst(.3, .85, runs(np.maximum(sst(.5, .9, n), (np.abs(d - .06) < .012) * .8 * (n > 0)), 18, 6)), None, None
def tread(u, v, n): p = ((u * 12 + v * 12) % 2 < 1); a, b = (u * 12) % 1 - .5, (v * 12) % 1 - .5; s = np.where((np.floor(u * 12) + np.floor(v * 12)) % 2 < 1, a, b); q = np.where((np.floor(u * 12) + np.floor(v * 12)) % 2 < 1, b, a); return sst(1, .6, np.hypot((s + q) / .2, (s - q) / .75)) * .006, sst(.7, 1.1, n) * .6, None, 1 + n * .1
def tyre(u, v, n): z = np.abs(((u * 8 + np.abs(v - .5) * 3) % 1) - .5); g = (z < .1) | (np.abs(np.abs(v - .5) - .16) < .02) | (np.abs(v - .5) < .012); return np.where(g, -.03, 0), np.zeros_like(u), np.where(g, .7, .1), None
def grille(u, v, n): g = (np.abs((u * 14) % 1 - .5) < .3) & (np.abs((v * 10) % 1 - .5) < .3); return np.where(g, -.03, 0), sst(.7, 1, n) * .5, np.where(g, .85, 0), None
def bolts(u, v, n): hg = sst(.0, .02, np.minimum(v % .5, .5 - v % .5)) * .01; b = np.hypot(((u * 8) % 1 - .5), ((v * 8) % 2 - 1) ) ; return hg + sst(.2, .14, b) * .015, sst(.35, .9, runs(np.maximum(sst(.75, 1, n), (np.abs(b - .22) < .03) * (n > 0) * .8), 22, 8)), None, None
for i, f in enumerate((louvre, door, fan, hatch, tread, tyre, grille, bolts)): cell(i, f, 80 + i * 3, rough=.85 if f is tyre else .5)
# 1600..2048 deck, 64 x 14 m: plates, lashing points, walked-off paint, standing rust. Also right of the container door: bare rusted roof.
h, w = 448, W; mx, my = 64 / w, 14 / h; hg, mask, tone, X, Y = plates(h, w, mx, my, 2.33, 8, 51, .008, .02, .8); n = noise(h, w, 120, .8, 52); big = noise(h, w, 600, .9, 53); cl = np.hypot((X % 4) - 2, (Y % 3.5) - 1.75); hg += sst(.16, .1, cl) * .025; rs = np.maximum(sst(.35, .95, n * .7 + big * .8), (np.abs(cl - .2) < .06) * (n > -.1) * .8); rs = np.maximum(rs, (mask > .5) * (n > .1) * .75)
put(1600, 0, mx, hg, rs * .95, sst(.6, 1, noise(h, w, 200, 1, 55)) * .3, tone * (1 + sst(0, 1, noise(h, w, 500, 1, 56, .08)) * .25), .62, 90, my)
h, w = 256, 768; hg, mask, tone, X, Y = plates(h, w, 12 / w, 4 / h, 2, 4, 61, .01, .03); n = noise(h, w, 80, .7, 62); put(1088, 1280, 12 / w, hg, sst(-.5, .5, n + noise(h, w, 300, 1, 63)), None, tone, .7, 95, 4 / h)
# file values: colour in sRGB, rows bottom first for Blender
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def save(a, name, q):
    im = bpy.data.images.new('o', W, H); px = np.ones((H, W, 4), np.float32); px[..., :3] = np.clip(a, 0, 1)[::-1]; im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(px.ravel()); t = os.path.join(tempfile.gettempdir(), 'tm_' + name + '.png'); im.filepath_raw = t; im.file_format = 'PNG'; im.save()
    subprocess.run(['cwebp', '-quiet', '-m', '6', '-q', str(q), '-sharp_yuv', t, '-o', os.path.join(OUT, name + '.webp')], check=True)
save(srgb(np.clip(col, 0, 1)), 'machine_c', 82); save(nor, 'machine_n', 84); print('SHEET', col.min(), col.max())
