import type { Analysis } from './types';
import type { LocalAI } from './engine';
import { cosine } from './similarity';

export type Evidence = { index: number; score: number; sentence: string };

export type Answer = {
  question: string;
  confident: boolean;
  evidence: Evidence[];
  clusterLabel: string;
  clusterSize: number;
  hasTension: boolean;
  texts: number;
};

const NO_MATCH = 0.3;

/**
 * Ask a question of the notebook. This is retrieval, not generation:
 * every word in the answer is quoted from a note the user wrote, with its
 * similarity score attached. That makes it impossible to hallucinate, and
 * the confidence is visible instead of implied.
 */
export async function ask(ai: LocalAI, analysis: Analysis, question: string): Promise<Answer> {
  const trimmed = question.trim();
  if (!trimmed) throw new Error('empty-question');

  const [vector] = await ai.embed([trimmed]);
  const scored = analysis.notes
    .map((_note, index) => ({ index, score: cosine(vector, analysis.vectors[index]) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);

  const top = scored[0];
  const confident = Boolean(top && top.score >= NO_MATCH);
  const cutoff = top ? Math.max(0.24, top.score * 0.74) : 0;
  const evidence: Evidence[] = scored
    .filter((s, i) => (confident ? s.score >= cutoff : i < 3))
    .slice(0, 4)
    .map((s) => ({
      ...s,
      sentence: bestSentence(analysis.notes[s.index].text, trimmed),
    }));

  const cluster = top ? analysis.clusters[analysis.noteCluster[top.index]] : undefined;
  const hasTension = analysis.tensions.some(
    (t) => evidence.some((e) => e.index === t.a) || evidence.some((e) => e.index === t.b),
  );

  return {
    question: trimmed,
    confident,
    evidence,
    clusterLabel: cluster?.label ?? '',
    clusterSize: cluster?.noteIds.length ?? 0,
    hasTension,
    texts: analysis.notes.length,
  };
}

/** Pick the sentence in a note that overlaps most with the question. */
export function bestSentence(text: string, question: string): string {
  const sentences = text.split(/(?<=[.!?。！？])\s*/).filter((s) => s.trim().length > 0);
  if (sentences.length <= 1) return text;

  const queryTerms = new Set(
    question
      .toLowerCase()
      .split(/[^a-z0-9\u4e00-\u9fa5]+/)
      .filter((t) => t.length > 2),
  );
  let best = sentences[0];
  let bestScore = -1;
  for (const sentence of sentences) {
    const terms = sentence.toLowerCase().split(/[^a-z0-9\u4e00-\u9fa5]+/);
    const score = terms.reduce((acc, t) => acc + (queryTerms.has(t) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = sentence;
    }
  }
  return best.trim();
}
