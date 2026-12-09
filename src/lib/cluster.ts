import { cosine, dot, mulberry32 } from './similarity';

export type Clustering = { assignments: number[]; k: number };

const STOPWORDS = new Set(
  `a about above after again against all am an and any are as at be because been before being below between both but by can cannot could did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself yourselves
also may might must shall much many make makes made get gets got like really just still even ever never always often sometimes thing things something anything everything someone anyone people way ways lot lots
note notes idea ideas think thinking thought need needs want wants use using used new good great bad better worse best worst first second next last one two three
because however therefore though although since while whereas`
    .split(/\s+/)
    .filter(Boolean),
);

export const CLUSTER_COLORS = [
  '#f0b25e',
  '#7fd1c3',
  '#b9a6f2',
  '#7fb6e8',
  '#e8a0a8',
  '#c9cf8a',
  '#d8a6e0',
];

const CN_STOP = new Set(
  `我们 他们 她们 你们 这个 那个 这些 那些 可以 没有 不是 就是 因为 所以 但是 如果 已经 还是 一个 什么 自己 觉得 真的 很多 这样 那样 时候 现在 应该 需要 可能 非常 比较 一些 这种 问题 事情 东西 地方 而且 然后 其实 只是 一定 一样 之前 之后 里面 出来 起来 下来 过去 一直 还有 并不 不会 不能 也许 大概 每次 全都 所有 每个 任何 其他 另外 而是 就算 虽然 由于 于是 甚至 尤其 例如 比如 的话 一种 一件 一点 有点 更加 觉得 知道 看到 说得 写得`.split(
    /\s+/,
  ),
);

function kmeansPlusPlus(vectors: number[][], k: number, rand: () => number): number[][] {
  const centroids: number[][] = [vectors[Math.floor(rand() * vectors.length)].slice()];
  while (centroids.length < k) {
    const distances = vectors.map((v) => {
      let best = -Infinity;
      for (const c of centroids) best = Math.max(best, cosine(v, c));
      return Math.max(0, 1 - best) ** 2;
    });
    const total = distances.reduce((a, b) => a + b, 0);
    if (total <= 0) {
      centroids.push(vectors[centroids.length % vectors.length].slice());
      continue;
    }
    let target = rand() * total;
    let idx = 0;
    for (let i = 0; i < distances.length; i++) {
      target -= distances[i];
      if (target <= 0) {
        idx = i;
        break;
      }
    }
    centroids.push(vectors[idx].slice());
  }
  return centroids;
}

export function clusterVectors(vectors: number[][], seed = 7): Clustering {
  const n = vectors.length;
  if (n === 0) return { assignments: [], k: 0 };
  if (n <= 3) return { assignments: vectors.map(() => 0), k: 1 };

  const k = Math.max(2, Math.min(6, Math.round(Math.sqrt(n / 2))));
  const rand = mulberry32(seed);
  let centroids = kmeansPlusPlus(vectors, k, rand);
  let assignments = new Array(n).fill(0);

  for (let iter = 0; iter < 32; iter++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bestScore = -Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const s = cosine(vectors[i], centroids[c]);
        if (s > bestScore) {
          bestScore = s;
          best = c;
        }
      }
      if (assignments[i] !== best) {
        assignments[i] = best;
        moved = true;
      }
    }

    const dim = vectors[0].length;
    const sums = centroids.map(() => new Array(dim).fill(0));
    const counts = new Array(centroids.length).fill(0);
    for (let i = 0; i < n; i++) {
      const c = assignments[i];
      counts[c]++;
      for (let d = 0; d < dim; d++) sums[c][d] += vectors[i][d];
    }
    centroids = sums.map((s, c) => {
      if (counts[c] === 0) return vectors[Math.floor(rand() * n)].slice();
      const v = s.map((x) => x / counts[c]);
      const len = Math.sqrt(dot(v, v)) || 1;
      return v.map((x) => x / len);
    });

    if (!moved) break;
  }

  // Compact cluster ids and keep only non-empty clusters.
  const used = Array.from(new Set(assignments)).sort((a, b) => a - b);
  const remap = new Map(used.map((c, i) => [c, i]));
  return { assignments: assignments.map((c) => remap.get(c) ?? 0), k: used.length };
}

const CJK = /[\u4e00-\u9fa5]+$/;

// Pieces that start or end with these read as grammar, not as a theme.
const CJK_EDGE = /^[的是而也就都才把被让给在有没不很太更最又还和与及或]|[的了着过吗呢吧啊着]$/;

function isThemeWord(word: string): boolean {
  return CJK.test(word) && word.length >= 2 && word.length <= 5 && !CJK_EDGE.test(word);
}

/**
 * Words from the embedding tokenizer. Chinese pieces are real word units, so
 * joining two neighbours gives a term like 快速记录 without crossing a word edge.
 */
