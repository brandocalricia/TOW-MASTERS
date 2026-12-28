"""Packs Poly Haven maps into two small files per material.
   <id>_c.webp = colour with baked cavity, alpha = 128 + height/2     <id>_n.webp = normal.x, normal.y, roughness
   python3 -I tools/land/pack-textures.py <folder with <id>_d/_n/_r/_h/_a.jpg> <repo root>"""
import sys, json, os
from PIL import Image, ImageChops, ImageStat
src, root = sys.argv[1], sys.argv[2]
out = os.path.join(root, 'public/textures/land'); os.makedirs(out, exist_ok=True)
ids = sorted({f.rsplit('_', 1)[0] for f in os.listdir(src) if f.endswith('_d.jpg')})
size = {'pine_bark': 512, 'palm_tree_bark': 512, 'bark_willow': 512}
means = {}
for i in ids:
    p = lambda k: os.path.join(src, f'{i}_{k}.jpg')
    s = size.get(i, 1024)
    d = Image.open(p('d')).convert('RGB').resize((s, s), Image.LANCZOS)
    h = Image.open(p('h')).convert('L').resize((s, s), Image.LANCZOS)
    lo, hi = h.getextrema(); h = h.point(lambda v: int((v - lo) * 255 / max(1, hi - lo)))
    if os.path.exists(p('a')):
        a = Image.open(p('a')).convert('L').resize((s, s), Image.LANCZOS).point(lambda v: int(255 * (0.35 + 0.65 * v / 255)))
        d = ImageChops.multiply(d, Image.merge('RGB', (a, a, a)))
    m = [v / 255 for v in ImageStat.Stat(d).mean]
    means[i] = [round(v ** 2.2, 4) for v in m]
    d.putalpha(h.point(lambda v: 128 + v // 2)); d.save(os.path.join(out, f'{i}_c.webp'), quality=80, alpha_quality=70, method=6, exact=True)
    n = Image.open(p('n')).convert('RGB').resize((s, s), Image.LANCZOS); r = Image.open(p('r')).convert('L').resize((s, s), Image.LANCZOS)
    x, y, _ = n.split(); Image.merge('RGB', (x, y, r)).save(os.path.join(out, f'{i}_n.webp'), quality=84, method=6, use_sharp_yuv=True)
json.dump(means, open(os.path.join(root, 'src/data/land-means.json'), 'w'), indent=0)
