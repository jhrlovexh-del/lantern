import type { Analysis, Note, Progress, Tension } from './types';
import { splitNotes } from './split';
import { clusterVectors, labelClusters } from './cluster';
import { layoutNotes } from './layout';
import { buildEdges, findLooseThreads, tensionCandidates } from './graph';
import type { LocalAI } from './engine';
import { fmt, type Copy } from './i18n';

export const MIN_NOTES = 4;
// A pair must look like a conflict from both reading directions (MIN), and at
// least one direction must be fairly sure (MAX). This catches asymmetric cases
// where only the reversed reading sees the conflict.
export const CONTRADICTION_THRESHOLD = 0.25;
export const CONTRADICTION_STRONG = 0.5;

export class AnalysisError extends Error {
  constructor(public readonly count: number) {
    super(`too-few-notes:${count}`);
    this.name = 'AnalysisError';
  }
}

export async function analyze(
  ai: LocalAI,
  raw: string,
  t: Copy,
  onProgress: (p: Progress) => void,
): Promise<Analysis> {
  const started = performance.now();
  const texts = splitNotes(raw);
  if (texts.length < MIN_NOTES) throw new AnalysisError(texts.length);

  const notes: Note[] = texts.map((text, id) => ({ id, text }));
  const warnings: string[] = [];

  onProgress({ stage: t['stage.reading'], detail: t['stage.readingDetail'] });
  ai.onProgress = (message) => {
    if (message.phase !== 'embed') return;
    onProgress({
      stage: t['stage.reading'],
      detail: fmt(t['stage.download'], { file: String(message.detail ?? 'model') }),
      ratio: typeof message.ratio === 'number' ? message.ratio : undefined,
    });
  };

  const vectors = await ai.embed(texts);
  // Word pieces give the cluster labels real words instead of character runs.
  const words = await ai.segment(texts).catch(() => undefined);
  await ai.releaseEmbed().catch(() => undefined);

  onProgress({
    stage: t['stage.shape'],
    detail: fmt(t['stage.shapeDetail'], { n: texts.length }),
  });
  await frame();

  const { assignments, k } = clusterVectors(vectors);
  const labels = labelClusters(texts, assignments, k, words);
  const edges = buildEdges(vectors, 2);
  const positions = layoutNotes(vectors, edges);
  const loose = findLooseThreads(vectors);

  let tensions: Tension[] = [];
  let pairsChecked = 0;

  const candidates = tensionCandidates(vectors);
  if (candidates.length > 0) {
    onProgress({
      stage: t['stage.tension'],
      detail: fmt(t['stage.tensionDetail'], { n: candidates.length }),
    });
    ai.onProgress = (message) => {
      if (message.phase !== 'nli') return;
      onProgress({
        stage: t['stage.tension'],
        detail: t['stage.model'],
        ratio: typeof message.ratio === 'number' ? message.ratio : undefined,
      });
    };

    try {
      const scores = await ai.nli(
        candidates.map((c) => [texts[c.a], texts[c.b]] as [string, string]),
        (done, total) =>
          onProgress({
            stage: t['stage.tension'],
            detail: fmt(t['stage.pair'], { done, total }),
            ratio: done / total,
          }),
      );
      pairsChecked = scores.length;

      const scored = candidates
        .map((candidate, i) => ({
          ...candidate,
          contradiction: scores[i]?.contradiction ?? 0,
          contradictionMax: scores[i]?.contradictionMax ?? 0,
          entailment: scores[i]?.entailment ?? 0,
        }))
        .filter(
          (s) =>
            s.contradiction >= CONTRADICTION_THRESHOLD &&
            s.contradictionMax >= CONTRADICTION_STRONG &&
            s.contradiction > s.entailment,
        )
        .sort((a, b) => b.contradiction - a.contradiction);

      // One tension per note keeps the panel readable and avoids double-counting.
      const used = new Set<number>();
      for (const s of scored) {
        if (tensions.length >= 5) break;
        if (used.has(s.a) || used.has(s.b)) continue;
        used.add(s.a);
        used.add(s.b);
        tensions.push({
          a: s.a,
          b: s.b,
          similarity: s.similarity,
          contradiction: s.contradiction,
        });
      }
    } catch (error) {
      warnings.push(
        `NLI unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  ai.onProgress = undefined;
  onProgress({ stage: t['stage.drawing'], detail: t['stage.drawingDetail'] });
  await frame();

  const result: Analysis = {
    notes,
    vectors,
    clusters: Array.from({ length: k }, (_, id) => ({
      id,
      label: labels[id],
      color: '',
      noteIds: assignments.map((c, i) => (c === id ? i : -1)).filter((i) => i >= 0),
    })),
    noteCluster: assignments,
    positions,
    edges,
    tensions,
    loose,
    warnings,
    stats: {
      notes: notes.length,
      clusters: k,
      tensions: tensions.length,
      pairsChecked,
      ms: Math.round(performance.now() - started),
    },
  };
  return result;
}

// Let the progress UI paint before the next blocking step. A hidden tab pauses
// requestAnimationFrame, so a timer makes sure the pipeline can never stall.
function frame(): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    requestAnimationFrame(done);
    setTimeout(done, 120);
  });
}
