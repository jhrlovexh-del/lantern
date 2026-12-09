export type NliScore = {
  entailment: number;
  neutral: number;
  contradiction: number;
  /** The stronger of the two reading directions. */
  contradictionMax: number;
};

type Channel = 'embed' | 'nli';

type Pending = {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  channel: Channel;
  onProgress?: (done: number, total: number) => void;
};

/**
 * Two workers, not one. Each model gets its own WebAssembly heap, so a large
 * NLI graph can be created even after the embedder has grown its own heap, and
 * the embedder can be terminated before the NLI model loads.
 */
export class LocalAI {
  private workers: Partial<Record<Channel, Worker>> = {};
  private seq = 0;
  private pending = new Map<number, Pending>();

  onProgress?: (message: Record<string, unknown>) => void;

  private ensure(channel: Channel): Worker {
    const existing = this.workers[channel];
    if (existing) return existing;

    const worker = new Worker(new URL('../worker/ai.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent) => {
      const message = event.data as Record<string, unknown>;
      if (message.type === 'progress') {
        this.onProgress?.(message);
        return;
      }
      if (message.type === 'pairProgress') {
        const pending = this.pending.get(message.id as number);
        pending?.onProgress?.(message.done as number, message.total as number);
        return;
      }
      const id = message.id as number;
      const pending = this.pending.get(id);
      if (!pending) return;
      this.pending.delete(id);
      if (message.type === 'error') pending.reject(new Error(String(message.message)));
      else pending.resolve(message.vectors ?? message.scores ?? message.words);
    };
    worker.onerror = (event) => {
      const error = new Error(event.message || 'The on-device model worker crashed.');
      for (const [id, pending] of this.pending) {
        if (pending.channel !== channel) continue;
        this.pending.delete(id);
        pending.reject(error);
      }
    };
    this.workers[channel] = worker;
    return worker;
  }

  private send<T>(
    channel: Channel,
    payload: Record<string, unknown>,
    onPair?: Pending['onProgress'],
  ): Promise<T> {
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
        channel,
        onProgress: onPair,
      });
      this.ensure(channel).postMessage({ ...payload, id });
    });
  }

  embed(texts: string[]): Promise<number[][]> {
    return this.send<number[][]>('embed', { type: 'embed', texts });
  }

  /** Word pieces from the embedding tokenizer, used for cluster labels. */
  segment(texts: string[]): Promise<string[][]> {
    return this.send<string[][]>('embed', { type: 'segment', texts });
  }

  /** Load the NLI model in its own worker before the embedder starts. */
  warmNli(): Promise<void> {
    return this.send<void>('nli', { type: 'warm' });
  }

  nli(pairs: [string, string][], onPair?: Pending['onProgress']): Promise<NliScore[]> {
    return this.send<NliScore[]>('nli', { type: 'nli', pairs }, onPair);
  }

  /**
   * Free the whole embedding heap. Ask creates a new embed worker on demand,
   * so a question still works after the NLI model has taken its memory.
   */
  releaseEmbed(): Promise<void> {
    const worker = this.workers.embed;
    this.workers.embed = undefined;
    worker?.terminate();
    for (const [id, pending] of this.pending) {
      if (pending.channel !== 'embed') continue;
      this.pending.delete(id);
      pending.reject(new Error('The embedding worker was released.'));
    }
    return Promise.resolve();
  }

  dispose() {
    for (const worker of Object.values(this.workers)) worker?.terminate();
    this.workers = {};
    this.pending.clear();
  }
}
