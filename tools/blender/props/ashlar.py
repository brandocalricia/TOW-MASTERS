# The masonry picture of the Sunken City: 6 x 6 m of worn cut stone, ten courses, tiling both ways. ruins.py builds its blocks on the same joints.
# blender --background --factory-startup --python tools/blender/props/ashlar.py      -> tex/ashlar_c.webp, ashlar_n.webp
import random
TILE, N = 6.0, 10
def joints(j):
    """Upright joints of course j over one tile, in metres."""
    r = random.Random(j % N * 31 + 7); w = []
    while sum(w) < TILE - .55: w.append(r.uniform(.62, 1.35))
    k = TILE / sum(w); x = r.random() * .8 + (j % 2) * .4; o = []
    for q in w: o.append(x % TILE); x += q * k
    return sorted(o)
def paint():
    import bpy, numpy as np, os, subprocess, tempfile
    OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/models/props/tex'); S = 1024; mpp = TILE / S
    def noise(size, beta=1.0, seed=0, ax=1.0):
        r = np.random.default_rng(seed); fy = np.fft.fftfreq(S)[:, None] * ax; fx = np.fft.fftfreq(S)[None]; f = np.sqrt(fx * fx + fy * fy); a = np.where(f < 1 / size, 0, 1 / np.maximum(f, 1e-6) ** (1 + beta)); a[0, 0] = 0
        z = np.fft.ifft2(np.fft.fft2(r.standard_normal((S, S))) * a).real; return z / (z.std() * 2.2)
    def blur(a, r): f = np.exp(-2 * (np.pi * np.fft.fftfreq(S) * r) ** 2); return np.fft.ifft2(np.fft.fft2(a) * f[:, None] * f[None]).real
    sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    y, x = np.mgrid[0:S, 0:S]; X0, Y0 = (x + .5) * mpp, (y + .5) * mpp; wb, wc = noise(90, .8, 1), noise(90, .8, 2); X, Y = X0 + wb * .012, (Y0 + wc * .010) % TILE; C = TILE / N
    row = np.minimum((Y / C).astype(int), N - 1); hg = np.zeros((S, S)); tone = np.ones((S, S)); warm = np.zeros((S, S)); edge = np.zeros((S, S)); rough = np.zeros((S, S)); crack = np.zeros((S, S)); rng = random.Random(3); n1, n2, n3 = noise(40, .5, 3), noise(160, .9, 4), noise(14, .2, 5)
    for j in range(N):
        J = joints(j); q = row == j; v = np.abs(Y - (j + .5) * C)
        for i, a in enumerate(J):
            w = (J[(i + 1) % len(J)] - a) % TILE; u = (X - a) % TILE; k = q & (u < w); r = rng.uniform(.03, .1); worn = rng.random(); dx, dy = w / 2 - np.abs(u - w / 2), C / 2 - v  # distance to the joint, corners rounded
            ox, oy = np.maximum(r - dx, 0), np.maximum(r - dy, 0); d = np.where((dx < r) & (dy < r), r - np.hypot(ox, oy), np.minimum(dx, dy)); d = d - np.maximum(0, n1 * .5 + n2 * .7 - .35) * (.03 + .06 * worn)
            tx, ty = rng.uniform(-.014, .014), rng.uniform(-.012, .012); h = rng.uniform(-.018, .014) + tx * (u / w - .5) * 2 + ty * (Y - (j + .5) * C) / C * 2; h = h - .05 * (1 - sst(.004, .034 + .03 * worn, d)) - .014 * (1 - sst(.02, .12, d)); h = h + n2 * .009 * (.4 + worn) + n3 * .0022
            pit = sst(.62 - .25 * worn, 1.0, noise(22, .3, 60 + j * 9 + i)) if worn > .45 else 0; h = h - pit * .012
            if rng.random() < .16: cx, m = w * rng.uniform(.3, .7), rng.uniform(-.5, .5); cr = np.exp(-((u - cx - m * (Y - (j + .5) * C) - n1 * .04) / .007) ** 2); h = h - cr * .022; crack[k] = cr[k]
            hg[k] = h[k]; tone[k] = rng.uniform(.74, 1.22); warm[k] = rng.uniform(-1, 1); edge[k] = (1 - sst(.0, .03, d))[k]
    cav = np.clip((blur(hg, 7) - hg) / .02, 0, 1); lift = np.clip((hg - blur(hg, 5)) / .012, 0, 1); gx = (np.roll(hg, -1, 1) - np.roll(hg, 1, 1)) / (2 * mpp); gy = (np.roll(hg, -1, 0) - np.roll(hg, 1, 0)) / (2 * mpp); q = 1 / np.sqrt(gx * gx + gy * gy + 1)
    crust = sst(.1, 1.0, noise(300, .8, 11, 7) * .8 + noise(60, .6, 12) * .35); lich = sst(.75, .95, noise(46, .5, 13) + noise(260, .9, 14) * .5); p = .5 * tone * (1 + n2 * .13 + n1 * .10 + n3 * .05) * (1 - cav * .55) * (1 + lift * .3) * (1 - crust * .42)
    c = np.dstack([p * (1 + warm * .07 + .02), p, p * (1 - warm * .09 - .02)]); moss = np.clip(sst(.35, 1, edge) * sst(-.5, .5, noise(120, .8, 15)) + cav * .35, 0, 1)[..., None]; c = c * (1 - moss * .8) + np.array([.10, .125, .05]) * moss * .8; c = c * (1 - lich[..., None] * .55) + np.array([.66, .66, .52]) * lich[..., None] * .55 * (1 - moss)
    srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055); print('MEAN', c.reshape(-1, 3).mean(0))
    for a, name, ql in ((srgb(np.clip(c, 0, 1)), 'ashlar_c', 84), (np.dstack([-gx * q * .5 + .5, gy * q * .5 + .5, np.clip(.5 + hg * 8, 0, 1)]), 'ashlar_n', 86)):
        im = bpy.data.images.new('o', S, S); px = np.ones((S, S, 4), np.float32); px[..., :3] = np.clip(a, 0, 1)[::-1]; im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(px.ravel()); t = os.path.join(tempfile.gettempdir(), 'tm_' + name + '.png'); im.filepath_raw = t; im.file_format = 'PNG'; im.save(); subprocess.run(['cwebp', '-quiet', '-m', '6', '-q', str(ql), '-sharp_yuv', t, '-o', os.path.join(OUT, name + '.webp')], check=True)
if __name__ == '__main__': paint()
