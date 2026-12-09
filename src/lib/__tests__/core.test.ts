import { describe, expect, it } from 'vitest';
import { splitNotes } from '../split';
import { cosine, normalize } from '../similarity';
import { clusterVectors, labelClusters } from '../cluster';
import { layoutNotes } from '../layout';
import { buildEdges, findLooseThreads, tensionCandidates, widestPath } from '../graph';
import { bestSentence } from '../ask';
import { SAMPLES } from '../samples';

describe('splitNotes', () => {
  it('splits one thought per line', () => {
    const notes = splitNotes(
      'Sleep debt accumulates over weeks.\nOne long night can reset a mild sleep debt.\nCaffeine hides the debt but does not repay it.',
    );
    expect(notes).toHaveLength(3);
    expect(notes[0]).toBe('Sleep debt accumulates over weeks.');
  });

  it('keeps hard-wrapped prose as one note', () => {
    const notes = splitNotes(
      'Remote work made the team faster because\npeople could focus on deep work without\nthe noise of an open office.',
    );
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('deep work');
  });

  it('strips bullets and numbered items', () => {
    const notes = splitNotes(
      '- The pricing page lifted signups by 18 percent.\n- The pricing page had no measurable effect on signups.\n- Free tier is too generous for teams to upgrade.',
    );
    expect(notes).toHaveLength(3);
    expect(notes[1]).not.toMatch(/^-/);
  });

  it('drops duplicates, headings and fragments', () => {
    const notes = splitNotes(
      '# Retro\n\nUsers love quick capture.\nUsers love quick capture.\nToo short.\nAnalytics show users abandon quick capture.',
    );
    expect(notes).toHaveLength(2);
  });

  it('splits a very long paragraph on sentence boundaries', () => {
    const sentences = Array.from(
      { length: 18 },
      (_, i) => `Observation number ${i + 1} is that attention improves when the phone is in another room.`,
    ).join(' ');
    const notes = splitNotes(sentences);
    expect(notes.length).toBeGreaterThan(1);
    expect(notes.every((n) => n.length <= 600)).toBe(true);
    expect(notes.join(' ')).toContain('Observation number 18');
  });

  it('parses every note of the sample notebooks', () => {
    expect(splitNotes(SAMPLES[0].text.en)).toHaveLength(18);
    expect(splitNotes(SAMPLES[1].text.en)).toHaveLength(16);
    expect(splitNotes(SAMPLES[2].text.en)).toHaveLength(18);
    expect(splitNotes(SAMPLES[0].text.zh)).toHaveLength(18);
    expect(splitNotes(SAMPLES[1].text.zh)).toHaveLength(16);
    expect(splitNotes(SAMPLES[2].text.zh)).toHaveLength(18);
  });

  it('splits Chinese notes one per line', () => {
    const notes = splitNotes('远程办公让团队更快。\n远程办公让团队变慢了。\n免费版太慷慨。');
    expect(notes).toHaveLength(3);
    expect(notes[0]).toBe('远程办公让团队更快。');
  });
});

describe('similarity', () => {
  it('normalises and compares unit vectors', () => {
    const a = normalize([3, 4]);
    expect(a[0]).toBeCloseTo(0.6);
    expect(a[1]).toBeCloseTo(0.8);
    expect(cosine(a, a)).toBeCloseTo(1);
    expect(cosine(a, normalize([4, -3]))).toBeCloseTo(0);
  });
});

/** Three clearly separated groups of vectors in 8 dimensions. */
function groupedVectors(): number[][] {
  const groups = [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
  ];
  const out: number[][] = [];
  for (let g = 0; g < groups.length; g++) {
    for (let i = 0; i < 8; i++) {
      const v = new Array(8).fill(0);
      for (let d = 0; d < 4; d++) v[d] = groups[g][d] + (i % 3) * 0.01;
      v[4 + g] = i * 0.01;
      out.push(normalize(v));
    }
  }
  return out;
}

describe('clustering and layout', () => {
  it('separates well-defined groups', () => {
    const vectors = groupedVectors();
    const { assignments, k } = clusterVectors(vectors);
    expect(k).toBe(3);
    expect(assignments.slice(0, 8).every((c) => c === assignments[0])).toBe(true);
    expect(assignments.slice(8, 16).every((c) => c === assignments[8])).toBe(true);
    expect(assignments[0]).not.toBe(assignments[8]);
    expect(assignments[0]).not.toBe(assignments[16]);
  });

  it('labels Chinese clusters from two-character terms', () => {
    const notes = ['远程办公让团队更快', '远程办公让团队变慢', '柏林的房租便宜', '柏林的房租很贵'];
    const labels = labelClusters(notes, [0, 0, 1, 1], 2);
    expect(labels).toHaveLength(2);
    expect(labels[0]).not.toBe(labels[1]);
    expect(labels[0].length).toBeGreaterThan(0);
  });

  it('labels clusters with distinct terms', () => {
    const notes = [
      'pricing page signups pricing',
      'pricing tier upgrade pricing',
      'sleep debt caffeine sleep',
      'sleep focus caffeine sleep',
      'visa rent berlin',
      'berlin rent visa',
    ];
    const labels = labelClusters(notes, [0, 0, 1, 1, 2, 2], 3);
    expect(new Set(labels).size).toBe(3);
  });

  it('is deterministic and stays inside the canvas', () => {
    const vectors = groupedVectors();
    const edges = buildEdges(vectors, 2);
    const a = layoutNotes(vectors, edges);
    const b = layoutNotes(vectors, edges);
    expect(a).toEqual(b);
    for (const point of a) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(1);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(1);
    }
  });
});

describe('graph', () => {
  it('keeps only nearest neighbours above the threshold', () => {
    const vectors = [normalize([1, 0]), normalize([0.99, 0.1]), normalize([0, 1])];
    const edges = buildEdges(vectors, 1, 0.2);
    expect(edges).toHaveLength(1);
    expect([edges[0].a, edges[0].b]).toEqual([0, 1]);
  });

  it('picks the widest path rather than the shortest', () => {
    const edges = [
      { a: 0, b: 1, w: 0.9 },
      { a: 1, b: 2, w: 0.8 },
      { a: 0, b: 3, w: 0.1 },
      { a: 3, b: 2, w: 0.1 },
    ];
    const bridge = widestPath(edges, 4, 0, 2);
    expect(bridge?.path).toEqual([0, 1, 2]);
    expect(bridge?.score).toBeCloseTo(0.8);
  });

  it('reports no bridge when the graph is disconnected', () => {
    expect(widestPath([{ a: 0, b: 1, w: 0.9 }], 3, 0, 2)).toBeNull();
  });

  it('finds isolated thoughts', () => {
    const vectors = [normalize([1, 0]), normalize([0.99, 0.05]), normalize([0, 1])];
    expect(findLooseThreads(vectors, 0.3)).toEqual([2]);
  });

  it('caps the contradiction workload and skips weak pairs', () => {
    const vectors = groupedVectors().slice(0, 10);
    const candidates = tensionCandidates(vectors, 4, 0.4);
    expect(candidates.length).toBeLessThanOrEqual(4);
    expect(candidates.every((c) => c.similarity >= 0.4)).toBe(true);
  });
});

describe('ask', () => {
  it('extracts the sentence that overlaps the question', () => {
    const text = 'We moved for the design community. The rent is rising fast. Winter is dark.';
    expect(bestSentence(text, 'how fast is rent rising?')).toBe('The rent is rising fast.');
  });

  it('falls back to the whole note when there is one sentence', () => {
    expect(bestSentence('Prices rose.', 'prices')).toBe('Prices rose.');
  });
});
