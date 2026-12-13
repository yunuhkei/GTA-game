"""(Copied from the owner's frosty-yt-studio repo, episodes/shared/split_take.py; batch 139: condition_on_previous_text=False, which keeps word times right on long multi-line takes.)
Split one multi-line Noah take (several script lines voiced in a single Runway request) into per-line clips + word timing.
Free and local (runs on the GitHub runner): faster-whisper base.en (MIT) transcribes with word timestamps, the script text is
aligned to the transcript, and each cut is snapped to the quietest 10 ms point between the two lines' words.
Tested Nov 29 on 7 approved Ep01 takes joined back to back (worst case, ~0.2 s gaps): 99.4% of words matched, every cut within
0.18 s of the true join and 64-71 dB below speech (no clipped words). A take requested with [pause] tags between lines is easier.
Usage: python3 split_take.py take.mp3 lines.json out_dir     (lines.json = [{"id": "D01", "text": "..."}, ...])
Writes out_dir/<id>.mp3, out_dir/<id>.words.json ({duration, words:[{word,start,end}]}) and out_dir/split_report.json."""
import json, os, re, subprocess, sys, difflib
import numpy as np
SR = 16000
def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768
norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
ALIAS = {'margot': 'margo', 'jewels': 'jules', 'cruise': 'crews', 'cruz': 'crews', 'st': 'saint'}   # (Racer) names the transcriber spells its own way
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()
def _say(n):
    if n < 20: return [ONES[n]]
    if n < 100: return [TENS[n // 10] + ('-' + ONES[n % 10] if n % 10 else '')]   # scripts write 'forty-six' as one word
    if n < 1000: return [ONES[n // 100], 'hundred'] + (['and'] + _say(n % 100) if n % 100 else [])
    for big, name in ((10 ** 9, 'billion'), (10 ** 6, 'million'), (1000, 'thousand')):
        if n >= big: return _say(n // big) + [name] + (_say(n % big) if n % big else [])
def spoken(tok):
    """ASR writes '1,746' / '50%' / '2.2' where the script spells the words out: expand to the spoken words."""
    t = tok.strip(".,!?;:'\"").replace(',', '')
    mm = re.fullmatch(r'\$(\d+)(?:\.(\d\d))?', t)            # "$12.50" -> twelve dollars and fifty cents
    if mm:
        w = _say(int(mm.group(1))) + ['dollars']
        if mm.group(2) and int(mm.group(2)): w += ['and'] + _say(int(mm.group(2))) + ['cents']
        return w
    mo = re.fullmatch(r'(\d+)(st|nd|rd|th)', t)              # "117th" -> one hundred seventeenth
    if mo:
        w = _say(int(mo.group(1))); head, _, last = w[-1].rpartition('-')
        w[-1] = (head + '-' if head else '') + {'one': 'first', 'two': 'second', 'three': 'third', 'five': 'fifth', 'eight': 'eighth', 'nine': 'ninth', 'twelve': 'twelfth'}.get(last, (last[:-1] + 'ieth') if last.endswith('y') else last + 'th')
        return w
    pct = t.endswith('%'); t = t.rstrip('%')
    m = re.fullmatch(r'(\d+)(?:\.(\d+))?', t)
    if not m: return [tok]
    w = _say(int(m.group(1)))
    if m.group(2): w += ['point'] + [ONES[int(d)] for d in m.group(2)]
    return w + (['percent'] if pct else [])
def split(path, lines, out, force=None):
    """force = {line_id: (a, b)}: place that line's START cut at the quietest point between a and b seconds of the take (fixes repeated-word joins,
    e.g. '...to Sachsenhausen.' [pause] 'Sachsenhausen was...')."""
    from faster_whisper import WhisperModel
    x = load(path); dur = len(x) / SR
    segs, _ = WhisperModel('base.en', device='cpu', compute_type='int8').transcribe(x, word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    W0 = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]
    have = {norm(w) for l in lines for w in l['text'].split()}
    W = []
    for word, a0, a1 in W0:                       # spell out numbers the script spells out (keep digit tokens the script uses, e.g. years)
        ws = [word] if (norm(word) in have or not re.search(r'\d', word)) else spoken(word)
        for i, tok in enumerate(ws): W.append((tok, a0 + (a1 - a0) * i / len(ws), a0 + (a1 - a0) * (i + 1) / len(ws)))
    raw = [(i, w) for i, l in enumerate(lines) for w in re.sub(r'\[[^\]]*\]', ' ', l['text']).split() if norm(w)]
    script = [(i, norm(w)) for i, w in raw]
    sm = difflib.SequenceMatcher(None, [s for _, s in script], [ALIAS.get(norm(w[0]), norm(w[0])) for w in W], autojunk=False)
    first, last, words, firstidx = {}, {}, {i: [] for i in range(len(lines))}, {}
    for a, b, n in sm.get_matching_blocks():
        for k in range(n):
            li = script[a + k][0]; w = W[b + k]; first.setdefault(li, w[1]); firstidx.setdefault(li, b + k); last[li] = w[2]; words[li].append(w)
    stime = [None] * len(script)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal':
            for k in range(i2 - i1): stime[i1 + k] = (W[j1 + k][1], W[j1 + k][2])
        elif tag in ('replace', 'delete') and i2 > i1:
            t0 = W[j1][1] if tag == 'replace' else (W[j1 - 1][2] if j1 > 0 else 0.0)
            t1 = W[j2 - 1][2] if tag == 'replace' else (W[j1][1] if j1 < len(W) else t0)
            ln = [len(script[k][1]) + 1 for k in range(i1, i2)]; tot = sum(ln); acc = 0
            for k, n in zip(range(i1, i2), ln):
                a = t0 + (t1 - t0) * acc / tot; acc += n; stime[k] = (a, t0 + (t1 - t0) * acc / tot)
    swords = {i: [] for i in range(len(lines))}
    for (li, w), tt in zip(raw, stime):
        if tt: swords[li].append((w, tt[0], tt[1]))
    missing = [lines[i]['id'] for i in range(len(lines)) if i not in first]
    if missing: raise SystemExit(f'split_take: no words found for {missing}; do not use this take')
    hop = SR // 100; fr = len(x) // hop
    env = np.convolve(np.sqrt((x[:fr * hop].reshape(fr, hop) ** 2).mean(1)), np.ones(6) / 6, 'same')
    ref = np.percentile(env, 90) + 1e-9
    cuts = [0.0]
    for i in range(len(lines) - 1):
        j = firstidx[i + 1]                                   # first transcript word of the next line
        prev_end = W[j - 1][2] if j > 0 else last[i]          # end of the last spoken word before it (matched or not)
        a = max(int(prev_end * 100), int(cuts[-1] * 100) + 1); b = max(a + 2, int(first[i + 1] * 100))
        seg = env[a:b]; quiet = seg <= seg.min() * 1.5 + 1e-6 * ref  # all near-silent frames; take the middle of the quietest run
        idx = np.flatnonzero(quiet); mid = idx[np.argmin(np.abs(idx - (len(seg) - 1) / 2))]
        cuts.append((a + int(mid)) / 100)
    for i in range(1, len(cuts)):             # auto-repair (Nov 30): a cut that lands on speech moves to the quietest point within +-0.9 s
        c = int(cuts[i] * 100)
        if env[min(fr - 1, c)] > 0.08 * ref:
            a = max(int(cuts[i - 1] * 100) + 20, c - 90); b = min(fr - 1, c + 90)
            if b > a: cuts[i] = (a + int(np.argmin(env[a:b]))) / 100
    for i, l in enumerate(lines[1:], 1):
        if force and l['id'] in force:
            a, b = int(force[l['id']][0] * 100), int(force[l['id']][1] * 100); seg = env[a:b]; cuts[i] = (a + int(np.argmin(seg))) / 100
    cuts.append(dur)
    os.makedirs(out, exist_ok=True); rep = []
    for i, l in enumerate(lines):
        s, e = cuts[i], cuts[i + 1]
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{s:.3f}', '-to', f'{e:.3f}', '-i', path, '-af', 'afade=t=in:d=0.01,areverse,afade=t=in:d=0.02,areverse',
                        '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-q:a', '0', os.path.join(out, f"{l['id']}.mp3")], check=True)
        ww = [dict(word=w, start=round(max(0, a0 - s), 3), end=round(min(e, a1) - s, 3)) for w, a0, a1 in swords[i]]
        json.dump(dict(duration=round(e - s, 3), align='whisper-base.en', words=ww), open(os.path.join(out, f"{l['id']}.words.json"), 'w'))
        n_script = sum(1 for li, _ in script if li == i)
        rep.append(dict(id=l['id'], start=round(s, 3), end=round(e, 3), cut_db=round(float(20 * np.log10(env[min(fr - 1, int(e * 100))] / ref)), 1) if i < len(lines) - 1 else None,
                        word_coverage=round(len(words[i]) / max(1, n_script), 3)))
    json.dump(dict(take=os.path.basename(path), duration=round(dur, 3), match=round(sm.ratio(), 3), lines=rep), open(os.path.join(out, 'split_report.json'), 'w'), indent=1)
    return rep
if __name__ == '__main__':
    for r in split(sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]): print(r)
