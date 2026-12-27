export function loadNode(): Promise<unknown>;
export function restedAddresses(storageDir: string): string[];
export function openedStored(root: string, options?: { readonly node?: unknown; readonly wikiId?: string; readonly hostId?: string }):
  Promise<{ readonly docs: readonly { readonly id: string; readonly doc: unknown }[]; readonly rested: number; readonly released: readonly string[] }>;
export function openedStoredApart(root: string):
  Promise<{ readonly docs: readonly { readonly id: string; readonly doc: unknown }[]; readonly rested: number; readonly released: readonly string[] }>;
