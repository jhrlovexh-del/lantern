import { useMemo, useState, type FormEvent } from 'react';
import type { Analysis } from '../lib/types';
import { CLUSTER_COLORS } from '../lib/cluster';
import { widestPath } from '../lib/graph';
import { cosine } from '../lib/similarity';
import { ask, type Answer } from '../lib/ask';
import type { LocalAI } from '../lib/engine';
import { fmt, useI18n } from '../lib/i18n';

export type Tab = 'tensions' | 'bridges' | 'ask' | 'loose';

const pct = (n: number) => `${Math.round(n * 100)}%`;
const short = (text: string, n = 92) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

export function Notebook({
  analysis,
  selected,
  onSelect,
}: {
  analysis: Analysis;
  selected: number | null;
  onSelect: (id: number) => void;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState('');
  const query = filter.trim().toLowerCase();
  const items = analysis.notes.filter((n) => !query || n.text.toLowerCase().includes(query));

  return (
    <section className="panel notebook" aria-label={t['nb.title']}>
      <div className="panel-head">
        <h2>{t['nb.title']}</h2>
        <span className="count">{analysis.notes.length}</span>
      </div>
      <input
        className="filter"
        type="search"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder={t['nb.filter']}
        aria-label={t['nb.filter']}
      />
      <ul className="note-list">
        {items.map((note) => (
          <li key={note.id}>
            <button
              type="button"
              className={`note-item${selected === note.id ? ' active' : ''}`}
              onClick={() => onSelect(note.id)}
              aria-current={selected === note.id}
            >
              <span
                className="dot"
                style={{ background: CLUSTER_COLORS[analysis.noteCluster[note.id] % CLUSTER_COLORS.length] }}
                aria-hidden
              />
              <span className="note-text">{short(note.text)}</span>
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="empty-small">{fmt(t['nb.none'], { q: filter })}</li>}
      </ul>
      <div className="legend">
        {analysis.clusters.map((c) => (
          <span key={c.id} className="legend-item">
            <i style={{ background: CLUSTER_COLORS[c.id % CLUSTER_COLORS.length] }} />
            {c.label}
          </span>
        ))}
      </div>
    </section>
  );
}

export function NoteDetail({
  analysis,
  id,
  onSelect,
  onClose,
}: {
  analysis: Analysis;
  id: number;
  onSelect: (id: number) => void;
  onClose?: () => void;
}) {
  const { t } = useI18n();
  const note = analysis.notes[id];
  const cluster = analysis.clusters[analysis.noteCluster[id]];
  const related = analysis.notes
    .map((_other, i) => ({ id: i, score: cosine(analysis.vectors[id], analysis.vectors[i]) }))
    .filter((r) => r.id !== id)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const tension = analysis.tensions.find((x) => x.a === id || x.b === id);

  return (
    <section className="panel detail" aria-live="polite">
      <div className="panel-head">
        <h2>{fmt(t['note.title'], { n: id + 1 })}</h2>
        <span
          className="theme-pill"
          style={{ color: CLUSTER_COLORS[analysis.noteCluster[id] % CLUSTER_COLORS.length] }}
        >
          {cluster?.label}
        </span>
        {onClose && (
          <button type="button" className="close" onClick={onClose} aria-label={t['note.close']}>
            ×
          </button>
        )}
      </div>
      <blockquote>{note.text}</blockquote>
      {tension && (
        <div className="tension-inline">
          <span className="tag tension">{fmt(t['note.tension'], { p: pct(tension.contradiction) })}</span>
          <p>
            {fmt(t['note.contradicts'], { m: (tension.a === id ? tension.b : tension.a) + 1 })}“
            {short(analysis.notes[tension.a === id ? tension.b : tension.a].text, 120)}”
          </p>
        </div>
      )}
      <h3>{t['note.nearest']}</h3>
      <ul className="related">
        {related.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => onSelect(r.id)}>
              <span className="bar" aria-hidden>
                <i style={{ width: pct(Math.max(0, r.score)) }} />
              </span>
              <span>{short(analysis.notes[r.id].text, 74)}</span>
              <span className="score">{pct(r.score)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

type PanelProps = {
  analysis: Analysis;
  ai: LocalAI;
  selected: number | null;
  onSelect: (id: number) => void;
  highlight: Set<number>;
  setHighlight: (ids: Set<number>) => void;
  path: number[] | null;
  setPath: (path: number[] | null) => void;
  tab: Tab;
  setTab: (tab: Tab) => void;
};

export function SidePanel(props: PanelProps) {
  const { t } = useI18n();
  const { analysis, tab, setTab } = props;
  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: 'tensions', label: t['tab.tensions'], badge: analysis.tensions.length },
    { id: 'bridges', label: t['tab.bridges'] },
    { id: 'ask', label: t['tab.ask'] },
    { id: 'loose', label: t['tab.loose'], badge: analysis.loose.length },
  ];

  return (
    <section className="panel side" aria-label={t['tab.tensions']}>
      <div className="tabs" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`tab${tab === item.id ? ' active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {typeof item.badge === 'number' && item.badge > 0 && (
              <span className="badge">{item.badge}</span>
            )}
          </button>
        ))}
      </div>
      <div className="tab-body">
        {tab === 'tensions' && <Tensions {...props} />}
        {tab === 'bridges' && <Bridges {...props} />}
        {tab === 'ask' && <Ask {...props} />}
        {tab === 'loose' && <Loose {...props} />}
      </div>
    </section>
  );
}

function Tensions({ analysis, onSelect, setHighlight }: PanelProps) {
  const { t } = useI18n();
  if (analysis.tensions.length === 0) {
    return (
      <div className="empty">
        <p className="eyebrow-sm">{t['tensions.noneTitle']}</p>
        <p>
          {analysis.stats.pairsChecked > 0
            ? fmt(t['tensions.noneChecked'], { n: analysis.stats.pairsChecked })
            : t['tensions.noneUnchecked']}
        </p>
        <p className="muted-sm">{t['tensions.threshold']}</p>
      </div>
    );
  }
  return (
    <div className="tension-list">
      <p className="hint">{t['tensions.hint']}</p>
      {analysis.tensions.map((tension, i) => (
        <article key={i} className="tension-card">
          <header>
            <span className="tag tension">
              {fmt(t['tensions.tag'], { p: pct(tension.contradiction) })}
            </span>
            <span className="muted-sm">
              {fmt(t['tensions.match'], { p: pct(tension.similarity) })}
            </span>
          </header>
          <button
            type="button"
            className="quote"
            onClick={() => {
              onSelect(tension.a);
              setHighlight(new Set([tension.a, tension.b]));
            }}
          >
            <span className="num">{tension.a + 1}</span>
            <span>{analysis.notes[tension.a].text}</span>
          </button>
          <div className="versus" aria-hidden>
            vs
          </div>
          <button
            type="button"
            className="quote"
            onClick={() => {
              onSelect(tension.b);
              setHighlight(new Set([tension.a, tension.b]));
            }}
          >
            <span className="num">{tension.b + 1}</span>
            <span>{analysis.notes[tension.b].text}</span>
          </button>
        </article>
      ))}
    </div>
  );
}

function Bridges({ analysis, onSelect, setHighlight, setPath, path }: PanelProps) {
  const { t } = useI18n();
  const n = analysis.notes.length;
  const [a, setA] = useState(0);
  const [b, setB] = useState(n - 1);
  const [result, setResult] = useState<{ path: number[]; score: number } | null>(null);
  const [traced, setTraced] = useState(false);

  const trace = () => {
    const found = widestPath(analysis.edges, n, a, b);
    setResult(found);
    setPath(found ? found.path : null);
    setHighlight(new Set(found ? found.path : [a, b]));
    setTraced(true);
  };

  const hopScores = result
    ? result.path.slice(0, -1).map((from, i) => {
        const to = result.path[i + 1];
        const edge = analysis.edges.find(
          (e) => (e.a === from && e.b === to) || (e.a === to && e.b === from),
        );
        return edge?.w ?? 0;
      })
    : [];

  return (
    <div className="bridges">
      <p className="hint">{t['bridges.hint']}</p>
      <label className="field">
        <span>{t['bridges.from']}</span>
        <select value={a} onChange={(e) => setA(Number(e.target.value))}>
          {analysis.notes.map((note) => (
            <option key={note.id} value={note.id}>
              {note.id + 1} · {short(note.text, 40)}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t['bridges.to']}</span>
        <select value={b} onChange={(e) => setB(Number(e.target.value))}>
          {analysis.notes.map((note) => (
            <option key={note.id} value={note.id}>
              {note.id + 1} · {short(note.text, 40)}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="primary" onClick={trace} disabled={a === b}>
        {t['bridges.trace']}
      </button>

      {traced && !result && (
        <div className="empty">
          <p className="eyebrow-sm">{t['bridges.noneTitle']}</p>
          <p>{t['bridges.noneBody']}</p>
        </div>
      )}

      {result && (
        <div className="bridge-result">
          <ol className="hops">
            {result.path.map((id, i) => (
              <li key={id}>
                <button type="button" onClick={() => onSelect(id)} className="hop">
                  <span className="num">{id + 1}</span>
                  <span>{short(analysis.notes[id].text, 74)}</span>
                </button>
                {i < hopScores.length && (
                  <span className={`hop-link${hopScores[i] < 0.3 ? ' weak' : ''}`}>
                    <i style={{ width: pct(hopScores[i]) }} />
                    {pct(hopScores[i])}
                  </span>
                )}
              </li>
            ))}
          </ol>
          <p className={`verdict${result.score < 0.3 ? ' weak' : ''}`}>
            {fmt(result.score < 0.3 ? t['bridges.fragile'] : t['bridges.strong'], {
              p: pct(result.score),
            })}
          </p>
        </div>
      )}
      {path && path.length > 0 && (
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setPath(null);
            setResult(null);
            setTraced(false);
          }}
        >
          {t['bridges.clear']}
        </button>
      )}
    </div>
  );
}

function Ask({ analysis, ai }: PanelProps) {
  const { t } = useI18n();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!question.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      setAnswer(await ask(ai, analysis, question));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const suggestions = useMemo(
    () => [analysis.clusters[0]?.label, analysis.tensions[0] ? t['tensions.hint'] : ''].filter(Boolean),
    [analysis, t],
  );

  return (
    <div className="ask">
      <p className="hint">{t['ask.hint']}</p>
      <form onSubmit={submit} className="ask-form">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t['ask.placeholder']}
          aria-label={t['ask.placeholder']}
        />
        <button type="submit" className="primary" disabled={busy || !question.trim()}>
          {busy ? '…' : t['ask.button']}
        </button>
      </form>
      <div className="suggestions">
        {suggestions.map((s) => (
          <button key={s} type="button" className="chip" onClick={() => setQuestion(s!)}>
            {short(s!, 30)}
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}

      {answer && (
        <div className="answer">
          <span className={`tag ${answer.confident ? 'ok' : 'warn'}`}>
            {answer.confident ? t['ask.matched'] : t['ask.low']}
          </span>
          {answer.confident ? (
            <>
              <p>
                {fmt(t['ask.cluster'], {
                  cluster: answer.clusterLabel,
                  n: answer.clusterSize,
                })}
              </p>
              {answer.hasTension && <p>{t['ask.tensionWarn']}</p>}
              <p>{fmt(t['ask.evidence'], { k: answer.evidence.length, n: answer.texts })}</p>
            </>
          ) : (
            <p>{t['ask.noMatch']}</p>
          )}
          <ul className="evidence">
            {answer.evidence.map((e) => (
              <li key={e.index}>
                <span className="score">{pct(e.score)}</span>
                <div>
                  <p>“{e.sentence}”</p>
                  <span className="muted-sm">{fmt(t['ask.note'], { n: e.index + 1 })}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Loose({ analysis, onSelect }: PanelProps) {
  const { t } = useI18n();
  if (analysis.loose.length === 0) {
    return (
      <div className="empty">
        <p className="eyebrow-sm">{t['loose.noneTitle']}</p>
        <p>{t['loose.noneBody']}</p>
      </div>
    );
  }
  return (
    <div>
      <p className="hint">{t['loose.hint']}</p>
      <ul className="loose-list">
        {analysis.loose.map((id) => (
          <li key={id}>
            <button type="button" onClick={() => onSelect(id)}>
              <span className="num">{id + 1}</span>
              <span>{analysis.notes[id].text}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
