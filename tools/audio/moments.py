"""Cuts every event out of a recorded mix and asks the listening tool what it hears there.
  <earshot venv>/bin/python -I tools/audio/moments.py <mix.wav> <mix.webm.log>"""
import json, subprocess, sys, os, tempfile
from earshot import api
WANT = dict(pop='a board slapping off water with a splash', land='something landing on water with a splash', fall='a big water splash', coin='a coin pickup', surface='a small water splash', railon='a hit on a wooden or metal rail', near='a fast whoosh passing by', item='a spray can', secret='a harp', power='a magical power up', shield='a bubble bursting', smash='a wooden crate breaking', respawn='a splash of water', monster='a monster roar', show='a deep nature sound')
wav, log = sys.argv[1:3]; d = tempfile.mkdtemp(); got = {}
rows = [l.split() for l in open(log) if l.strip()]
for r in rows:
    t, k = float(r[0]), r[1].split(':')[0]
    if k not in WANT or len(got.get(k, [])) >= 6: continue
    late = 0.7 if k == 'fall' else 0.0; f = os.path.join(d, 'x%s.wav' % r[0]); subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-ss', str(max(0, t - 0.03 + late)), '-t', '1.8' if k == 'fall' else '1.1', '-i', wav, f])
    try: m = api.match(f, WANT[k])
    except Exception as e: print(k, t, str(e)[:80]); continue
    got.setdefault(k, []).append(m['z']); print(f"{t:7.2f} {k:8} z {m['z']:4.1f} {m['verdict']:10} | {', '.join(c['term'] for c in m['closest_vocab'][:3])}", flush=True)
print(json.dumps({k: round(sum(v) / len(v), 2) for k, v in got.items()}))
