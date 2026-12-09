# Devpost submission copy — Lantern

**Tagline:** Your notes contradict each other. You never noticed. Lantern puts
the light there.

**Track / category:** Working with AI / productivity (choose the closest option
in the Devpost form).

---

## Inspiration

Every note app helps you write more. None of them help you read what you already
wrote. After a year, a notebook is a pile of opinions from different versions of
you, and the useful part is not in any single note. It is in the distance
between two notes: the plan you praised in March and quietly abandoned in June,
the two contradicting numbers in the same retro.

The notes worth analysing are also the ones nobody will paste into a cloud
tool. So the promise had to be structural, not a privacy policy.

## What it does

Paste a notebook, or pick one of three bilingual samples. Lantern then:

1. **Draws a constellation.** Notes become 384-dimensional vectors, land in
   themes, and are laid out as a star map you can zoom and drag.
2. **Finds tensions.** For the closest pairs, a multilingual NLI model reads one
   note against the other in both directions. Pairs that conflict are drawn as
   arcs and listed with a confidence number.
3. **Finds bridges.** Pick any two notes. A widest-path search returns the chain
   with the strongest weakest link, and says "fragile" when the weakest link is
   low.
4. **Answers questions with quotes.** Ask is cosine retrieval plus sentence
   extraction: every answer is a sentence from your own notes, with its source
   and similarity. It cannot invent a fact about you.

The UI is bilingual. Chinese is the default; the EN / 中文 button switches the
whole app and remembers the choice. One model set serves both languages, so a
notebook can mix them.

## How we built it

React 19 + TypeScript 7 + Vite 8. No backend, no database, no account, no
external API. The model weights are static files under `public/models/`, served
by the same host as the HTML, and `env.allowRemoteModels = false` stops the
library from fetching anything at runtime.

```
text → splitNotes → embeddings (multilingual MiniLM, int8) → k-means++ themes
                                                            → PCA + relaxation layout
                                                            → kNN graph → widest path
     → candidate pairs (cos ≥ 0.42) → bidirectional NLI → tensions
```

All inference runs in a Web Worker, so the map stays responsive while the model
works.

### The AI part, in detail

