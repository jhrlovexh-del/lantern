# Lantern

**Notes, held up to the light.**

Lantern is a notebook that reads itself. Paste your notes and it draws them as a
constellation: it groups the themes, finds the notes that quietly contradict
each other, and traces the meaning between two ideas you would never have
linked. All of this runs on your own device, inside the browser tab.

No upload. No account. No API key. When the tab closes, nothing leaves.

- Live demo: https://lantern-s8js2v.freebuff.site
- Local: run `bun install && bun run dev`, then open `http://127.0.0.1:5173`
- Languages: Chinese (default) and English, switchable at any time
- Model weights ship with the app in `public/models/`

---

## The idea

Most note tools help you write more. Very few help you **read what you already
wrote**. A notebook after six months is a pile of opinions from different
versions of you, and the interesting part is not in any single note. It is in
the distance between two notes.

Lantern does three things that a search box cannot:

1. **Themes.** Notes become a 384-dimensional map, then clusters with names
   taken from the notes themselves. You see the shape of your thinking.
2. **Tensions.** For the closest pairs of notes, a multilingual NLI model reads
   one note against the other and asks: does this follow, is it unrelated, or
   does it conflict? Contradictions inside the same topic are the ones you
   cannot see by rereading, because both notes sound right on their own.
3. **Bridges.** Pick any two notes. Lantern finds the *widest* path between
   them — the chain that keeps the strongest weakest link — and labels it
   "fragile" when the weakest link is low. That is an honest answer, not a
   confident one.

Plus **Ask**: a question is answered with sentences taken from your own notes,
with the source note and similarity shown. Lantern never writes new prose, so
it cannot invent a fact about you.

## Why on-device matters

The notes that are worth analyzing are the ones you would never paste into a
cloud tool: a private journal, a performance review, a plan you are not ready
to share. Lantern's promise is structural, not a policy:

- model weights are static files under `public/models/`, served by the same
  static host as the HTML;
- `env.allowRemoteModels = false` — the library cannot fetch a model at
  runtime;
- there is no backend, no analytics, no telemetry, no network call in the app
  code;
- you can open DevTools → Network and watch it stay quiet after the models load.

## How it works

```
text → splitNotes → embeddings (multilingual MiniLM, q8) → k-means++ clusters
                                                        → PCA + relaxation layout
                                                        → kNN graph → widest path
     → candidate pairs (cos ≥ 0.42) → bidirectional NLI → tensions
```

| Step | File | Note |
| --- | --- | --- |
| Split into ideas | `src/lib/split.ts` | lists, one-idea-per-line, hard-wrapped prose; Chinese length measured by character weight |
| Embed | `src/worker/ai.worker.ts` | `Xenova/paraphrase-multilingual-MiniLM-L12-v2`, mean pooling, L2 normalised |
| Cluster | `src/lib/cluster.ts` | k-means++ with a fixed seed; labels are distinctive surface terms (CJK bigrams for Chinese) |
| Layout | `src/lib/layout.ts` | power iteration on the covariance, then relaxation; deterministic |
| Graph | `src/lib/graph.ts` | union of kNN lists; widest-path Dijkstra maximises the minimum edge weight |
| Tensions | `src/lib/analyze.ts` | candidate pairs only, both-direction rule, at most 5, one per note |
| Ask | `src/lib/ask.ts` | cosine retrieval + sentence extraction, always cites |
| Run | `src/lib/engine.ts` | Web Worker wrapper, progress messages |

### Two decisions worth explaining

**Bidirectional NLI.** A one-way entailment read is easily fooled by shared
vocabulary: "students should not pay for this" vs "pricing needs work" once
scored as a contradiction because both talk about money. Lantern reads every
pair in both directions and keeps both the **weaker** and the **stronger**
contradiction score. A pair is reported when the weaker reading is at least
25% and the stronger is at least 50%. Both directions must lean toward a
conflict, and one must be fairly sure. On the Chinese sample this rule found
three real tensions and rejected all six unrelated close pairs.

**Contradictions are local.** Two notes about different subjects rarely
contradict each other; they are just unrelated. So Lantern only runs NLI on
pairs with cosine similarity ≥ 0.42, at most 24 pairs, at most 2 per note.
This keeps a 90M-parameter model fast enough to feel instant and keeps the
findings meaningful.

## Stack

- React 19 + TypeScript 7 + Vite 8
- `@huggingface/transformers` 4.3.2 (ONNX Runtime Web, q8 weights, Web Worker)
- Plain SVG for the constellation: no chart library, no canvas, keyboard-free
  but screen-reader labelled
- Vitest for the algorithm tests
- No backend, no database, no auth, no external API

## Run it

```bash
bun install
bun run dev        # http://127.0.0.1:5173
bun run test       # 19 unit tests
bun run typecheck
bun run build
```

The first analysis loads about 486 MB of model weights from the local static
folder, in two steps: about 144 MB for the embedder, then about 339 MB for the
NLI model. Each model runs in its own Worker, and the embedding worker is
terminated before the NLI model loads, so each one gets a clean WebAssembly
heap. Ask starts a fresh embedding worker when it needs one.

## Testing

`bun run test` covers the deterministic core: note splitting (including
Chinese lines that a naive `length` check would drop), clustering labels,
widest path, loose-thread detection, tension candidate caps, and the bilingual
sample notebooks (18 / 16 / 18 notes).

Two sample notebooks were also run end to end in the browser. Results are in
`docs/DEVPOST.md`. One honest limit: NLI quality is a property of the model,
not of Lantern, and we tuned a single threshold. A tension Lantern shows is a
pair worth rereading, not a verdict.

## Limits

- The models are quantised int8 (about 486 MB in total). They are good at
  "same topic?" and decent at "these conflict"; they are not a reasoning engine.
  The NLI model needs a 338 MB WebAssembly buffer, so a machine that is already
  low on free memory can fail to load it. Lantern then says so in the UI and
  keeps the map and the clusters. Ask re-loads the embedder, which also needs
  free memory.
- Only pairs already close in embedding space are checked, so a contradiction
  between two notes written in completely different words can be missed.
- The layout is a projection. Distance is a hint, not a measurement.
- Chinese and English are supported well; other languages work through the
  multilingual model but are untested.
- Best on a desktop browser with WebAssembly SIMD. A phone will run it, slowly.

## Team

Solo build. One student, one laptop, one weekend, with AI assistance for code
and copy — see `docs/DEVPOST.md` for exactly where. Submission steps are in
`docs/SUBMISSION.md`.
