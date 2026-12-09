import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type Lang = 'zh' | 'en';

const zh = {
  'app.tagline': '把笔记举到光下',
  'app.onDevice': '本地运行',
  'app.newNotebook': '新建笔记本',
  'app.lang': 'EN',

  'stats.notes': '条笔记',
  'stats.themes': '个主题',
  'graph.kicker': '语义星图',
  'stats.tensions': '组矛盾',
  'stats.time': '用时',

  'intro.eyebrow': 'AI OpenBuild 2026 · 全部在本地',
  'intro.h1a': '你的笔记在互相矛盾。',
  'intro.h1b': '而你自己没发现。',
  'intro.h1c': 'Lantern 把光打在那里。',
  'intro.lede':
    '粘贴一本笔记。语言模型就在这个浏览器标签页里读完它：铺成一张语义星图，找出彼此打架的笔记，再画出两个念头之间最站得住脚的那条路。不上传，不需要 API Key。',
  'intro.placeholder':
    '一行一个想法。例如：\n\n远程办公让团队更专注、更快。\n远程办公让团队变慢，上下文总在会议之间丢失。\n用户说快速记录是最好用的功能。\n数据显示大部分新用户在快速记录里流失。',
  'intro.file': '导入 .md / .txt',
  'intro.hint': '一行一个想法效果最好 · 4–120 条',
  'intro.analyze': '开始分析',
  'intro.samples': '手边没有笔记？试试这些',
  'intro.how': '它怎么工作',
  'intro.p1t': '先在本地读完',
  'intro.p1b':
    'MiniLM 多语言模型把每条笔记压成 384 维向量；mDeBERTa 再逐对判断：蕴含、中立，还是矛盾。',
  'intro.p2t': '找出摩擦',
  'intro.p2b':
    '只检查本来就在聊同一件事的笔记。两个阅读方向都要倾向矛盾，而且至少一方相当确信，才会报告。',
  'intro.p3t': '只属于你',
  'intro.p3b': '没有服务器、没有账号、没有上传。权重随页面一起发，关掉标签页，一切都消失。',

  'work.waking': '正在唤醒模型',
  'work.wakingDetail': '全部在这个标签页里运行',
  'work.firstRun':
    '首次运行会从本页加载约 {mb} MB 模型权重，之后由浏览器缓存；再分析立刻开始，并可离线使用。',

  'stage.reading': '正在读你的笔记',
  'stage.readingDetail': '加载本地向量模型',
  'stage.download': '正在加载 {file} · 仅首次',
  'stage.shape': '正在看清你的思路形状',
  'stage.shapeDetail': '{n} 条笔记 · 384 维向量',
  'stage.tension': '正在寻找张力',
  'stage.tensionDetail': '用本地 NLI 模型逐对阅读 {n} 组最接近的笔记',
  'stage.model': '正在加载矛盾判断模型 · 仅首次',
  'stage.pair': '第 {done} / {total} 对',
  'stage.drawing': '快好了',
  'stage.drawingDetail': '正在画这张星图',

  'error.tooFew': '我只找到 {n} 条笔记。至少需要 4 条独立的念头——一行一条，或一段一条。',
  'error.unknown': '出了点问题：{msg}',

  'nb.title': '笔记本',
  'nb.filter': '筛选笔记…',
  'nb.none': '没有包含「{q}」的笔记。',

  'note.title': '第 {n} 条笔记',
  'note.tension': '矛盾 {p}',
  'note.contradicts': '它和第 {m} 条笔记矛盾：',
  'note.nearest': '最近的念头',
  'note.close': '关闭这条笔记',

  'tab.tensions': '矛盾',
  'tab.bridges': '连线',
  'tab.ask': '提问',
  'tab.loose': '孤岛',

  'tensions.hint': '说的是同一件事、却互相打架的笔记对。',
  'tensions.noneTitle': '没有一对超过矛盾阈值',
  'tensions.noneChecked':
    '模型读了最接近的 {n} 组笔记，没有任何一对让它足够确信是矛盾。这是一个结论，不是失败。',
  'tensions.noneUnchecked': '没有语义足够接近的笔记对可供检查。',
  'tensions.threshold':
    '判定：正反两个方向读，较弱一方 ≥ 25%，较强一方 ≥ 50%，且高于蕴含。反讽、从句里的否定、超过 256 token 的长笔记，都可能被漏掉。',
  'tensions.tag': '{p} 矛盾',
  'tensions.match': '主题相近 {p}',

  'bridges.hint':
    '选两个念头。Lantern 用“最宽路径”找出它们之间最强的意义链条——一条模糊的连线撑不起整条论证。',
  'bridges.from': '从',
  'bridges.to': '到',
  'bridges.trace': '找出这条线',
  'bridges.noneTitle': '连不起来',
  'bridges.noneBody':
    '这两条笔记在这本笔记本里没有任何意义链条。诚实的读法是：那个能把它们连起来的想法，你还没写下来。',
  'bridges.fragile': '这条线很脆：最弱的一环只有 {p} 相似。把它当作猜测。',
  'bridges.strong': '这条线站得住：每一环都至少有 {p} 相似。',
  'bridges.clear': '清除这条线',

  'ask.hint': '按意思搜索你的笔记本。答案全部引用你自己写的原句——不生成，所以不会编造。',
  'ask.placeholder': '我关于定价到底得出了什么结论？',
  'ask.button': '提问',
  'ask.matched': '找到依据',
  'ask.low': '置信度低',
  'ask.noMatch':
    '笔记本里没有足够接近的内容能回答这个问题。下面是最近的几条——只能算线索，不是答案。',
  'ask.cluster': '最接近的一条在「{cluster}」这个主题里，共 {n} 条笔记。',
  'ask.tensionWarn': '注意：其中一条正处在一个未解决的矛盾里——你的笔记在别处说了相反的话。',
  'ask.evidence': '引用了 {k} / {n} 条笔记。每一句都是你写的，没有生成任何内容。',
  'ask.note': '第 {n} 条',

  'loose.hint':
    '没有任何相近邻居的笔记。这些是你还没接到任何东西上的念头——下一个想法的原料。',
  'loose.noneTitle': '每条笔记都连上了',
  'loose.noneBody': '在当前阈值下没有孤立笔记。这本笔记本没有明显的断头。',

  'graph.labels': '标签',
  'graph.recentre': '回到中心',
  'graph.hint': '滚轮缩放 · 拖动平移 · 点击笔记',
  'graph.aria': '{n} 条笔记、{k} 个主题的语义地图。所有笔记也列在左侧笔记本里。',

  'reading.settle': '{n} 条笔记落成 {k} 个主题。',
  'reading.tensionOne': '{n} 组笔记在互相打架。',
  'reading.tensionMany': '{n} 组笔记在互相打架。',
  'reading.none': '没有任何一对超过矛盾阈值。',
  'reading.looseOne': '{n} 个念头还独自站着。',
  'reading.looseMany': '{n} 个念头还独自站着。',
};

