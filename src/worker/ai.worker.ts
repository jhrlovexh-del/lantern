/// <reference lib="webworker" />
import {
  AutoModelForSequenceClassification,
  AutoTokenizer,
  env,
  pipeline,
} from '@huggingface/transformers';

// One set of models for both languages, so a notebook can mix Chinese and English.
const EMBED_MODEL = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const NLI_MODEL = 'Xenova/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7';

// Everything is served from /models inside this app: no CDN, no API key, no upload.
// A single thread keeps one WebAssembly heap and needs less memory, which lets
// the larger NLI graph load on machines with little free RAM.
if (env.backends.onnx.wasm) env.backends.onnx.wasm.numThreads = 1;
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = '/models/';
env.useBrowserCache = false;

type Embedder = (
  texts: string[],
  options: Record<string, unknown>,
) => Promise<{ tolist: () => number[][] }>;
type Tokenizer = ((text: string, options: Record<string, unknown>) => unknown) & {
  tokenize: (text: string) => string[];
};
type Classifier = (inputs: unknown) => Promise<{ logits: { data: Float32Array } }>;

type EmbedRequest = { id: number; type: 'embed'; texts: string[] };
type NliRequest = { id: number; type: 'nli'; pairs: [string, string][] };
type ReleaseRequest = { id: number; type: 'release' };
type WarmRequest = { id: number; type: 'warm' };
type SegmentRequest = { id: number; type: 'segment'; texts: string[] };
type Request = EmbedRequest | NliRequest | ReleaseRequest | WarmRequest | SegmentRequest;

const ctx = self as unknown as {
  postMessage: (message: unknown) => void;
  onmessage: ((event: MessageEvent<Request>) => void) | null;
};

let extractorPromise: Promise<Embedder> | null = null;
let tokenizerPromise: Promise<Tokenizer> | null = null;
let nliPromise: Promise<{ tokenizer: Tokenizer; model: Classifier }> | null = null;

function post(message: unknown) {
  ctx.postMessage(message);
}

type HfProgress = { status?: string; file?: string; progress?: number };

function progressCallback(phase: 'embed' | 'nli') {
  return (p: HfProgress) => {
    if (!p || p.status === 'done' || p.status === 'ready') return;
    post({
      type: 'progress',
      phase,
      ratio: typeof p.progress === 'number' ? p.progress / 100 : undefined,
      detail: p.file ? p.file.replace(/^.*\//, '') : undefined,
    });
  };
}

async function getExtractor(): Promise<Embedder> {
  if (!extractorPromise) {
    extractorPromise = pipeline('feature-extraction', EMBED_MODEL, {
      dtype: 'q8',
      progress_callback: progressCallback('embed'),
    }) as unknown as Promise<Embedder>;
  }
  return extractorPromise;
}

// The embedding model is not needed once the vectors exist. Freeing it keeps
// enough room for the larger NLI graph in WebAssembly memory.
async function releaseExtractor() {
  if (!extractorPromise) return;
  const extractor = await extractorPromise.catch(() => null);
  extractorPromise = null;
  const disposable = extractor as unknown as { dispose?: () => Promise<void> } | null;
  await disposable?.dispose?.().catch(() => undefined);
}

// The embedding tokenizer splits Chinese into real word pieces. Cluster labels
// use them instead of raw n-grams, which often cross a word boundary.
async function getTokenizer(): Promise<Tokenizer> {
  if (!tokenizerPromise) {
    tokenizerPromise = AutoTokenizer.from_pretrained(EMBED_MODEL) as unknown as Promise<Tokenizer>;
  }
  return tokenizerPromise;
}

async function getNli() {
  if (!nliPromise) {
    nliPromise = (async () => {
      const progress_callback = progressCallback('nli');
      const tokenizer = (await AutoTokenizer.from_pretrained(NLI_MODEL, {
        progress_callback,
      })) as unknown as Tokenizer;
      const model = (await AutoModelForSequenceClassification.from_pretrained(NLI_MODEL, {
        dtype: 'q8',
        progress_callback,
      })) as unknown as Classifier;
      return { tokenizer, model };
    })();
  }
  return nliPromise;
}

async function handle(request: Request) {
  const { id } = request;

  if (request.type === 'embed') {
    const extractor = await getExtractor();
    const tensor = await extractor(request.texts, { pooling: 'mean', normalize: true });
    post({ id, type: 'result', vectors: tensor.tolist() });
    return;
  }

  if (request.type === 'segment') {
    const tokenizer = await getTokenizer();
    post({ id, type: 'result', words: request.texts.map((text) => tokenizer.tokenize(text)) });
    return;
  }

  if (request.type === 'warm') {
    // Create the big NLI session on a fresh WebAssembly heap. If it is created
    // after the embedder has grown the heap, allocation can fail.
    await getNli();
    post({ id, type: 'result', scores: [] });
    return;
  }

  if (request.type === 'release') {
    await releaseExtractor();
    post({ id, type: 'result', scores: [] });
    return;
  }

  const { tokenizer, model } = await getNli();
  const scores: {
    entailment: number;
    neutral: number;
    contradiction: number;
    contradictionMax: number;
  }[] = [];

  for (let i = 0; i < request.pairs.length; i++) {
    const [a, b] = request.pairs[i];
    // A one-way NLI read is easily fooled by shared vocabulary, so we ask the
    // model both ways and keep the weaker contradiction score.
    const forward = await classify(tokenizer, model, a, b);
    const backward = await classify(tokenizer, model, b, a);
    scores.push({
      entailment: Math.max(forward.entailment, backward.entailment),
      neutral: Math.max(forward.neutral, backward.neutral),
      contradiction: Math.min(forward.contradiction, backward.contradiction),
      contradictionMax: Math.max(forward.contradiction, backward.contradiction),
    });
    post({ type: 'pairProgress', id, done: i + 1, total: request.pairs.length });
  }

  post({ id, type: 'result', scores });
}

async function classify(
  tokenizer: Tokenizer,
  model: Classifier,
  premise: string,
  hypothesis: string,
) {
  const inputs = tokenizer(premise, {
    text_pair: hypothesis,
    padding: true,
    truncation: true,
    max_length: 256,
  });
  const output = await model(inputs);
  const probs = softmax(Array.from(output.logits.data));
  // config.json: 0=entailment, 1=neutral, 2=contradiction
  return {
    entailment: probs[0] ?? 0,
    neutral: probs[1] ?? 0,
    contradiction: probs[2] ?? 0,
  };
}

function softmax(values: number[]): number[] {
  const max = Math.max(...values);
  const exps = values.map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((v) => v / sum);
}

ctx.onmessage = async (event: MessageEvent<Request>) => {
  const request = event.data;
  try {
    await handle(request);
  } catch (error) {
    post({
      id: request.id,
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};

post({ type: 'boot' });