function wordsToTokens(pieces: string[]): string[] {
  const kept: { word: string; at: number }[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const word = pieces[i].replace(/^▁/, '').trim();
    if (!word || CN_STOP.has(word)) continue;
    if (/^[a-z0-9]+$/.test(word)) {
      if (word.length > 2 && !STOPWORDS.has(word)) kept.push({ word, at: i });
      continue;
    }
    if (isThemeWord(word)) kept.push({ word, at: i });
  }

  return kept.map((k) => k.word);
}

function tokenize(text: string): string[] {
  const lower = text.toLowerCase().replace(/['’]/g, '');
  const tokens: string[] = [];

  for (const word of lower.match(/[a-z0-9]+/g) ?? []) {
    if (word.length > 2 && !STOPWORDS.has(word)) tokens.push(word);
  }

  // Fallback when no tokenizer pieces are supplied: overlapping 2-gram terms.
  for (const run of lower.match(/[\u4e00-\u9fa5]+/g) ?? []) {
    for (let i = 0; i < run.length - 1; i++) {
      const bigram = run.slice(i, i + 2);
      if (!CN_STOP.has(bigram)) tokens.push(bigram);
    }
  }

  return tokens;
}

function stem(token: string): string {
  if (/[\u4e00-\u9fa5]/.test(token)) return token;
  if (token.length <= 4) return token;
  if (/ies$/.test(token)) return `${token.slice(0, -3)}y`;
  if (/(ss|us|is)$/.test(token)) return token;
  if (/ing$/.test(token) && token.length > 6) return token.slice(0, -3);
  if (/ed$/.test(token) && token.length > 5) return token.slice(0, -2);
  if (/s$/.test(token)) return token.slice(0, -1);
  return token;
}

/** Labels each cluster with the terms that distinguish it from the rest of the notebook. */
export function labelClusters(
  notes: string[],
  assignments: number[],
  k: number,
  words?: string[][],
): string[] {
  const noteTokens = notes.map((note, i) =>
    words?.[i]?.length ? wordsToTokens(words[i]) : tokenize(note),
  );
  const clusterTokenCounts: Map<string, number>[] = [];
  const surfaceForms: Map<string, Map<string, number>>[] = [];
  const docFreq = new Map<string, number>();

  for (let c = 0; c < k; c++) {
    clusterTokenCounts.push(new Map());
    surfaceForms.push(new Map());
  }
  for (let i = 0; i < notes.length; i++) {
    const c = assignments[i];
    const local = new Map<string, number>();
    for (const raw of noteTokens[i]) {
      const t = stem(raw);
      local.set(t, (local.get(t) ?? 0) + 1);
      const forms = surfaceForms[c].get(t) ?? new Map<string, number>();
      forms.set(raw, (forms.get(raw) ?? 0) + 1);
      surfaceForms[c].set(t, forms);
    }
    for (const [t, count] of local) {
      clusterTokenCounts[c].set(t, (clusterTokenCounts[c].get(t) ?? 0) + count);
      docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    }
  }

  const labels: string[] = [];
  for (let c = 0; c < k; c++) {
    const all = clusterTokenCounts[c];
    const scored = [...all.entries()]
      .filter(([t]) => !/^\d+$/.test(t))
      .map(([t, count]) => {
        const spread = docFreq.get(t) ?? 1;
        // Distinctive: frequent here, rare elsewhere. Real words are preferred
        // over fragments, and longer words read better as a theme.
        const isCjk = /[\u4e00-\u9fa5]/.test(t);
        const lengthBonus = isCjk ? 1 + (t.length - 2) * 0.2 : 1;
        const score = (count / Math.pow(spread, 1.15)) * lengthBonus;
        return { t, score, count };
      })
      .filter((x) => x.count >= 1)
      .filter(({ t, count }) => {
        if (!/[\u4e00-\u9fa5]/.test(t)) return true;
        // Drop fragments that a longer term of the same cluster already covers.
        for (const [other, otherCount] of all) {
          if (other !== t && other.length > t.length && other.includes(t) && otherCount >= count) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => b.score - a.score || a.t.localeCompare(b.t));

    const picked: string[] = [];
    for (const { t } of scored) {
      if (picked.some((p) => p.startsWith(t) || t.startsWith(p))) continue;
      picked.push(t);
      if (picked.length === 2) break;
    }
    // A cluster of short Chinese notes can have no word twice. Fall back to the
    // most common word in it, so a theme still has a name.
    if (!picked.length) {
      const any = [...all.entries()]
        .filter(([t]) => isThemeWord(t))
        .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0];
      if (any) picked.push(any[0]);
    }
    const display = picked.map((t) => {
      const forms = surfaceForms[c].get(t);
      if (!forms) return titleCase(t);
      const best = [...forms.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      return titleCase(best[0]);
    });
    labels.push(display.length ? display.join(' · ') : `Cluster ${c + 1}`);
  }
  return labels;
}

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** A short, honest one-line reading of the notebook, built from the analysis itself. */
export function notebookTitle(notes: string[]): string {
  const first = notes[0] ?? '';
  const words = first.split(/\s+/).slice(0, 5).join(' ');
  const clean = words.replace(/[.,;:!?]+$/, '');
  return clean.length > 12 ? clean : 'Untitled notebook';
}
