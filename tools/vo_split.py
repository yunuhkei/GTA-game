"""(batch 139) story voices, step 2: cut each recorded request (one character, several lines joined by [pause]) into one clip per line.
Usage: python3 tools/vo_split.py <dir with B01.mp3 ...>      (needs faster-whisper; tools/split_take.py does the cutting)
For every clip: silence trimmed at both ends (50 ms kept), loudness levelled to -18 LUFS, mono 64 kbit/s mp3 in assets/vox/<line id>.mp3,
then the clip is transcribed again on its own and compared with its subtitle (story/lines.csv). A clip below 0.85 is reported, not used.
Writes assets/vox/durations.json (line id: seconds; build.py puts it in the page as VOXD) and story/vo_qc.json."""
import difflib, json, os, re, subprocess, sys, tempfile
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
sys.path.insert(0, here)
from split_take import split, load, norm, SR, spoken
from faster_whisper import WhisperModel
src = sys.argv[1]
B = json.load(open(os.path.join(root, 'story', 'vo_batches.json')))
vd = os.path.join(root, 'assets', 'vox'); os.makedirs(vd, exist_ok=True)
dp = os.path.join(vd, 'durations.json'); qp = os.path.join(root, 'story', 'vo_qc.json')
dur = json.load(open(dp)) if os.path.isfile(dp) else {}
qc = json.load(open(qp)) if os.path.isfile(qp) else {}
M = WhisperModel('base.en', device='cpu', compute_type='int8')
SUB = {'margot': 'margo', 'jewels': 'jules', 'cruise': 'crews', 'cruz': 'crews', 'gonna': 'goingto', 'wanna': 'wantto', 'em': 'them', 'st': 'saint', 'ok': 'okay', 'goood': 'good', 'gooood': 'good'}
def letters(t):   # compared letter by letter, so 'one-on-one' = 'one on one', 'gonna' = 'going to', '109' = 'one hundred nine'
    ws = []
    for w in re.sub(r'\[[^\]]*\]', ' ', t).replace('-', ' ').split():
        ws += spoken(w) if re.fullmatch(r'\d+[.,!?]?', w) else [w]
    return ''.join(SUB.get(norm(w), norm(w)) for w in ws if norm(w) != 'and')
def islands(path):
    """speech runs in a clip: [(start, end)] in seconds, split by silences of 0.2 s or more"""
    import numpy as np
    x = load(path); hop = SR // 100; fr = len(x) // hop
    env = np.sqrt((x[:fr * hop].reshape(fr, hop) ** 2).mean(1)); loud = env > max(1e-4, np.percentile(env, 95) * 0.05)
    out = []; i = 0
    while i < fr:
        if loud[i]:
            j = i
            while j < fr and (loud[j] or (j + 20 < fr and loud[j:j + 20].any())): j += 1
            out.append((i / 100, j / 100)); i = j
        else: i += 1
    return out, len(x) / SR
def cut(src_, dst, a, b):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src_, '-ss', '%.3f' % a, '-to', '%.3f' % b, '-c:a', 'libmp3lame', '-q:a', '0', dst], check=True)
def lift(tmp, lines, k):
    """line k was not heard by the transcriber (a lone 'Go!'): its sound is the short last run of the clip before it or the
    short first run of the clip after it. Move it into its own clip."""
    for nb, tail in ((k - 1, True), (k + 1, False)):
        if not 0 <= nb < len(lines): continue
        p = os.path.join(tmp, lines[nb]['id'] + '.mp3'); isl, d = islands(p)
        if len(isl) < 2: continue
        r = isl[-1] if tail else isl[0]
        if r[1] - r[0] > 1.2: continue
        own = os.path.join(tmp, lines[k]['id'] + '.mp3'); keep = p + '.k.mp3'
        if tail: cut(p, own, max(0, r[0] - 0.08), d); cut(p, keep, 0, (isl[-2][1] + r[0]) / 2)
        else: cut(p, own, 0, min(d, r[1] + 0.08)); cut(p, keep, (r[1] + isl[1][0]) / 2, d)
        os.replace(keep, p); return True
    return False
for b in B:
    take = os.path.join(src, b['id'] + '.mp3')
    if not os.path.isfile(take): continue
    tmp = tempfile.mkdtemp()
    try:
        if len(b['lines']) > 1: split(take, b['lines'], tmp)
        else: subprocess.run(['cp', take, os.path.join(tmp, b['lines'][0]['id'] + '.mp3')], check=True)
    except SystemExit as e:
        miss = re.findall(r"'([^']+)'", str(e)); print(b['id'], 'not heard:', miss)
        keep_ = [l for l in b['lines'] if l['id'] not in miss]; split(take, keep_, tmp)
        for mid in miss:
            k = [l['id'] for l in b['lines']].index(mid)
            if not lift(tmp, b['lines'], k): print('  no sound found for', mid, '(subtitle only)')
    for l in b['lines']:
        raw = os.path.join(tmp, l['id'] + '.mp3'); out = os.path.join(vd, l['id'] + '.mp3')
        af = ('silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,'
              'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,loudnorm=I=-18:TP=-2:LRA=11')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', af, '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', out], check=True)
        x = load(out); d = len(x) / SR
        segs, _ = M.transcribe(x, beam_size=5)
        heard = ' '.join(s.text.strip() for s in segs)
        r = difflib.SequenceMatcher(None, letters(l['text']), letters(heard), autojunk=False).ratio()
        qc[l['id']] = dict(batch=b['id'], character=b['character'], seconds=round(d, 2), match=round(r, 2), text=l['text'], heard=heard)
        if r < 0.85 or d < 0.3:
            print('CHECK', l['id'], round(r, 2), '|', l['text'], '|', heard); os.remove(out); dur.pop(l['id'], None)
        else: dur[l['id']] = round(d, 2)
    print(b['id'], b['character'], 'done')
sp = os.path.join(root, 'story', 'vo_same.json')
for k, v in (json.load(open(sp)).items() if os.path.isfile(sp) else []):   # the same words recorded once, used for both lines
    if v in dur: subprocess.run(['cp', os.path.join(vd, v + '.mp3'), os.path.join(vd, k + '.mp3')], check=True); dur[k] = dur[v]
json.dump(dur, open(dp, 'w'), indent=0, sort_keys=True)
json.dump(qc, open(qp, 'w'), indent=1, sort_keys=True)
ok = [k for k, v in qc.items() if 'match' in v and v['match'] >= 0.85]
print(len(dur), 'clips in assets/vox,', len(ok), 'checked ok,', len([1 for v in qc.values() if v.get('match', 1) < 0.85]), 'to look at')
