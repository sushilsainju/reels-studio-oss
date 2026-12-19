# Brief: first test reel (Phase 0)

This brief answers Lemo-Opuscar's one round of questions (AGENTS.md, Workflow, step 1), so the film can start straight away. Fill anything it doesn't cover with a sensible default and note it in the delivery.

The point of this reel is a test: does the look work vertically, and is the Nepali voice good enough to post?

| Question | Answer |
| --- | --- |
| Style | Line-Art Cutaway (`hardcore-info`) |
| Topic | Why a pressure cooker whistles |
| Project folder | `films/pressure-cooker/` |
| Language | Nepali (Devanagari) for narration, subtitles and on-screen labels. Numbers in subtitles and labels as Devanagari digits (१२०°C) |
| Format | 1080x1920 vertical, 24 fps, 40 to 50 seconds. `--size 1080x1920` on every render tool |
| Composition | The cooker in the upper two-thirds; the subtitle plate above the bottom 400 px; nothing important in the right 140 px |
| Subtitles | One Nepali line per cue (not bilingual), burned in on the style's paper plate; also export `.srt` |
| Fonts | Noto Sans Devanagari (OFL) for Nepali; IBM Plex Sans and IBM Plex Mono for Latin text and units. Self-host them in the project's `fonts/` |
| Voice | If `phase0/inputs/voice.wav` exists, use it as the narration (one take of the whole script: split it at the pauses and align it to the lines). Otherwise voice each line with `core/tts/tts_zh.py`, `"voice": "ne-NP-SagarNeural"`, rate `-5%` |
| Voice samples | Also voice lines 1 and 6 with `ne-NP-HemkalaNeural` into `films/pressure-cooker/voice-samples/`, so I can compare the two voices |
| Voice check | `asr_check.py --lang ne --model small`; mismatches are warnings, at most two retries per line, list the lines that still fail |
| Music and sound | As STYLE.md §7: sampled mallets and plucks, foley from picture events, master at −14 LUFS |
| Storyboard review | No; go straight through to the finished film |
| My material | None. Model a typical 5-litre aluminium cooker (body, lid with gasket, vent pipe, whistle weight, safety valve); write the dimensions you use in `FACTS.md` |
| Accent path | The steam: from the boiling water, up the vent pipe, lifting the whistle weight, out into the air |
| Credits | My film: no LemoLab credit or watermark. `CREDITS` lists fonts and samples |

## Facts the film must get right

- The lid's rubber gasket seals the cooker, so steam can't escape and the pressure inside rises.
- At about 1 kg/cm² above atmospheric pressure, water boils at about 120°C instead of 100°C; the hotter water cooks food faster.
- The whistle is a weight sitting on the vent pipe. When the pressure lifts it, steam rushes out with the sound; the pressure drops, the weight drops back, and the cycle repeats.
- If the vent is blocked, the safety valve on the lid releases the steam.
- Never force the lid open while there is pressure inside.

## Narration (Nepali)

Title on screen: प्रेसर कुकरको सिट्ठी किन बज्छ?

1. हरेक भान्सामा सुनिने त्यो आवाज, प्रेसर कुकरको सिट्ठी। तर यो सिट्ठी बज्छ किन?
2. कुकरको ढक्कनमा रबरको घेरा हुन्छ, जसले भाँडोलाई पूरै बन्द गर्छ।
3. पानी तात्दै जाँदा बाफ बाहिर निस्कन पाउँदैन, र भित्रको चाप बढ्दै जान्छ।
4. चाप बढेपछि पानी सय डिग्रीमा होइन, करिब एक सय बीस डिग्रीमा मात्र उम्लन्छ। त्यही बढी तापले दाल र मासु छिटो पाक्छ।
5. ढक्कनको बीचमा एउटा सानो पाइप छ, जसको टुप्पोमा गह्रौं सिट्ठी बसेको हुन्छ।
6. भित्रको चापले सिट्ठीलाई उचाल्ने बित्तिकै बाफ फुत्त बाहिर निस्कन्छ। त्यही हो सिट्ठीको आवाज।
7. बाफ निस्केपछि चाप घट्छ, सिट्ठी फेरि बस्छ, र चक्र दोहोरिन्छ।
8. पाइप थुनियो भने ढक्कनको सेफ्टी भल्भले बाफ निकालिदिन्छ।
9. त्यसैले, भित्र चाप छँदै ढक्कन कहिल्यै जबरजस्ती नखोल्नुहोस्।

The lines are already written for speaking (numbers as words). In subtitles, write line 4's numbers as digits: १००°C, १२०°C.

## Delivery

`films/pressure-cooker/pressure-cooker.mp4`, the `.srt`, `voice-samples/`, `CREDITS`, `FACTS.md`, and a short note: how long the run took, any voice lines that failed the check, and anything you changed from this brief.
