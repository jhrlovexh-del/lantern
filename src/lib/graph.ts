import type { Edge } from './types';
import { cosine } from './similarity';

/** Connect each note to its k most similar neighbours (union of kNN lists). */
export function buildEdges(vectors: number[][], k = 2, minSimilarity = 0.18): Edge[] {
  const n = vectors.length;
  const seen = new Set<string>();
  const edges: Edge[] = [];

  for (let i = 0; i < n; i++) {
    const scored: { j: number; s: number }[] = [];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      scored.push({ j, s: cosine(vectors[i], vectors[j]) });
    }
    scored.sort((a, b) => b.s - a.s || a.j - b.j);
    for (const { j, s } of scored.slice(0, k)) {
      if (s < minSimilarity) continue;
      const a = Math.min(i, j);
      const b = Math.max(i, j);
      const key = `${a}-${b}`;
      if (seen.has(key)) continue;
      seen.add(key);
      edges.push({ a, b, w: s });
    }
  }
  return edges.sort((x, y) => x.a - y.a || x.b - y.b);
}

export type Bridge = { path: number[]; score: number };

/**
 * Widest path: maximise the weakest link along a chain of notes.
 * This finds the most defensible conceptual route between two ideas,
 * rather than the shortest one through an unrelated hub.
 */
export function widestPath(edgeList: Edge[], n: number, start: number, end: number): Bridge | null {
  if (start === end) return { path: [start], score: 1 };

  const adj: { to: number; w: number }[][] = Array.from({ length: n }, () => []);
  for (const e of edgeList) {
    adj[e.a].push({ to: e.b, w: e.w });
    adj[e.b].push({ to: e.a, w: e.w });
  }

  const best = new Array(n).fill(-Infinity);
  const prev = new Array(n).fill(-1);
  const visited = new Array(n).fill(false);
  best[start] = Infinity;

  for (let step = 0; step < n; step++) {
    let u = -1;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && (u === -1 || best[i] > best[u])) u = i;
    }
    if (u === -1 || best[u] === -Infinity) break;
    if (u === end) break;
    visited[u] = true;
    for (const { to, w } of adj[u]) {
      const candidate = Math.min(best[u], w);
      if (candidate > best[to]) {
        best[to] = candidate;
        prev[to] = u;
      }
    }
  }

  if (best[end] === -Infinity) return null;
  const path: number[] = [];
  let cursor = end;
  while (cursor !== -1) {
    path.push(cursor);
    if (cursor === start) break;
    cursor = prev[cursor];
  }
  if (path[path.length - 1] !== start) return null;
  return { path: path.reverse(), score: best[end] };
}

/** Notes with no strong neighbour — ideas that have not been connected yet. */
export function findLooseThreads(vectors: number[][], threshold = 0.3): number[] {
  const loose: number[] = [];
  for (let i = 0; i < vectors.length; i++) {
    let best = -Infinity;
    for (let j = 0; j < vectors.length; j++) {
      if (i === j) continue;
      best = Math.max(best, cosine(vectors[i], vectors[j]));
    }
    if (best < threshold) loose.push(i);
  }
  return loose;
}

/**
 * Candidate pairs for contradiction checking: semantically close notes only.
 * Contradictions are hidden inside the same topic, so we look at the
 * tightest pairs and cap the work to keep on-device inference quick.
 */
export function tensionCandidates(
  vectors: number[][],
  maxPairs = 24,
  minSimilarity = 0.42,
): { a: number; b: number; similarity: number }[] {
  const pairs: { a: number; b: number; similarity: number }[] = [];
  for (let i = 0; i < vectors.length; i++) {
    for (let j = i + 1; j < vectors.length; j++) {
      const s = cosine(vectors[i], vectors[j]);
      if (s >= minSimilarity) pairs.push({ a: i, b: j, similarity: s });
    }
  }
  pairs.sort((x, y) => y.similarity - x.similarity || x.a - y.a || x.b - y.b);

  const perNode = new Map<number, number>();
  const chosen: typeof pairs = [];
  for (const p of pairs) {
    if (chosen.length >= maxPairs) break;
    if ((perNode.get(p.a) ?? 0) >= 2 || (perNode.get(p.b) ?? 0) >= 2) continue;
    chosen.push(p);
    perNode.set(p.a, (perNode.get(p.a) ?? 0) + 1);
    perNode.set(p.b, (perNode.get(p.b) ?? 0) + 1);
  }
  return chosen;
}
