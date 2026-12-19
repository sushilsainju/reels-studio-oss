"""Narration starts + one-line Nepali subtitle cues → timeline.json (read by index page, mix.py, srt export).
Each line is split at phrase breaks ("|" below); a cue's share of the line is proportional to the spoken characters (TTS speaks evenly)."""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
END = 57.0
MIN_CUE = 1.8
# id: (narration start in s, subtitle phrases, spoken phrases for timing, None = same as subtitle)
LINES = {
    'l1': (0.8, 'हरेक भान्सामा सुनिने त्यो आवाज,|प्रेसर कुकरको सिट्ठी। तर यो सिट्ठी बज्छ किन?', None),
    'l2': (7.6, 'कुकरको ढक्कनमा रबरको घेरा हुन्छ,|जसले भाँडोलाई पूरै बन्द गर्छ।', None),
    'l3': (12.7, 'पानी तात्दै जाँदा बाफ बाहिर निस्कन पाउँदैन,|र भित्रको चाप बढ्दै जान्छ।', None),
    'l4': (18.4, 'चाप बढेपछि पानी १००°C मा होइन,|करिब १२०°C मा मात्र उम्लन्छ।|त्यही बढी तापले दाल र मासु छिटो पाक्छ।',
           'चाप बढेपछि पानी सय डिग्रीमा होइन,|करिब एक सय बीस डिग्रीमा मात्र उम्लन्छ।|त्यही बढी तापले दाल र मासु छिटो पाक्छ।'),
    'l5': (27.8, 'ढक्कनको बीचमा एउटा सानो पाइप छ,|जसको टुप्पोमा गह्रौं सिट्ठी बसेको हुन्छ।', None),
    'l6': (33.8, 'भित्रको चापले सिट्ठीलाई उचाल्ने बित्तिकै|बाफ फुत्त बाहिर निस्कन्छ।|त्यही हो सिट्ठीको आवाज।', None),
    'l7': (41.1, 'बाफ निस्केपछि चाप घट्छ, सिट्ठी फेरि बस्छ, र चक्र दोहोरिन्छ।', None),
    'l8': (46.0, 'पाइप थुनियो भने ढक्कनको सेफ्टी भल्भले बाफ निकालिदिन्छ।', None),
    'l9': (50.4, 'त्यसैले, भित्र चाप छँदै ढक्कन कहिल्यै जबरजस्ती नखोल्नुहोस्।', None),
}


def cues_for(start: float, dur: float, subs: list[str], said: list[str], hold_to: float) -> list[dict]:
    w = [len(s.replace(' ', '')) for s in said]
    cuts = [start + dur * sum(w[:i]) / sum(w) for i in range(len(w) + 1)]
    out = [{'t0': round(cuts[i], 3), 't1': round(cuts[i + 1], 3), 'text': s} for i, s in enumerate(subs)]
    out[-1]['t1'] = round(hold_to, 3)
    for c in out:
        assert c['t1'] - c['t0'] >= MIN_CUE, f"cue too short: {c}"
    return out


def build() -> dict:
    dur = json.load(open(os.path.join(HERE, 'voice', 'dur.json')))
    ids = list(LINES)
    lines, cues = [], []
    for k, i in enumerate(ids):
        t, sub, say = LINES[i]
        nxt = LINES[ids[k + 1]][0] if k + 1 < len(ids) else END
        end = t + dur[i]
        assert end + 0.6 <= nxt + 1e-6 or k + 1 == len(ids), f'{i} overlaps the next line ({end:.2f} vs {nxt})'
        subs = sub.split('|'); said = (say or sub).split('|')
        cues += cues_for(t, dur[i], subs, said, min(end + 0.5, nxt - 0.05))
        lines.append({'id': i, 'vo': t, 'end': round(end, 3)})
    return {'end': END, 'lines': lines, 'cues': cues}


if __name__ == '__main__':
    tl = build()
    json.dump(tl, open(os.path.join(HERE, 'timeline.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(tl['cues'], open(os.path.join(HERE, 'cues.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    for c in tl['cues']: print(f"{c['t0']:6.2f} {c['t1']:6.2f} {c['t1']-c['t0']:4.2f}  {c['text']}")
