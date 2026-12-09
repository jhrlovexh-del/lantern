import type { Edge, NodePosition } from './types';
import { mulberry32 } from './similarity';

/**
 * Project high-dimensional note embeddings onto two dimensions with PCA
 * (power iteration + deflation), then relax the result so related notes
 * sit close without overlapping. Deterministic for a given notebook.
 */
export function layoutNotes(vectors: number[][], edges: Edge[], seed = 11): NodePosition[] {
  const n = vectors.length;
  if (n === 0) return [];
  if (n === 1) return [{ x: 0.5, y: 0.5 }];

  const dim = vectors[0].length;
  const mean = new Array(dim).fill(0);
  for (const v of vectors) for (let d = 0; d < dim; d++) mean[d] += v[d] / n;
  const centered = vectors.map((v) => v.map((x, d) => x - mean[d]));

  const rand = mulberry32(seed);
  const comps: number[][] = [];
  const deflated = centered.map((v) => v.slice());

  for (let c = 0; c < 2; c++) {
    let u = new Array(dim).fill(0).map(() => rand() - 0.5);
    u = unit(u);
    for (let iter = 0; iter < 80; iter++) {
      const next = new Array(dim).fill(0);
      for (const v of deflated) {
        let proj = 0;
        for (let d = 0; d < dim; d++) proj += v[d] * u[d];
        for (let d = 0; d < dim; d++) next[d] += proj * v[d];
      }
      const len = Math.hypot(...next);
      if (len < 1e-9) break;
      u = next.map((x) => x / len);
    }
    comps.push(u);
    for (const v of deflated) {
      let proj = 0;
      for (let d = 0; d < dim; d++) proj += v[d] * u[d];
      for (let d = 0; d < dim; d++) v[d] -= proj * u[d];
    }
  }

  const raw = centered.map((v) => {
    let x = 0;
    let y = 0;
    for (let d = 0; d < dim; d++) {
      x += v[d] * comps[0][d];
      y += v[d] * comps[1][d];
    }
    return { x, y };
  });

  let pos = normalizeToUnit(raw);

  // Relax: spread out overlaps, pull along the strongest semantic edges.
  const minDist = Math.min(0.16, 0.95 / Math.sqrt(n));
  const neighbours: number[][] = Array.from({ length: n }, () => []);
  for (const e of edges) {
    neighbours[e.a].push(e.b);
    neighbours[e.b].push(e.a);
  }

  for (let iter = 0; iter < 160; iter++) {
    const forces = pos.map(() => ({ x: 0, y: 0 }));

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = pos[i].x - pos[j].x;
        let dy = pos[i].y - pos[j].y;
        let dist = Math.hypot(dx, dy);
        if (dist < 1e-6) {
          dx = (rand() - 0.5) * 1e-3;
          dy = (rand() - 0.5) * 1e-3;
          dist = Math.hypot(dx, dy);
        }
        if (dist < minDist) {
          const push = ((minDist - dist) / dist) * 0.5;
          forces[i].x += dx * push;
          forces[i].y += dy * push;
          forces[j].x -= dx * push;
          forces[j].y -= dy * push;
        }
      }
    }

    for (let i = 0; i < n; i++) {
      for (const j of neighbours[i]) {
        if (j <= i) continue;
        const dx = pos[j].x - pos[i].x;
        const dy = pos[j].y - pos[i].y;
        const dist = Math.hypot(dx, dy) || 1e-6;
        const pull = (dist - minDist * 2.1) * 0.04;
        forces[i].x += dx * pull;
        forces[i].y += dy * pull;
        forces[j].x -= dx * pull;
        forces[j].y -= dy * pull;
      }
    }

    for (let i = 0; i < n; i++) {
      forces[i].x += (0.5 - pos[i].x) * 0.004;
      forces[i].y += (0.5 - pos[i].y) * 0.004;
      pos[i].x += forces[i].x;
      pos[i].y += forces[i].y;
    }
    pos = normalizeToUnit(pos);
  }

  return pos.map((p) => ({ x: 0.06 + p.x * 0.88, y: 0.08 + p.y * 0.84 }));
}

function unit(v: number[]): number[] {
  const len = Math.hypot(...v) || 1;
  return v.map((x) => x / len);
}

function normalizeToUnit(points: { x: number; y: number }[]): { x: number; y: number }[] {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const span = Math.max(spanX, spanY);
  const offX = (span - spanX) / 2;
  const offY = (span - spanY) / 2;
  return points.map((p) => ({
    x: (p.x - minX + offX) / span,
    y: (p.y - minY + offY) / span,
  }));
}