- **Embeddings:** `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, int8 ONNX,
  mean pooling, L2 normalised.
- **NLI:** `Xenova/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7`, int8 ONNX.
  Labels: 0 entailment, 1 neutral, 2 contradiction.
- **Candidate filter:** NLI only runs on pairs with cosine similarity ≥ 0.42,
  at most 24 pairs, at most 2 per note. Two notes on different subjects rarely
  contradict; they are simply unrelated.
- **Both directions:** each pair is read A→B and B→A. The weaker and the
  stronger contradiction scores are kept. A pair is reported when the weaker is
  ≥ 25% and the stronger is ≥ 50%. This removes one-way false positives caused
  by shared vocabulary ("students should not pay" vs "pricing needs work"),
  while keeping asymmetric conflicts: the remote-work pair reads 27% one way
  and 96% the other, and is reported.
- **Layout and bridges** are plain geometry and graph algorithms: power
  iteration for the projection, widest-path Dijkstra for the bridge. No model
  needed.

### Memory, honestly

The NLI graph needs a 338 MB buffer. On a laptop that was already low on free
memory, session creation failed with `std::bad_alloc`. Now each model runs in
its own Worker, so each gets its own WebAssembly heap, and the embedding worker
is **terminated** as soon as the vectors and word pieces exist. The NLI model
then loads into a clean heap. Ask starts a fresh embedding worker when it needs
one. If an allocation still fails, the UI shows "NLI unavailable" and keeps
the map, the themes and Ask — it never pretends a model ran.

## AI usage (required disclosure)

- **In the product:** all analysis is on-device AI — embeddings and NLI, as
  described above. Nothing is sent to a server.
- **In the build:** AI assistance wrote and reviewed code and copy. Every
  algorithm was checked in the browser and by unit tests; the measured results
  below come from real runs, not from generated text.

## Testing

- `bun run test` → 19 / 19 unit tests pass. They cover note splitting
  (including Chinese lines a naive `length` check would drop), Chinese cluster
  labels, widest path, loose-thread detection, the tension candidate caps, and
  the three bilingual sample notebooks (18 / 16 / 18 notes).
- `bun run typecheck` → no errors.
- `bun run build` → production build succeeds.
- Browser runs, measured on a Windows laptop, Chromium, 1440×900:

| Notebook | Language | Notes | Themes | Tensions | Time |
| --- | --- | --- | --- | --- | --- |
| Product retro | 中文 | 18 | 3 | 3 | 9.3 s warm, 12.9–15.4 s first run |
| Product retro | English | 18 | 3 | 2 | 15.4 s first run |

Chinese tensions found: search vs backlinks (50% / 71%), free tier too generous
vs free tier is the reason teams arrive (50% / 52%), remote work faster vs
remote work slower (27% / 96%). The six close pairs that were not contradictions
were all rejected. The pricing-page pair (lifted signups vs no measurable
effect) was not reported: the model reads it as neutral, which is a real miss.
We did not lower the threshold to catch it, because that would also admit false
positives.

## Challenges

- **A hidden tab froze the pipeline.** Progress steps yielded with
  `requestAnimationFrame`, which a background tab pauses. A timer fallback fixed
  it; without the fix the app looked hung at "Finding the shape of your
  thinking".
- **A model that looked fine but was not.** A smaller multilingual NLI model
  loaded, but returned infinite logits on some pairs (all class probabilities
  rounded to zero). We kept the larger model and made the failure visible
  instead.
- **Memory.** See above. Loading order and releasing the embedder were the fix.
- **Chinese without a segmenter.** A CJK bigram window crosses word edges
  ("册没" from 注册没有). Cluster labels now use the embedding tokenizer's word
  pieces, with a bigram fallback for tests.

## What we learned

A contradiction detector is a precision tool, not a recall tool. A pair worth
rereading is useful; a wrong accusation costs trust. Reading both directions and
requiring two independent signals was worth more than any threshold tuning.

## Limitations

- Only pairs already close in embedding space are checked, so a conflict stated
  in completely different words can be missed.
- The NLI model is 339 MB and needs a large WebAssembly buffer. On a very
  memory-tight machine it does not load; the UI says so. Ask re-loads the
  144 MB embedder after an analysis, because the embedder is released first to
  make room; on the same tight machine that reload can fail.
- Theme names are extracted from the notes, not generated. They are short and
  sometimes plain ("Abandon · Care"); for Chinese, a few labels are still
  word fragments.
- The map is a 2D projection. Distance is a hint, not a measurement.
- Trained and tuned on Chinese and English. Other languages work through the
  multilingual model but are untested.
- Best on a desktop browser with WebAssembly SIMD and enough free RAM. A phone
  will run it slowly.

## What's next

- Stream the weights from a CDN with a service worker cache instead of shipping
  them, so the first load is smaller.
- Let a user pin a tension and write a "resolution" note, turning the detector
  into a decision log.
- A weekly diff: which tensions appeared or disappeared since last time.

## Built with

React, TypeScript, Vite, `@huggingface/transformers` (ONNX Runtime Web),
MiniLM multilingual embeddings, mDeBERTa multilingual NLI, SVG, Vitest.

## Team

Solo build: one student, one laptop, one weekend. AI assistance for code and
copy; all results verified in the browser.

## Links

- Live demo: https://lantern-s8js2v.freebuff.site
- Preview build: https://lantern-s8js2v-preview.freebuff.site
- Repository: `<add your public repo URL>`
- Demo video: `<add a 2–3 minute screen recording>`
- Screenshots: `docs/screenshot-zh-final.png`, `docs/screenshot-workspace.png`

## Demo script (2–3 minutes)

1. Open the app. Point at "全部在本地" and say: no API key, no upload.
2. Click 产品复盘. Let it run. Say what is loading: 144 MB embedder, then the
   NLI model.
3. The map appears. Hover a theme, click a note. Show the nearest thoughts and
   their percentages.
4. Open 矛盾. Read the free-tier pair out loud. Say why the two directions
   matter: one reading is unsure, the other is sure.
5. Open 连线. Choose two distant notes. Show "fragile" and read the weakest
   link.
6. Open 提问. Ask "我关于定价到底得出了什么结论？" Show that the answer is a
   quote with a source.
7. Switch to EN in the header. Everything, including the sample text, is
   English. Switch back.
8. Open DevTools → Network. Reload. Point out that only the app and the local
   model files load; no third-party calls.
