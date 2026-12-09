import { useEffect, useMemo, useRef, useState } from 'react';
import type { Analysis } from '../lib/types';
import { CLUSTER_COLORS } from '../lib/cluster';
import { fmt, useI18n } from '../lib/i18n';

type Props = {
  analysis: Analysis;
  selected: number | null;
  highlight: Set<number>;
  path: number[] | null;
  onSelect: (id: number) => void;
};

type View = { k: number; x: number; y: number };

export function Constellation({ analysis, selected, highlight, path, onSelect }: Props) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: 620 });
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<number | null>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [ready, setReady] = useState(false);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const rect = entry.contentRect;
      setSize({ w: Math.max(320, rect.width), h: Math.max(320, rect.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setView({ k: 1, x: 0, y: 0 });
    setReady(false);
    const t = window.setTimeout(() => setReady(true), 40);
    return () => window.clearTimeout(t);
  }, [analysis]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      setView((v) => {
        const k = Math.min(3.2, Math.max(0.65, v.k * (event.deltaY < 0 ? 1.12 : 0.89)));
        const scale = k / v.k;
        return { k, x: px - (px - v.x) * scale, y: py - (py - v.y) * scale };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const pad = 46;
  const points = analysis.positions.map((p) => ({
    x: pad + p.x * (size.w - pad * 2),
    y: pad + p.y * (size.h - pad * 2),
  }));

  const importance = useMemo(() => {
    const score = new Array(analysis.notes.length).fill(0);
    for (const e of analysis.edges) {
      score[e.a] += e.w;
      score[e.b] += e.w;
    }
    const max = Math.max(0.001, ...score);
    return score.map((s) => s / max);
  }, [analysis]);

  const tensionNodes = new Set(analysis.tensions.flatMap((t) => [t.a, t.b]));
  const pathEdges = new Set<string>();
  if (path) {
    for (let i = 0; i < path.length - 1; i++) {
      const a = Math.min(path[i], path[i + 1]);
      const b = Math.max(path[i], path[i + 1]);
      pathEdges.add(`${a}-${b}`);
    }
  }

  const dimmed = (id: number) => highlight.size > 0 && !highlight.has(id) && id !== selected;

  const centroid = (clusterId: number) => {
    const ids = analysis.clusters[clusterId]?.noteIds ?? [];
    if (!ids.length) return null;
    const cx = ids.reduce((a, i) => a + points[i].x, 0) / ids.length;
    const cy = ids.reduce((a, i) => a + points[i].y, 0) / ids.length;
    return { x: cx, y: cy };
  };

  return (
    <div className="constellation" ref={containerRef}>
      <svg
        width={size.w}
        height={size.h}
        role="img"
        aria-label={fmt(t['graph.aria'], {
          n: analysis.notes.length,
          k: analysis.clusters.length,
        })}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          drag.current = { x: event.clientX, y: event.clientY, vx: view.x, vy: view.y };
          (event.target as Element).setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          setView((v) => ({
            ...v,
            x: drag.current!.vx + (event.clientX - drag.current!.x),
            y: drag.current!.vy + (event.clientY - drag.current!.y),
          }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerLeave={() => {
          drag.current = null;
        }}
        className={ready ? 'graph ready' : 'graph'}
      >
        <defs>
          <radialGradient id="nodeGlow">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {analysis.edges.map((e) => {
            const isPath = pathEdges.has(`${e.a}-${e.b}`);
            const dim = dimmed(e.a) && dimmed(e.b);
            return (
              <line
                key={`${e.a}-${e.b}`}
                x1={points[e.a].x}
                y1={points[e.a].y}
                x2={points[e.b].x}
                y2={points[e.b].y}
                className={isPath ? 'edge path' : 'edge'}
                style={{
                  opacity: dim ? 0.05 : isPath ? 0.95 : 0.1 + e.w * 0.28,
                  strokeWidth: isPath ? 2 : 1,
                }}
              />
            );
          })}

          {analysis.tensions.map((t, i) => {
            const a = points[t.a];
            const b = points[t.b];
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.hypot(dx, dy) || 1;
            const offset = Math.min(70, 22 + len * 0.18);
            const cx = mx + (-dy / len) * offset;
            const cy = my + (dx / len) * offset;
            const active = highlight.size === 0 || (highlight.has(t.a) && highlight.has(t.b));
            return (
              <path
                key={`t-${i}`}
                d={`M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`}
                className="tension-arc"
                style={{ opacity: active ? 0.9 : 0.12 }}
              />
            );
          })}

          {analysis.clusters.map((cluster) => {
            const c = centroid(cluster.id);
            if (!c || cluster.noteIds.length < 2) return null;
            return (
              <g key={cluster.id} className="cluster-label" style={{ opacity: dimmed(cluster.noteIds[0]) ? 0.15 : 0.7 }}>
                <text x={c.x} y={c.y - 16} textAnchor="middle" fill={CLUSTER_COLORS[cluster.id % CLUSTER_COLORS.length]}>
                  {cluster.label.toUpperCase()}
                </text>
              </g>
            );
          })}

          {analysis.notes.map((note, i) => {
            const p = points[i];
            const color = CLUSTER_COLORS[analysis.noteCluster[i] % CLUSTER_COLORS.length];
            const r = 4.2 + importance[i] * 4.4;
            const isSelected = selected === i;
            const isHover = hover === i;
            const inPath = path?.includes(i);
            const isDim = dimmed(i) || (path !== null && !inPath);
            const inTension = tensionNodes.has(i);
            return (
              <g
                key={note.id}
                transform={`translate(${p.x} ${p.y})`}
                className={`node${isSelected ? ' selected' : ''}${inTension ? ' tense' : ''}${inPath ? ' on-path' : ''}${isDim ? ' dim' : ''}`}
                style={{ transitionDelay: `${Math.min(i * 14, 500)}ms` }}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(i);
                }}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover((h) => (h === i ? null : h))}
              >
                <circle r={r + 9} fill="url(#nodeGlow)" opacity={isSelected || isHover ? 0.5 : 0} />
                {inTension && <circle r={r + 5.5} className="tension-ring" />}
                <circle r={r} fill={color} className="node-dot" />
                {isSelected && <circle r={r + 4} className="node-halo" />}
                {(showLabels || isSelected || isHover) && (
                  <g className="node-label">
                    <rect
                      x={-4}
                      y={r + 7}
                      width={Math.min(210, Math.max(56, Math.min(note.text.length, 30) * 6.4))}
                      height={16}
                      rx={3}
                    />
                    <text x={1} y={r + 18.5}>
                      {note.text.length > 30 ? `${note.text.slice(0, 29)}…` : note.text}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      <div className="graph-toolbar">
        <button
          type="button"
          className={`chip${showLabels ? ' on' : ''}`}
          onClick={() => setShowLabels((s) => !s)}
          aria-pressed={showLabels}
        >
          {t['graph.labels']}
        </button>
        <button type="button" className="chip" onClick={() => setView({ k: 1, x: 0, y: 0 })}>
          {t['graph.recentre']}
        </button>
      </div>

      <p className="graph-hint">{t['graph.hint']}</p>
    </div>
  );
}
