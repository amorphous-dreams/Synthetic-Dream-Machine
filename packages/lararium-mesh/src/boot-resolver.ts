/** Required documents follow their source class: private absence refuses, shared absence keeps joining.
 * The pending result retains the same query's later-ready subscription; no elapsed span manufactures a replacement.
 */
import type { AutomergeUrl, DocHandle, Repo } from "@automerge/automerge-repo";
import type { MeshScale } from "./lar-uris.js";

/** Which side of the tideline a required boot doc lives on. */
export type Tideline = "hearth-private" | "mesh-shared";

/**
 * May this `unavailable` be believed yet?
 *
 * A hearth-private doc never crosses the tideline, so the library answering `unavailable` reads as a
 * terminal answer: no peer will ever supply it. That holds for a doc nobody wrote and fails for a doc
 * THIS VESSEL JUST WROTE, because an in-flight local write looks exactly like an absent one at the
 * moment of asking. The writer knows when its write rests, so the caller that reads back its own write
 * hands that event as `settled`, and the first `unavailable` waits for exactly it: the product's own
 * causal event, never a clock. A caller that names no pending write of its own gets the terminal answer
 * at once; absence is ordinary for it. A mesh-shared `unavailable` was never terminal and stays that way:
 * the mesh may still deliver.
 */
export function unavailableVerdict(
  at: { tideline: Tideline; awaitingOwnWrite: boolean },
): "wait" | "terminal" {
  if (at.tideline !== "hearth-private") return "wait";
  return at.awaitingOwnWrite ? "wait" : "terminal";
}

/** The event that this vessel's own pending write has rested: a promise, or a thunk that makes one on first need. */
export type OwnWriteSettled = Promise<unknown> | (() => Promise<unknown>);

/** A shared source still joins; its same query retains later-ready evidence. */
export interface StillJoining {
  readonly stillJoining: true;
  readonly scale: MeshScale;
  readonly label: string;
  readonly url: AutomergeUrl;
  readonly ready: Promise<DocHandle<unknown>>;
}

/** Narrow a resolveBootDoc result to the still-joining signal. */
export function isStillJoining<T>(r: DocHandle<T> | StillJoining): r is StillJoining {
  return (r as Partial<StillJoining>).stillJoining === true;
}

export interface BootFaultVerdict { readonly reason: "doc-unavailable"; readonly message: string }

export function bootFaultVerdict(obs: { reason: "terminal"; label: string; url: string }): BootFaultVerdict {
  return { reason: "doc-unavailable", message: `[boot] ${obs.label} (${obs.url}) — no reachable copy: no peer carries it. `
    + "Read the store first with `lares vessel read vessel`; if absent, restore a known-good carrier to its disk mirror and stand the vessel (`lares vessel stand`): its pour lands it. "
    + "If the store reads damaged, found a fresh root with `lares found root=<fresh-root>`, restore its known-good carriers, and seed it." };
}

// hearth-private resolves to a handle or throws (fail loud — no peer carries it);
// mesh-shared resolves to a handle or a typed StillJoining (never throws on
// absence). The overloads keep existing hearth-private callers on the un-widened
// DocHandle return — only mesh-shared consumers narrow the union.
export function resolveBootDoc<T>(
  repo: Repo, url: AutomergeUrl,
  opts: { tideline: "hearth-private"; label: string; scale?: MeshScale; settled?: OwnWriteSettled },
): Promise<DocHandle<T>>;
export function resolveBootDoc<T>(
  repo: Repo, url: AutomergeUrl,
  opts: { tideline: "mesh-shared"; label: string; scale?: MeshScale; settled?: OwnWriteSettled },
): Promise<DocHandle<T> | StillJoining>;
export async function resolveBootDoc<T>(
  repo: Repo,
  url: AutomergeUrl,
  opts: { tideline: Tideline; label: string; scale?: MeshScale; settled?: OwnWriteSettled },
): Promise<DocHandle<T> | StillJoining> {
  const scale = opts.scale ?? "dreamnet";
  let ready!: (handle: DocHandle<unknown>) => void;
  let fail!: (error: unknown) => void;
  const eventual = new Promise<DocHandle<unknown>>((resolve, reject) => { ready = resolve; fail = reject; });
  void eventual.catch(() => {});
  return new Promise((resolve, reject) => {
    let returned = false;
    let complete = false;
    let waitingWrite = false;
    let off = () => {};
    const finish = (handle: DocHandle<T>): void => {
      if (complete) return;
      complete = true; off(); ready(handle);
      if (!returned) { returned = true; resolve(handle); }
    };
    const refused = (): void => {
      if (complete) return;
      complete = true; off();
      const v = bootFaultVerdict({ reason: "terminal", label: opts.label, url });
      const error = Object.assign(new Error(v.message), { reason: v.reason });
      fail(error); if (!returned) { returned = true; reject(error); }
    };
    const ask = (): void => {
      const q = repo.findWithProgress<T>(url);
      const see = (s: { state: string; handle?: DocHandle<T> }): void => {
        if (complete) return;
        if (s.state === "ready" && s.handle) { finish(s.handle); return; }
        if (s.state !== "unavailable" && s.state !== "failed") return;
        if (s.state === "failed") { refused(); return; }
        if (opts.tideline === "mesh-shared") {
          if (!returned) { returned = true; resolve({ stillJoining: true, scale, label: opts.label, url, ready: eventual }); }
          return;
        }
        if (waitingWrite) return;
        if (!opts.settled) { refused(); return; }
        waitingWrite = true;
        const resting = typeof opts.settled === "function" ? opts.settled() : opts.settled;
        void resting.then(() => {
          if (complete) return;
          off();
          // Own-write completion permits exactly one fresh read; its unavailable answer then carries local absence.
          const next = repo.findWithProgress<T>(url);
          off = next.subscribe(s => { if (s.state === "ready") finish(s.handle); else if (s.state === "unavailable" || s.state === "failed") refused(); });
          void next.whenReady().then(finish, refused);
        }, refused);
      };
      off = q.subscribe(see);
      see(q.peek());
      void q.whenReady().then(finish, () => { see(q.peek()); });
      if (complete) off();
    };
    ask();
  });
}
