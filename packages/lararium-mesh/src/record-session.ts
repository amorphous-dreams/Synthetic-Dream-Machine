/** record-session — a queue between whatever brings a document's records and the one Repo that reads them. */
import type { DocumentEvent, DocumentSession } from "./document-backend.js";

/** One reader of a document's records, in the order they came. */
export class RecordSession implements DocumentSession {
  #queue: DocumentEvent[] = [];
  #wake: (() => void) | null = null;
  #ended = false;
  constructor(private readonly left: (session: RecordSession) => void) {}
  push(event: DocumentEvent): void { if (!this.#ended) { this.#queue.push(event); this.#wake?.(); } }
  end(last?: DocumentEvent): void {
    if (this.#ended) return;
    this.#queue = last ? [last] : [];
    this.#ended = true;
    this.left(this);
    this.#wake?.();
  }
  readonly events: AsyncIterable<DocumentEvent> = {
    [Symbol.asyncIterator]: () => ({
      next: async () => {
        while (this.#queue.length === 0 && !this.#ended) await new Promise<void>((wake) => { this.#wake = wake; });
        this.#wake = null;
        const value = this.#queue.shift();
        return value === undefined ? { done: true, value: undefined } : { done: false, value };
      },
      return: async () => { this.end(); return { done: true, value: undefined }; },
    }),
  };
  async close(): Promise<void> { this.end(); }
}
