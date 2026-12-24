/** hand-store-refused: the one refusal the hand's store speaks, by code. A reader of git trees throws it and signs nothing. */
export class HandStoreRefused extends Error {
  override name = "HandStoreRefused";
  constructor(public code: string, detail: string) { super(`${code}: ${detail}`); }
}
