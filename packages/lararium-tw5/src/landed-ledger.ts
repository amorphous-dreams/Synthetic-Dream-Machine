export interface LandedEntry {
  /** Explicit null means the last wave left no tiddler at this title. */
  readonly tiddler: unknown | null;
  readonly bag?: string;
  readonly heads?: readonly string[];
}

/** Volatile per-title account of the value each wave left in one wiki. */
export class LandedLedger {
  private readonly entries = new Map<string, LandedEntry>();

  landedOf(title: string): LandedEntry | undefined { return this.entries.get(title); }

  /** The bag the copy that shows landed from; undefined where no wave left one here. */
  bagOf(title: string): string | undefined { const entry = this.entries.get(title); return entry?.tiddler ? entry.bag : undefined; }

  set(title: string, entry: LandedEntry): void { this.entries.set(title, entry); }
  clear(): void { this.entries.clear(); }
}

/** TiddlyWiki's own equality, over every field. */
export function same(a: unknown | null | undefined, b: unknown | null | undefined): boolean {
  if (a == null || b == null) return a == null && b == null;
  if (a === b) return true;
  const equal = (a as { isEqual?: (other: unknown) => boolean }).isEqual;
  return typeof equal === "function" && equal.call(a, b);
}
