"""(batch 139) story voices: pack story/lines.csv into Runway text-to-speech requests, one character per request.
Lines of one character are joined with ' [pause] ' (the tag is not spoken) up to 950 characters, so a request costs
5 credits per 1,000 characters instead of the 1-credit minimum per line. The player (YOU) is not voiced (subtitles only,
the player character stays anyone), and lines with no words ('...') are skipped. Writes story/vo_batches.json."""
import csv, json, os, re
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
rows = list(csv.DictReader(open(os.path.join(root, 'story', 'lines.csv'))))
SKIP = {'YOU'}; MAX = 950; SEP = ' [pause] '
by = {}; same = {}; first = {}
for r in rows:
    if r['character'] in SKIP or not re.search(r'[A-Za-z0-9]', r['line']): continue
    k = (r['character'], r['line'])
    if k in first: same[r['id']] = first[k]; continue   # the same words by the same voice (the two endings): recorded once, copied
    first[k] = r['id']
    by.setdefault(r['character'], []).append(dict(id=r['id'], text=r['line']))
out = []
for ch, ls in by.items():
    cur = []
    for l in ls:
        if cur and len(SEP.join([x['text'] for x in cur] + [l['text']])) > MAX:
            out.append(dict(character=ch, lines=cur)); cur = []
        cur.append(l)
    if cur: out.append(dict(character=ch, lines=cur))
for i, b in enumerate(out):
    b['id'] = 'B%02d' % (i + 1); b['text'] = SEP.join(x['text'] for x in b['lines']); b['chars'] = len(b['text'])
    b['credits'] = max(1, -(-b['chars'] * 5 // 1000))
json.dump(out, open(os.path.join(root, 'story', 'vo_batches.json'), 'w'), indent=1)
json.dump(same, open(os.path.join(root, 'story', 'vo_same.json'), 'w'), indent=1)
n = sum(len(b['lines']) for b in out)
print(len(out), 'requests,', n, 'lines,', sum(b['chars'] for b in out), 'chars,', sum(b['credits'] for b in out), 'credits batched vs', n, 'or more one line per request')
for b in out: print(b['id'], b['character'], len(b['lines']), b['chars'], b['credits'])
