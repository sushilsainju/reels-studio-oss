"""Nepali voice check. asr_check.py compares non-CJK text by ASCII words, which strips Devanagari, so every Nepali line would pass.
This reads its transcripts (asr.log) and scores each line by character similarity against the spoken text ("say", else "text")."""
import difflib, json, re, sys

THRESH = 0.80   # shortcut: rough bar for Whisper-small Nepali; mismatches are warnings, a human listens to what fails

def norm(s: str) -> str:
    return re.sub(r'[\s\.,।?!"\'’“”\-:;]', '', s)

def score(want: str, got: str) -> float:
    return difflib.SequenceMatcher(None, norm(want), norm(got)).ratio()

assert score('क ख।', 'कख') == 1.0 and score('कख', 'गघ') == 0.0

lines = {L['id']: L.get('say', L['text']) for L in json.load(open(sys.argv[1], encoding='utf-8'))}
bad = []
for row in open(sys.argv[2], encoding='utf-8'):
    m = re.match(r'(OK  |DIFF) (\S+) \| .*? → (.*)$', row.rstrip('\n'))
    if not m or m[2] not in lines: continue
    r = score(lines[m[2]], m[3].split('   (')[0])
    print(f"{'OK  ' if r >= THRESH else 'WARN'} {m[2]} {r:.2f}  {m[3]}")
    if r < THRESH: bad.append(m[2])
print('below', THRESH, ':', ' '.join(bad) or 'none')
sys.exit(1 if bad else 0)
