# Surfaces for the scenery kit (src/render/kitSurface.ts): one strip of square layers per map.
#   kit_c.webp  colour divided by its mean and halved, so the paint of a piece sets the hue; alpha = height
#   kit_n.webp  normal x, normal y, roughness
# U runs along the grain (boards, straw, ribs, down a roof), V across it. On walls U is level and V is up.
# blender --background --factory-startup --python tools/land/kit-textures.py -- <folder with <asset>_diff/_nor/_arm.jpg>
import bpy, numpy as np, sys, os, subprocess, tempfile
SRC = sys.argv[sys.argv.index('--') + 1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../public/textures/land'); S = 512
rng = np.random.default_rng(7)
def load(p):
    im = bpy.data.images.load(p); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    a = a.reshape(h, w, 4)[..., :3]; f = w // S; return a.reshape(S, f, S, f, 3).mean((1, 3))
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
yy, xx = np.mgrid[0:S, 0:S] / S   # xx = U, yy = V
def noise(fu, fv, p=1.0, seed=0):
    """Tiling noise with about fu waves along U and fv along V; mean 0, about -1..1."""
    r = np.random.default_rng(seed).standard_normal((S, S)); k = np.fft.fft2(r); a = np.fft.fftfreq(S) * S
    q = np.sqrt((a[None, :] / fu) ** 2 + (a[:, None] / fv) ** 2); k *= np.where(q > 0, 1 / (1 + q ** (2 + p)), 0) * (q > .25)
    n = np.fft.ifft2(k).real; return n / (np.abs(n).max() * .55)
def fbm(fu, fv, seed, o=4): return sum(noise(fu * 2 ** i, fv * 2 ** i, 1, seed + i) * .55 ** i for i in range(o)) / 1.7
def nrm(h, k):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(gx ** 2 + gy ** 2 + 1); return -gx / l, -gy / l
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
C, N = [], []
def out(name, col, h, nx, ny, r):
    """col: linear, any scale. h 0..1."""
    if col.ndim == 2: col = np.repeat(col[..., None], 3, 2)
    col = col / col.mean((0, 1)); h = h - np.percentile(h, 1); h = np.clip(h / max(1e-6, np.percentile(h, 99)), 0, 1); a = np.ones((S, S, 4), np.float32); a[..., :3] = srgb(np.clip(col * .5, 0, 1)); a[..., 3] = .5 + h * .5
    C.append(a); n = np.ones((S, S, 4), np.float32); n[..., 0] = np.clip(nx, -1, 1) * .5 + .5; n[..., 1] = np.clip(ny, -1, 1) * .5 + .5; n[..., 2] = np.clip(r if np.ndim(r) else np.full((S, S), r), 0, 1); N.append(n); print('LAYER', len(C) - 1, name, 'spread', round(float(col.std()), 2), 'rough', round(float(n[..., 2].mean()), 2))
def scan(name, asset, con=1.0, sat=1.0, ns=1.0, turn=False, rough=None, size=None):
    c = lin(load(f'{SRC}/{asset}_diff.jpg')); c = c / c.mean((0, 1)); n = load(f'{SRC}/{asset}_nor.jpg') * 2 - 1; arm = load(f'{SRC}/{asset}_arm.jpg'); r = arm[..., 1]; ao = arm[..., 0]
    if turn: c = np.rot90(c); r = np.rot90(r); ao = np.rot90(ao); n = np.rot90(n); n = np.dstack([n[..., 1], -n[..., 0], n[..., 2]])
    l = (c @ np.array([.2126, .7152, .0722]))[..., None]; c = np.maximum(1 + (l + (c - l) * sat - 1) * con, .03) * (ao[..., None] * .5 + .5); h = l[..., 0] * .5 + ao * .8
    out(name, c, h, n[..., 0] * ns, n[..., 1] * ns, r if rough is None else np.clip(r - r.mean() + rough, 0, 1)); return c, h, n, r
# 0 paint: brushed on, thin at places, fine cracks and chips (chips are low in height)
b = noise(3, 90, 1, 1) * .5 + noise(6, 200, 1, 2) * .3; p = fbm(4, 4, 3); chip = step(.42, .62, fbm(9, 14, 5)) * step(.0, .5, fbm(3, 3, 6)); crack = step(.06, .0, np.abs(fbm(5, 18, 8))) * .4
h = .7 + b * .05 - chip * .5 - crack * .12; nx, ny = nrm(h, 5); out('paint', 1 + p * .1 + b * .05 - crack * .12 - chip * .1, h, nx, ny, .55 + p * .08 + chip * .3)
# 1 wood: sawn timber
c, hw, nw, rw = scan('wood', 'rough_wood', 1.0, .75, 1.2, turn=True, rough=.82)
# 2 planks: six boards with gaps, butt joints and nails, on the same timber
B = 6; row = np.floor(yy * B).astype(int); f = yy * B - row; off = np.array([.1, .62, .33, .86, .48, .2])[row]; joint = np.abs((xx - off + .5) % 1 - .5); e = np.minimum(f, 1 - f) / B; gap = np.minimum(step(.002, .011, e), step(.0015, .007, joint))
sh = (np.array([.13, .55, .29, .81, .4, .68])[row] * S).astype(int); I, J = np.mgrid[0:S, 0:S]; pick = lambda a: a[(I + sh * 3) % S, (J + sh * 7) % S]; tone = np.array([1.0, .84, 1.12, .93, 1.06, .9])[row]
nail = np.zeros((S, S)); 
for r in range(B):
    for du in (-.02, .02):
        for q in (.25, .75): nail = np.maximum(nail, step(.0055, .003, np.hypot((xx - off[r * S // B + 2, 0] - du + .5) % 1 - .5, yy - (r + q) / B)))
h = pick(hw) * .12 + gap * .8 - nail * .1; nx, ny = nrm(gap * 1.0 - nail * .15 + np.minimum(step(.0, .03, e), 1) * .25, 3.2); nn = pick(nw); col = pick(c) * tone[..., None] * (.18 + .82 * gap)[..., None] * (1 - nail * .75)[..., None]; out('planks', col, h, nx + nn[..., 0] * 1.1, ny + nn[..., 1] * 1.1, .84 - nail * .3)
scan('bark', 'pine_bark', 1.1, .7, 1.3, turn=True)                                                   # 3
scan('rust', 'rust_coarse_01', 1.0, .55, 1.0, rough=.86)                                              # 4
# 5 steel: zinc and rolled steel, long faint scratches, spangles
sp = np.abs(fbm(26, 26, 40, 2)); sc = np.maximum(0, noise(4, 230, 1, 41) - .35) + np.maximum(0, noise(230, 5, 1, 42) - .5); d = fbm(3, 3, 43); h = .5 + sc * -.15 + d * .05; nx, ny = nrm(h, 2.2); out('steel', 1 + d * .12 + sp * .1 + sc * .25, h, nx, ny, .42 + d * .12 - sc * .1)
scan('concrete', 'concrete_wall_008', 1.35, .6, 1.3, rough=.82)                                       # 6
scan('plaster', 'worn_mossy_plasterwall', .95, .45, 1.2, rough=.88)                                   # 7
# 8 stone: laid blocks, five courses, each block its own tone, worn corners, mortar set back
n0 = load(f'{SRC}/rock_boulder_dry_nor.jpg') * 2 - 1; c0 = lin(load(f'{SRC}/rock_boulder_dry_diff.jpg')); c0 = c0 / c0.mean((0, 1)); c0 = c0.mean(2, keepdims=True) * .85 + c0 * .15; R = 5; wob = fbm(5, 5, 50) * .006; Y = (yy + wob) % 1; row = np.floor(Y * R).astype(int); fy = Y * R - row; widths = [np.cumsum([0, .3, .24, .26, .2]), np.cumsum([0, .22, .3, .21, .27]), np.cumsum([0, .27, .2, .31, .22]), np.cumsum([0, .19, .28, .25, .28]), np.cumsum([0, .31, .23, .19, .27])]; shift = [.0, .13, .29, .07, .21]; d = np.zeros((S, S)); idb = np.zeros((S, S), int)
for r in range(R):
    X = (xx + shift[r] + fbm(5, 5, 51) * .006) % 1
    for q in range(4):
        m = (row == r) & (X >= widths[r][q]) & (X < widths[r][q + 1]); d[m] = np.minimum(np.minimum(X - widths[r][q], widths[r][q + 1] - X), np.minimum(fy, 1 - fy) / R)[m]; idb[m] = r * 4 + q
rnd = np.random.default_rng(9).random(64); face = step(.003, .02 , d + fbm(14, 14, 52) * .006); h = face * (.75 + rnd[idb] * .25) + fbm(12, 12, 53) * .1; nx, ny = nrm(h, 4.5); g = c0 @ np.array([.3, .5, .2]); out('stone', (c0 * .5 + g[..., None] * .5) * (.45 + .55 * face)[..., None] * (.78 + rnd[idb] * .44)[..., None], h, nx + n0[..., 0] * .8, ny + n0[..., 1] * .8, .88)
# 9 cloth: plain weave, folds and faded spots
w = 64; a = np.sin(xx * w * 2 * np.pi) * np.where(np.floor(yy * w * 2) % 2 == 0, 1, -1); h = .5 + a * .22 + fbm(5, 5, 60) * .3; nx, ny = nrm(h, 1.6); fold = noise(3, 9, 1, 61); f2 = nrm(fold, 5); out('cloth', 1 + a * .06 + fbm(3, 3, 62) * .14 + fold * .06, h, nx + f2[0] * .35, ny + f2[1] * .35, .9)
# 10 thatch: straw bundles in overlapping layers, straw along U
lay = (xx * 4 + noise(3, 26, 1, 70) * .10) % 1; straw = noise(7, 150, .6, 71) * .7 + noise(14, 256, .6, 72) * .5; h = lay * .55 + straw * .28; nx, ny = nrm(h, 3.2); warm = np.dstack([1 + straw * .42, 1 + straw * .4, 1 + straw * .3]); out('thatch', np.maximum(.08, warm * (.42 + .72 * lay)[..., None]), h, nx, ny, .95)
# 11 rubber: fine grain, scuffs
g1 = noise(110, 110, 1, 80); sc = np.maximum(0, noise(9, 120, 1, 81) - .4); nx, ny = nrm(g1 * .25 - sc * .3, 2.2); out('rubber', 1 + fbm(4, 4, 82) * .18 + sc * .7, .5 + g1 * .2, nx, ny, .8 - sc * .15)
# 12 shingle: split wood shingles, rows step down along U
R = 6; row = np.floor(xx * R).astype(int); fu = xx * R - row; W = 8; vs = (yy * W + np.array([.0, .45, .2, .7, .35, .85])[row]) % W; cid = np.floor(vs).astype(int); fv = vs - cid; rnd = np.random.default_rng(3).random((R, W)); t = rnd[row, cid]; low = fu + (t - .5) * .16; gapv = np.minimum(fv, 1 - fv); edge = step(.015, .05, gapv); drop = step(.0, .10, 1.02 - low); h = (low * .7 + .2) * edge * drop + t * .12 + noise(8, 120, 1, 90) * .05
nx, ny = nrm(h, 4.0); g = noise(5, 130, 1, 91); out('shingle', np.maximum(.08, (1 + g * .22) * (.68 + t * .6) * (.25 + .75 * edge) * (.3 + .7 * drop) * (.75 + .3 * low)), h, nx, ny, .86)
scan('rock', 'rock_boulder_dry', 1.1, .12, 1.4, rough=.9)                                              # 13
# 14 corrugated sheet: eight ribs along U, one lap, rust from the screws
rib = np.cos(yy * 8 * 2 * np.pi); lap = step(.012, .0, np.abs(xx - .5)); scr = np.zeros((S, S))
for q in range(8): scr = np.maximum(scr, step(.008, .004, np.hypot(((xx - .5) + .5) % 1 - .5 + .03, (yy - q / 8 + .5) % 1 - .5)))
run = np.maximum(0, noise(4, 40, 1, 100)) * step(.0, .5, fbm(3, 5, 101)); h = .5 + rib * .5 - lap * .2; nx, ny = nrm(h, 7.5); col = np.dstack([1 + run * .35, 1 - run * .2, 1 - run * .42]) * (.86 + rib * .13 - lap * .35 - scr * .5)[..., None]; out('corrug', col, h, nx, ny, .5 + run * .35)
scan('snow', 'snow_02', .5, 1, 1.0)                                                                  # 15
# 16 ice: bubbles, white cracks, faint layers
ck = step(.035, .0, np.abs(fbm(4, 5, 110))) * .8 + step(.02, .0, np.abs(fbm(8, 9, 113))) * .5; bub = step(.62, .8, noise(60, 60, 1, 111)); lay = noise(1.5, 12, 1, 112); h = .6 - ck * .3 + lay * .1; nx, ny = nrm(h, 3); out('ice', np.dstack([1 + ck * .7 + bub * .4 + lay * .12, 1 + ck * .45 + bub * .3 + lay * .1, 1 + ck * .3 + bub * .2 + lay * .06]), h, nx, ny, .22 + ck * .35)
# 17 smooth: glass, enamel, plastic: dust and finger marks only
d = fbm(4, 4, 120); s2 = np.maximum(0, noise(5, 60, 1, 121) - .3); nx, ny = nrm(d * .1, 1); out('smooth', 1 + d * .07 + s2 * .08, .5 + d * .1, nx, ny, .5 + d * .1 + s2 * .15)
def save(L, name, args):
    a = np.concatenate(L[::-1], 0); h, w, _ = a.shape; im = bpy.data.images.new('o', w, h, alpha=True); im.alpha_mode = 'CHANNEL_PACKED'; im.pixels.foreach_set(a.astype(np.float32).ravel()); t = os.path.join(tempfile.gettempdir(), name + '.png'); im.filepath_raw = t; im.file_format = 'PNG'; im.save(); subprocess.run(['cwebp', '-quiet', '-m', '6', *args, t, '-o', os.path.join(OUT, name + '.webp')], check=True); print(name, os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB')
save(C, 'kit_c', ['-q', '80', '-alpha_q', '70', '-exact']); save(N, 'kit_n', ['-q', '84', '-sharp_yuv'])
