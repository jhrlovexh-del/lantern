# AI OpenBuild 2026 — submission pack

Organizer: AI OpenBuild on Devpost — https://ai-openbuild.devpost.com
Deadline: **Dec 10, 2026, 11:45 pm EST** (Dec 11, 12:45 pm Beijing).
Eligibility: students, solo or teams of up to 5. Solo entry.

## Status

| Item | State |
| --- | --- |
| Working prototype, live | Yes — https://lantern-s8js2v.freebuff.site |
| Public demo URL | Yes (above; preview: https://lantern-s8js2v-preview.freebuff.site) |
| Public repository | **Missing** — needs a GitHub push |
| Demo video (2–3 min) | **Missing** — needs a screen recording, uploaded to YouTube/Vimeo |
| Screenshots | Yes — `docs/screenshot-zh-final.png`, `docs/screenshot-workspace.png` |
| AI disclosure | Yes — below and in `docs/DEVPOST.md` |
| Limitation tested | Yes — NLI memory failure and the pricing-pair miss |
| Tests | 19/19 unit tests pass, typecheck and production build pass |

Live check on Dec 9 (first run): the deployed page loads, the embedder stage
completes, and the app reaches "Loading the contradiction model". On that run
(0.4–0.8 GB free RAM) the tab then stalled, which is the documented memory
limit.

Live check on Dec 9 (second run, 2.2 GB free RAM): the full pipeline completed
— 18 notes → 3 themes → 3 contradiction pairs → bridges → ask. All four tabs
(矛盾 / 连线 / 提问 / 孤岛) rendered. EN/中文 switch worked. No console errors.
This confirms the earlier stall was memory, not a code bug.

## Form fields (copy from `docs/DEVPOST.md`)

- **Project name:** Lantern
- **Elevator pitch:** Your notes contradict each other. You never noticed.
  Lantern puts the light there.
- **Track:** Working with AI / productivity (closest option in the form)
- **Inspiration, What it does, How we built it, Challenges, What we learned,
  What's next, Built with:** use the matching sections of `docs/DEVPOST.md`.
- **Try it out links:** https://lantern-s8js2v.freebuff.site
- **Repository:** public repo URL (add after the push)
- **Video demo:** YouTube/Vimeo URL (add after the upload)
- **Image gallery:** `docs/screenshot-zh-final.png`, `docs/screenshot-workspace.png`
- **Team:** solo; student; AI assistance for code and copy, all results
  verified in the browser.

## Organizer checklist

1. **Idea, users, problem, features** — `docs/DEVPOST.md` → Inspiration, What
   it does. Users: students and knowledge workers with private notebooks.
2. **AI model, role, inputs and outputs** — multilingual MiniLM embeddings
   (384-d vectors per note) and mDeBERTa XNLI (entailment / neutral /
   contradiction for a pair of notes). Input: pasted notes. Output: themes,
   tensions with confidence, bridges, quoted answers.
3. **Screenshots and video/walkthrough** — screenshots exist; the live demo is
   public. Video is still missing.
4. **Stack, models, datasets, open-source, AI assistance, pre-existing work** —
   React 19, TypeScript 7, Vite 8, `@huggingface/transformers` 4.3.2 on ONNX
   Runtime Web, no backend. Models: `Xenova/paraphrase-multilingual-MiniLM-L12-v2`
   and `Xenova/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7`, both int8.
   Sample notebooks are written for this project. All code written during the
   event with AI assistance; no pre-existing product code.
5. **One failure case, and how the main feature was tested** — the NLI model
   needs a 338 MB WebAssembly buffer; on a memory-tight machine it fails to
   load, and the UI says "NLI unavailable" instead of pretending. Testing:
   unit tests, plus two browser runs with measured themes, tensions and times.
6. **Team members and roles** — one student: product, design, code, copy, tests.
7. **No keys, credentials or private data** — none in the app or the repo.

## Final steps (need your account)

1. Push the source to a **public** GitHub repository. Do not commit
   `node_modules/`, `dist/`, `public/models/` or `model-src/` (about 1.4 GB of
   weights). The app rebuilds them with `bun run models` + `bun run build`.
2. Record a 2–3 minute demo. The script is at the end of `docs/DEVPOST.md`.
   Upload it unlisted to YouTube and keep the link.
3. Open https://devpost.com/submit-to/31994-ai-openbuild, sign in, and paste
   the fields above. The Devpost page is behind a Cloudflare human check, so
   the final submit must be done in your own browser session.
4. Confirm the submission is listed under "My projects" before the deadline.
