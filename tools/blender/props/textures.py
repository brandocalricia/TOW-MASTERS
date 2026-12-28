# Turns CC0 Poly Haven maps into the prop texture set: <layer>_c.webp (albedo divided by its mean, so a vertex tint sets the
# colour) and <layer>_n.webp (normal x, normal y, roughness).
# blender --background --factory-startup --python tools/blender/props/textures.py -- <folder with <asset>_diff/_nor/_arm.jpg>
import bpy, numpy as np, sys, os, subprocess, tempfile
SRC = sys.argv[sys.argv.index('--') + 1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/models/props/tex')
# layer: (asset, contrast, desaturate, normal strength, mode)
L = {
 'plain': ('white_plaster_rough_01', .3, 1, .35, 'mean'), 'wood': ('rough_wood', 1.15, 0, 1.2, 'mean'), 'bark': ('pine_bark', 1.1, .15, 1.2, 'mean'),
 'rock': ('rock_boulder_dry', 1, .2, 1.2, 'mean'), 'lichen': ('mossy_rock', 1, .1, 1.1, 'lum'), 'paintrust': ('rusty_metal_02', 1, 0, 1, 'paint'),
 'rust': ('rust_coarse_01', 1.0, .55, 1, 'lum'), 'steel': ('blue_metal_plate', .7, 1, .8, 'mean'), 'stone': ('worn_mossy_plasterwall', .9, .2, 1.3, 'mean'),
 'snow': ('snow_02', .6, 1, 1, 'mean'), 'sand': ('coast_sand_01', 1, .2, 1, 'mean'), 'redrock': ('sandstone_cracks', 1.3, 0, 1.3, 'mean'),
 'barnacle': ('coral_gravel', 1.2, .3, 1.5, 'mean'), 'tread': ('metal_plate', 1, .6, 1.4, 'mean'), 'wreck': ('rusty_metal_04', 1, 0, 1.2, 'lum'),
}
def load(p):
    im = bpy.data.images.load(p); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[..., :3]  # raw file values, bottom row first
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
def save(a, name, size, q):
    h, w, _ = a.shape; f = w // size
    if f > 1: a = a.reshape(size, f, size, f, 3).mean((1, 3))
    im = bpy.data.images.new('o', size, size); px = np.ones((size, size, 4), np.float32); px[..., :3] = np.clip(a, 0, 1); im.pixels.foreach_set(px.ravel())
    t = os.path.join(tempfile.gettempdir(), 'tm_' + name + '.png'); im.filepath_raw = t; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
    subprocess.run(['cwebp', '-quiet', '-m', '6', '-q', str(q), '-sharp_yuv', t, '-o', os.path.join(OUT, name + '.webp')], check=True)
os.makedirs(OUT, exist_ok=True)
for name, (asset, con, desat, ns, mode) in L.items():
    c = lin(load(f'{SRC}/{asset}_diff.jpg')); lum = c @ np.array([.2126, .7152, .0722])
    if mode == 'mean': c = c / c.mean((0, 1))
    elif mode == 'lum': c = c / lum.mean()
    else: c = c / np.array([np.percentile(c[..., i], 82) for i in range(3)])
    l = (c @ np.array([.2126, .7152, .0722]))[..., None]; c = l + (c - l) * (1 - desat); c = np.maximum(1 + (c - 1) * con, .02)
    save(srgb(np.clip(c * .5, 0, 1)), name + '_c', 1024, 78)
    n = load(f'{SRC}/{asset}_nor.jpg') * 2 - 1; r = load(f'{SRC}/{asset}_arm.jpg')[..., 1] ** (.42 if name == 'wood' else 1)  # weathered timber is matt
    n = np.dstack([np.clip(n[..., 0] * ns, -1, 1) * .5 + .5, np.clip(n[..., 1] * ns, -1, 1) * .5 + .5, r])
    save(n, name + '_n', 512, 86)
    print('LAYER', name, 'rough', round(float(r.mean()), 2))
