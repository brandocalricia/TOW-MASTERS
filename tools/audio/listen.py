"""Listens to every sound the game ships with earshot (two audio models that run on this machine; nothing is sent anywhere).
For each file: is it heard as what it should be (match, z >= 2.5 is good), what else it resembles, and does it sound recorded (p_real).
  <earshot venv>/bin/python -I tools/audio/listen.py <table.json> <out.json>
table: [{"name", "file", "want", "alts": [..], "real": true|false}]  real=false: a musical or fantasy sound that may be synthetic."""
import json, sys, time
from earshot import api
tab, out = sys.argv[1], sys.argv[2]
rows = []
for t in json.load(open(tab)):
    try:
        m = api.match(t['file'], t['want'], alts=t.get('alts') or None); r = api.realness(t['file']); d = api.describe(t['file'], top=4)
    except Exception as e:
        rows.append(dict(name=t['name'], error=str(e)[:200])); print(t['name'], 'ERROR', str(e)[:160], flush=True); continue
    rows.append(dict(name=t['name'], want=t['want'], real=t.get('real', True), match=m, realness=r, describe=d))
    json.dump(rows, open(out, 'w'), indent=1, default=str)
    if len(rows) == 1: print(json.dumps(dict(m=m, r=r, d=d), default=str)[:3500], flush=True)
print('done', len(rows))
