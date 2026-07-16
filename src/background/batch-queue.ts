interface BatchEntry<T> {
  sentence: string;
  resolve: (result: T) => void;
}

export class ChunkBatchQueue<T> {
  private entries: BatchEntry<T>[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly processor: (sentences: string[]) => Promise<T[]>,
    private readonly fallback: (sentence: string) => T,
    private readonly delayMs = 50,
    private readonly maxBatchSize = 5,
  ) {}

  add(sentence: string): Promise<T> {
    const promise = new Promise<T>(resolve => {
      this.entries.push({ sentence, resolve });
    });

    if (this.timer) clearTimeout(this.timer);
    if (this.entries.length >= this.maxBatchSize) {
      void this.flush();
    } else {
      this.timer = setTimeout(() => { void this.flush(); }, this.delayMs);
    }

    return promise;
  }

  async flush(): Promise<void> {
    if (this.entries.length === 0) return;

    const entries = this.entries;
    this.entries = [];
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;

    const uniqueSentences = [...new Set(entries.map(entry => entry.sentence))];

    try {
      const results = await this.processor(uniqueSentences);
      const bySentence = new Map<string, T>();
      uniqueSentences.forEach((sentence, index) => {
        const result = results[index];
        if (result !== undefined) bySentence.set(sentence, result);
      });
      for (const entry of entries) {
        entry.resolve(bySentence.get(entry.sentence) ?? this.fallback(entry.sentence));
      }
    } catch {
      for (const entry of entries) entry.resolve(this.fallback(entry.sentence));
    }
  }
}