export type Copy = typeof zh;

const en: Copy = {
  'app.tagline': 'notes, held up to the light',
  'app.onDevice': 'on-device',
  'app.newNotebook': 'New notebook',
  'app.lang': '中文',

  'stats.notes': 'notes',
  'stats.themes': 'themes',
  'graph.kicker': 'Semantic map',
  'stats.tensions': 'tensions',
  'stats.time': 'time',

  'intro.eyebrow': 'AI OpenBuild 2026 · on-device',
  'intro.h1a': 'Your notes disagree',
  'intro.h1b': 'with each other.',
  'intro.h1c': 'Lantern shows you where.',
  'intro.lede':
    'Paste a notebook. A language model reads it inside this browser tab: it maps the themes, finds pairs of notes that contradict each other, and traces the chain of meaning between ideas. Nothing is uploaded. There is no API key.',
  'intro.placeholder':
    'One idea per line. For example:\n\nRemote work has made the team faster.\nRemote work has slowed the team down.\nUsers love quick capture.\nAnalytics show users abandon quick capture.',
  'intro.file': 'Load .md / .txt',
  'intro.hint': 'one idea per line works best · 4–120 notes',
  'intro.analyze': 'Analyse notebook',
  'intro.samples': 'No notebook handy? Try one',
  'intro.how': 'How it works',
  'intro.p1t': 'Read locally',
  'intro.p1b':
    'A multilingual MiniLM turns every note into a 384-dimensional vector. mDeBERTa then reads the closest pairs and scores entailment, neutrality and contradiction.',
  'intro.p2t': 'Find the friction',
  'intro.p2b':
    'Only notes that already share a topic are checked. Both reading directions must lean toward conflict, and one must be fairly sure.',
  'intro.p3t': 'Stay yours',
  'intro.p3b':
    'No server, no account, no upload. The weights ship with this page and the analysis disappears when the tab closes.',

  'work.waking': 'Waking the models',
  'work.wakingDetail': 'everything runs in this browser tab',
  'work.firstRun':
    'The first run loads about {mb} MB of model weights from this app, then caches them in the browser. Later analyses start instantly and work offline.',

  'stage.reading': 'Reading your notes',
  'stage.readingDetail': 'Loading the on-device embedding model',
  'stage.download': 'Loading {file} · first run only',
  'stage.shape': 'Finding the shape of your thinking',
  'stage.shapeDetail': '{n} notes · 384-dimensional embeddings',
  'stage.tension': 'Looking for tension',
  'stage.tensionDetail': 'Reading {n} close pairs with an on-device NLI model',
  'stage.model': 'Loading the contradiction model · first run only',
  'stage.pair': 'pair {done} of {total}',
  'stage.drawing': 'Almost there',
  'stage.drawingDetail': 'Drawing the constellation',

  'error.tooFew':
    'I found {n} notes. Add at least 4 separate thoughts — one per line or paragraph.',
  'error.unknown': 'Something went wrong: {msg}',

  'nb.title': 'Notebook',
  'nb.filter': 'Filter notes…',
  'nb.none': 'No note contains “{q}”.',

  'note.title': 'Note {n}',
  'note.tension': 'Tension {p}',
  'note.contradicts': 'This note contradicts note {m}:',
  'note.nearest': 'Nearest thoughts',
  'note.close': 'Close this note',

  'tab.tensions': 'Tensions',
  'tab.bridges': 'Bridges',
  'tab.ask': 'Ask',
  'tab.loose': 'Loose',

  'tensions.hint': 'Pairs of notes that are about the same thing — and disagree.',
  'tensions.noneTitle': 'No contradiction passed the threshold',
  'tensions.noneChecked':
    'The model read {n} of the closest note pairs and found no pair it was confident contradicts. That is a finding, not a failure.',
  'tensions.noneUnchecked': 'No pairs were close enough in meaning to check.',
  'tensions.threshold':
    'Rule: read in both directions, the weaker ≥ 25% and the stronger ≥ 50%, and both above entailment. Irony, negation inside a clause, or notes longer than 256 tokens can slip past it.',
  'tensions.tag': '{p} contradiction',
  'tensions.match': 'topic match {p}',

  'bridges.hint':
    'Pick two ideas. Lantern finds the strongest chain of meaning between them using a widest-path search, so one vague link cannot carry the argument.',
  'bridges.from': 'From',
  'bridges.to': 'To',
  'bridges.trace': 'Trace the bridge',
  'bridges.noneTitle': 'No bridge exists',
  'bridges.noneBody':
    'These notes share no chain of meaning in this notebook. The honest reading: the idea that connects them has not been written yet.',
  'bridges.fragile': 'Fragile bridge: the weakest link is only {p} similar. Treat this as a guess.',
  'bridges.strong': 'Strong bridge: every link is at least {p} similar.',
  'bridges.clear': 'Clear the bridge',

  'ask.hint':
    'Search your notebook by meaning. Answers are quoted from your own notes — never generated, so they cannot be invented.',
  'ask.placeholder': 'What did I conclude about pricing?',
  'ask.button': 'Ask',
  'ask.matched': 'matched',
  'ask.low': 'low confidence',
  'ask.noMatch':
    'Nothing in this notebook is close enough to answer that. The nearest notes are below — hints, not an answer.',
  'ask.cluster': 'Your closest note sits in “{cluster}”, a theme of {n} notes.',
  'ask.tensionWarn':
    'Careful: one of these notes is part of an unresolved tension — your notebook says the opposite elsewhere.',
  'ask.evidence': 'Answered from {k} of {n} notes. Every quote is yours; nothing was generated.',
  'ask.note': 'note {n}',

  'loose.hint':
    'Notes with no close neighbour. These are the thoughts you have not connected to anything else — the raw material for the next idea.',
  'loose.noneTitle': 'Every note is connected',
  'loose.noneBody': 'No note is isolated at the current threshold. Your notebook has no obvious open ends.',

  'graph.labels': 'Labels',
  'graph.recentre': 'Recentre',
  'graph.hint': 'scroll to zoom · drag to pan · click a note',
  'graph.aria':
    'Semantic map of {n} notes in {k} themes. All notes are also listed in the notebook panel.',

  'reading.settle': '{n} notes settle into {k} themes.',
  'reading.tensionOne': ' {n} pair disagrees with itself.',
  'reading.tensionMany': ' {n} pairs disagree with themselves.',
  'reading.none': ' Nothing contradicts above the threshold.',
  'reading.looseOne': ' {n} thought stands alone.',
  'reading.looseMany': ' {n} thoughts stand alone.',
};

const DICTS: Record<Lang, Copy> = { zh, en };

export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

type I18nValue = { lang: Lang; t: Copy; setLang: (lang: Lang) => void };

const I18nContext = createContext<I18nValue>({
  lang: 'zh',
  t: zh,
  setLang: () => undefined,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('lantern.lang') : null;
    return stored === 'en' || stored === 'zh' ? stored : 'en';
  });

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    try {
      localStorage.setItem('lantern.lang', lang);
    } catch {
      /* private mode: the toggle still works for this session */
    }
  }, [lang]);

  const value = useMemo(() => ({ lang, t: DICTS[lang], setLang }), [lang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
