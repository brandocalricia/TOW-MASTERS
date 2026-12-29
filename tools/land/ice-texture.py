# Face of old glacier ice for the walls of Glacier: shell-shaped breaks at three sizes, fine cracks, bubbles. 1024 x 1024 = 11 m, tiles.
# glacier_ice_c.webp colour with creases, alpha = 128 + height / 2; glacier_ice_n.webp normal x, normal y, roughness; its mean goes into src/data/land-means.json.
# blender --background --factory-startup --python tools/land/ice-texture.py
import bpy, numpy as np, os, subprocess, tempfile, json
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../public/textures/land'); S = 1024
yy, xx = np.mgrid[0:S, 0:S] / S
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def noise(fu, fv, p=1.0, seed=0):
    r = np.random.default_rng(seed).standard_normal((S, S)); k = np.fft.fft2(r); a = np.fft.fftfreq(S) * S
    q = np.sqrt((a[None, :] / fu) ** 2 + (a[:, None] / fv) ** 2); k *= np.where(q > 0, 1 / (1 + q ** (2 + p)), 0) * (q > .25); n = np.fft.ifft2(k).real; return n / (np.abs(n).max() * .55)
def shells(nu, nv, seed, var=.5, tilt=.9, warp=.0):
    """0 on the ridges between breaks, 1 deep in their hollows; second value: a shade per break."""
    r = np.random.default_rng(seed); ju, jv, hv, tu, tv, sh = (r.random((nv, nu)) for _ in range(6)); u = xx * nu + warp * noise(3, 3, 1, seed + 50); v = yy * nv + warp * noise(3, 3, 1, seed + 51); iu, iv = np.floor(u).astype(int), np.floor(v).astype(int); best = np.full((S, S), 9.); shade = np.zeros((S, S))
    for i in range(-2, 3):
        for j in range(-2, 3):
            a, b = (iu + i) % nu, (iv + j) % nv; du, dv = u - iu - i - ju[b, a], v - iv - j - jv[b, a]; d = du * du + dv * dv + var * hv[b, a] + tilt * (du * (tu[b, a] - .5) + dv * (tv[b, a] - .5)); m = d < best; best = np.where(m, d, best); shade = np.where(m, sh[b, a], shade)
    return 1 - best, shade
a, sa = shells(4, 5, 1, warp=.25); b, sb = shells(9, 12, 2, warp=.2); c, sc = shells(24, 31, 3, .4, 1.1, .15); fine = noise(90, 120, 1, 9)
ck = step(.022, .0, np.abs(noise(3, 5, 1, 21))) * step(.0, .5, noise(4, 4, 1, 22)) + .7 * step(.03, .0, np.abs(noise(9, 7, 1, 23))) * step(.1, .6, noise(5, 5, 1, 24))
h = -(a * 1.0 + b * .42 + c * .15) + fine * .012 - ck * .12; g = lambda ax: (np.roll(h, -1, ax) - np.roll(h, 1, ax)) * 34; gx, gy = g(1), g(0); l = np.sqrt(gx ** 2 + gy ** 2 + 1); nx, ny = -gx / l, -gy / l
H = np.clip((h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1)), 0, 1); ridge = step(.62, 1, H); soft = lambda q: sum(np.roll(np.roll(q, i, 0), j, 1) for i in (-14, 0, 14) for j in (-14, 0, 14)) / 9; edge = np.clip((H - soft(H)) * 5, -1, 1)
lum = .62 + .1 * (sa - .5) + .16 * (sb - .5) + .1 * (sc - .5) + .22 * edge + .1 * ridge + .1 * ck + .03 * fine; col = np.clip(np.dstack([lum * (.9 + .1 * H), lum * (.96 + .04 * H), lum]), .02, 1); rough = np.clip(.46 + .22 * edge + .12 * (sb - .5) + ck * .1, .15, .95)
def save(rgb, al, name, args):
    p = np.ones((S, S, 4), np.float32); p[..., :3] = rgb; p[..., 3] = al; im = bpy.data.images.new('o', S, S, alpha=True); im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(p.ravel()); t = os.path.join(tempfile.gettempdir(), name + '.png'); im.filepath_raw = t; im.file_format = 'PNG'; im.save(); f = os.path.join(OUT, name + '.webp'); subprocess.run(['cwebp', '-quiet', '-m', '6', *args, t, '-o', f], check=True); print(name, os.path.getsize(f) // 1024, 'KB')
save(col, .5 + H * .5, 'glacier_ice_c', ['-q', '80', '-alpha_q', '70', '-exact']); save(np.dstack([nx * .5 + .5, ny * .5 + .5, rough]), 1, 'glacier_ice_n', ['-q', '84', '-sharp_yuv'])
f = os.path.join(HERE, '../../src/data/land-means.json'); d = json.load(open(f)); d['glacier_ice'] = [round(float(v) ** 2.2, 4) for v in col.mean((0, 1))]; json.dump(d, open(f, 'w'), indent=0)
