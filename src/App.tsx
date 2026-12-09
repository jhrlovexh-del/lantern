import { useEffect, useRef, useState } from 'react';
import { analyze, AnalysisError } from './lib/analyze';
import { LocalAI } from './lib/engine';
import { SAMPLES } from './lib/samples';
import type { Analysis, Progress } from './lib/types';
import { fmt, useI18n } from './lib/i18n';
import { Constellation } from './components/Constellation';
import { Notebook, NoteDetail, SidePanel, type Tab } from './components/Panels';

type Phase = 'intro' | 'working' | 'ready' | 'error';

/** Approximate size of the two bundled q8 models. */
const MODEL_MB = 486;

export default function App() {
  const { lang, t, setLang } = useI18n();
  const [phase, setPhase] = useState<Phase>('intro');
  const [raw, setRaw] = useState('');
  const [progress, setProgress] = useState<Progress>({ stage: '', detail: '' });
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<Set<number>>(new Set());
  const [path, setPath] = useState<number[] | null>(null);
  const [tab, setTab] = useState<Tab>('tensions');

  const aiRef = useRef<LocalAI | null>(null);
  const getAI = () => {
    if (!aiRef.current) aiRef.current = new LocalAI();
    return aiRef.current;
  };
  useEffect(() => () => aiRef.current?.dispose(), []);

  const run = async (text: string) => {
    setRaw(text);
    setError('');
    setPhase('working');
    setProgress({ stage: t['work.waking'], detail: t['work.wakingDetail'] });
    try {
      const result = await analyze(getAI(), text, t, setProgress);
      setAnalysis(result);
      setSelected(result.tensions[0]?.a ?? 0);
      setTab(result.tensions.length > 0 ? 'tensions' : 'ask');
      setHighlight(new Set());
      setPath(null);
      setPhase('ready');
    } catch (err) {
      if (err instanceof AnalysisError) {
        setError(fmt(t['error.tooFew'], { n: err.count }));
        setPhase('intro');
        return;
      }
      setError(fmt(t['error.unknown'], { msg: err instanceof Error ? err.message : String(err) }));
      setPhase('error');
    }
  };

  const reset = () => {
    setPhase('intro');
    setAnalysis(null);
    setSelected(null);
    setHighlight(new Set());
    setPath(null);
    setError('');
    setRaw('');
  };

  const select = (id: number) => setSelected(id);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setRaw(await file.text());
  };

  if (phase === 'intro' || phase === 'error') {
    return (
      <div className="shell">
        <TopBar onReset={null} onLang={() => setLang(lang === 'zh' ? 'en' : 'zh')} />
        <main className="intro">
          <p className="eyebrow">{t['intro.eyebrow']}</p>
          <h1>
            {t['intro.h1a']}
            <br />
            {t['intro.h1b']}
            <br />
            <em>{t['intro.h1c']}</em>
          </h1>
          <p className="lede">{t['intro.lede']}</p>

          <div className="composer">
            <label className="sr-only" htmlFor="notebook-input">
              {t['nb.title']}
            </label>
            <textarea
              id="notebook-input"
              value={raw}
              onChange={(event) => setRaw(event.target.value)}
              placeholder={t['intro.placeholder']}
              spellCheck={false}
            />
            <div className="composer-foot">
              <label className="file-btn">
                {t['intro.file']}
                <input
                  type="file"
                  accept=".txt,.md,.markdown,text/plain"
                  onChange={(event) => onFile(event.target.files?.[0])}
                />
              </label>
              <span className="muted-sm">{t['intro.hint']}</span>
              <button
                type="button"
                className="primary"
                onClick={() => run(raw)}
                disabled={!raw.trim()}
              >
                {t['intro.analyze']}
              </button>
            </div>
          </div>

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}

          <div className="samples">
            <p className="eyebrow-sm">{t['intro.samples']}</p>
            <div className="sample-row">
              {SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  className="sample-chip"
                  onClick={() => run(sample.text[lang])}
                >
                  {sample.title[lang]}
                </button>
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (phase === 'working' || !analysis) {
    return (
      <div className="shell">
        <TopBar onReset={null} onLang={() => setLang(lang === 'zh' ? 'en' : 'zh')} />
        <main className="working" role="status" aria-live="polite">
          <div className="orb" aria-hidden>
            <span />
          </div>
          <h1>{progress.stage}</h1>
          <p className="muted">{progress.detail}</p>
          <div className="progress">
            <i style={{ width: `${Math.round((progress.ratio ?? 0.04) * 100)}%` }} />
          </div>
          <p className="muted-sm">{fmt(t['work.firstRun'], { mb: MODEL_MB })}</p>
          {error && <p className="error">{error}</p>}
        </main>
      </div>
    );
  }

  const tensionCount = analysis.stats.tensions;
  const looseCount = analysis.loose.length;

  return (
    <div className="shell app-shell">
      <TopBar
        onReset={reset}
        onLang={() => setLang(lang === 'zh' ? 'en' : 'zh')}
        stats={[
          [t['stats.notes'], analysis.stats.notes],
          [t['stats.themes'], analysis.stats.clusters],
          [t['stats.tensions'], analysis.stats.tensions],
          [t['stats.time'], `${(analysis.stats.ms / 1000).toFixed(1)}s`],
        ]}
      />

      <main className="workspace">
        <Notebook analysis={analysis} selected={selected} onSelect={select} />

        <section className="stage" aria-label={t['graph.labels']}>
          <Constellation
            analysis={analysis}
            selected={selected}
            highlight={highlight}
            path={path}
            onSelect={select}
          />
          <div className="reading">
            <span className="eyebrow-sm">{t['graph.kicker']}</span>
            <p>
              {fmt(t['reading.settle'], { n: analysis.stats.notes, k: analysis.stats.clusters })}
              {tensionCount > 0
                ? fmt(
                    tensionCount === 1 ? t['reading.tensionOne'] : t['reading.tensionMany'],
                    { n: tensionCount },
                  )
                : t['reading.none']}
              {looseCount > 0
                ? fmt(looseCount === 1 ? t['reading.looseOne'] : t['reading.looseMany'], {
                    n: looseCount,
                  })
                : ''}
            </p>
          </div>

          {selected !== null && (
            <div className="detail-card">
              <NoteDetail
                analysis={analysis}
                id={selected}
                onSelect={select}
                onClose={() => setSelected(null)}
              />
            </div>
          )}
        </section>

        <SidePanel
          analysis={analysis}
          ai={getAI()}
          selected={selected}
          onSelect={select}
          highlight={highlight}
          setHighlight={setHighlight}
          path={path}
          setPath={setPath}
          tab={tab}
          setTab={setTab}
        />
      </main>

      {analysis.warnings?.length ? <p className="warning-bar">{analysis.warnings.join(' · ')}</p> : null}
    </div>
  );
}

function TopBar({
  onReset,
  onLang,
  stats,
}: {
  onReset: (() => void) | null;
  onLang: () => void;
  stats?: [string, string | number][];
}) {
  const { t } = useI18n();
  return (
    <header className="topbar">
      <div className="brand">
        <span className="mark" aria-hidden />
        <span className="wordmark">Lantern</span>
        <span className="tagline">{t['app.tagline']}</span>
      </div>
      <div className="topbar-right">
        {stats?.map(([label, value]) => (
          <span key={label} className="stat">
            <b>{value}</b> {label}
          </span>
        ))}
        <span className="device-pill">
          <i aria-hidden /> {t['app.onDevice']}
        </span>
        <button type="button" className="ghost lang" onClick={onLang}>
          {t['app.lang']}
        </button>
        {onReset && (
          <button type="button" className="ghost" onClick={onReset}>
            {t['app.newNotebook']}
          </button>
        )}
      </div>
    </header>
  );
}
