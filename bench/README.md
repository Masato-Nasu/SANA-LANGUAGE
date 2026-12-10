# SANA LENS optical benchmark (research branch, 2026-12-10)

This is a development candidate based on alpha 30, not a new production release.
Official alphabet, dictionary, grammar, UI, worker interface, and service worker
remain unchanged. No network, page ID, known answer or AI inference is used by
the optical engine. Tests and expected texts are external to the runtime.

## Reproduce

From a clean checkout of this branch, use Node.js 24.22.3 and Python 3.12.
The baseline commits are immutable:
- r29: `601dcd4e55a2bd2bba31c6d9c1b8b04af3825cc3`
- r30: `4d5f7c87ef09cb602d051b7bac97c0a09939b04b`
- official index.html blob: `27a2b1586b2d9b3b2a827a92570b864c84f6d07f`

```sh
python -m pip install -r bench/requirements.txt
node bench/alphabet.mjs index.html > /tmp/sana-alphabet.json
node bench/lexicon.mjs index.html > /tmp/sana-lexicon.json
node bench/lexicon.mjs index.html --sentences > /tmp/sana-sentences.json
git show 601dcd4e55a2bd2bba31c6d9c1b8b04af3825cc3:lens/index.html > /tmp/sana-r29.html
git show 4d5f7c87ef09cb602d051b7bac97c0a09939b04b:lens/index.html > /tmp/sana-r30.html
python bench/generate.py --alphabet /tmp/sana-alphabet.json --out /tmp/sana-data --count 2000 --seed 30121
LEXICON=/tmp/sana-lexicon.json node bench/evaluate.mjs /tmp/sana-data index.html r29=/tmp/sana-r29.html r30=/tmp/sana-r30.html candidate=lens/index.html
python bench/generate.py --alphabet /tmp/sana-alphabet.json --out /tmp/sana-fresh --count 240 --seed 31122 --corpus /tmp/sana-sentences.json
LEXICON=/tmp/sana-lexicon.json node bench/evaluate.mjs /tmp/sana-fresh index.html r29=/tmp/sana-r29.html r30=/tmp/sana-r30.html candidate=lens/index.html
node tests/lens-r30.test.mjs
node tests/lens-benchmark.test.mjs
```

Git show requires baseline commits locally; fetch both named baseline refs if
necessary. Generated images are grayscale raw bytes and the manifest records
the exact text, dimensions, column, row position, condition, seed and split.
This keeps the repository small. The 2,000 images include 12 conditions and
all 46 non-space alphabet symbols (including optical aliases), with explicit
and blank spaces, active-only and inactive strokes, multi-row and multi-column
layouts. Generated examples are not dictionary sentence transcripts except in
the separate 240-image set, which uses translations produced by the official
engine and randomly generated symbol strings with varied pitch.
Run with SPLIT=development or SPLIT=holdout to select the deterministic
1,714/286 split. The final 240-image evaluation uses a separate seed and
sentence corpus, not used to select the initial shape-matching approach.

## Metrics

Full data and per-condition metrics: results.json. The first 2,000-image
evaluation includes development fixtures, not a pure holdout. The stored
holdout-final is the earlier pre-frame-removal candidate on 286 held-back
images; the 240-image fresh set is the final candidate's independent check.

| Metric | r29 | r30 | Candidate (2,000) |
|---|---:|---:|---:|
| CER | 13.49% | 11.96% | 5.44% |
| WER | 28.54% | 25.54% | 13.79% |
| Geometric line detection recall | 98.50% | 98.50% | 99.80% |
| OCR line recall | 94.92% | 95.21% | 99.73% |
| Deletions / reference chars | 5.94% | 5.67% | 0.92% |
| Insertions / reference chars | 1.04% | 0.98% | 1.07% |
| Current dictionary token character match | 36.73% | 37.05% | 41.12% |
| Reading order (matched line pairs) | 99.93% | 99.93% | 99.96% |
| Approx. duplicates / OCR lines | 5.63% | 5.61% | 5.59% |
| Mean optical latency in Node harness | 3.73 ms | 4.02 ms | 20.55 ms |

Fresh 240-image set: CER 14.55% / 13.01% / 7.01%, WER 29.20% /
25.55% / 12.54%, clean-subset CER 10.94% / 10.02% / 1.12%.
Raw CER measures ordered page text including spaces, with Levenshtein
substitutions, deletions and insertions. Ambiguous glyphs n/| and ./_ are
not collapsed, so optically indistinguishable characters count as errors;
99% is not yet established. WER uses whitespace-delimited tokens.
Dictionary match measures characters within recognized exact current tokens
and is not correctness. Geometric line matching uses approximate centre
tolerances against pre-transform positions; line recall, duplicates and
conditional matched-line order are proxies, not manually annotated truth.
The engine is called through its actual embedded liveRead using a local
Canvas shim with bilinear resize; this does not test camera capture, browser
rendering, temporal fusion quality, end-to-end translation or mobile memory.
Timings are one local Node run, phase 0, not phone latency.

## Image probes (no reference transcription)

- A past screen-camera screenshot was cropped to the image-only visible page
  (493 x 196, partial page; user screenshot not committed). r29/r30/candidate:
  5/7/9 OCR lines, 70/105/145 recognized glyphs. The image is degraded;
  more glyphs do **not** prove higher correctness.
- Public SANA ENCYCLOPAEDIA page 016 SVG rasterized to 1242 x 1700 via
  Inkscape. r29/r30/candidate: 0/0/29 OCR lines, 0/0/512 recognized glyphs.
  This is a digital page, not camera ground truth. No SVG content or page
  identity enters the OCR engine. The probe reads grayscale pixels only.
- Probe script: convert the target to grayscale raw bytes (Pillow
  convert('L').tobytes()), then run node bench/probe.mjs RAW WIDTH HEIGHT
  index.html r29=/tmp/sana-r29.html r30=/tmp/sana-r30.html candidate=lens/index.html.
  Use actual dimensions <=1700. Do not commit private screenshots.

## Changes and unresolved risks

1. Shared-geometry active-stroke silhouette matching retains narrow
   punctuation rather than discarding it by width. A bounded cache uses
   typed arrays and only emits fusion votes sampled from the actual image
   when they agree with the selected mask. Existing separated/grid/pitch
   alternatives stay available.
2. Skew estimation uses finer +/-1-degree trials and a denser sample when
   image size allows.
3. Paired dense edge bands are suppressed prior to skew estimation, so
   ornate page frames no longer dominate page layout.
4. No change to main, formal language, result retention, translation logic,
   BYOK, app controls, or PWA worker.

Not release-ready: perspective, decorations, faint/compressed small text,
and paired-frame false positives require more testing; some profiles regress
versus r30, aggregate duplicate-rate improvements are small, full real
transcriptions and Android speed/memory/retention are not verified. Page 16
digital recognition speed was about 0.67 s in the Node probe. A future
camera benchmark needs ground-truth transcriptions and the original
uncropped frames. No production deployment was performed.
