/**
 * delegation-book — the daemon island's pending asks to main, one resolver per request id until main answers.
 *
 * `route` posts a `daemon:delegate-verb` and holds its resolver; `answer` settles it from main's `daemon:verb-result`.
 * An ask the caller gave up on (its AbortSignal aborts) drops its entry and rejects, so a mount main never answers
 * leaves nothing standing for the island's life.
 */
import { mkDaemonDelegateVerb, type DaemonMsg_DelegateVerb } from "@lararium/mesh/island-protocol";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";

type Post = (msg: ReturnType<typeof mkDaemonDelegateVerb>) => void;

/** What rides beside a delegated verb and never in its args: the asker's hand, the grant a wiki's own island serves under, and whose standing ask it serves. */
export type Beside = Pick<DaemonMsg_DelegateVerb, "asker" | "grant" | "servesFor">;

export interface DelegationBook {
  /** Post the verb to main and wait for its answer; an abort of `signal` drops the entry and rejects. */
  route(invocation: Verb, signal?: AbortSignal, beside?: Beside): Promise<Record<string, unknown>>;
  /** Settle the ask `requestId` from main's answer; false when no such ask stands (answered, abandoned or unknown). */
  answer(requestId: string, answer: { readonly error?: string; readonly refusal?: string; readonly result?: Record<string, unknown> }): boolean;
  /** How many asks stand unanswered. */
  size(): number;
}

export function makeDelegationBook(post: Post): DelegationBook {
  const pending = new Map<string, {
    resolve: (result: Record<string, unknown>) => void;
    reject:  (err: Error) => void;
  }>();
  return {
    route(invocation, signal, beside) {
      return new Promise((resolve, reject) => {
        const id = invocation.requestId;
        if (signal?.aborted) { reject(new Error(`delegation abandoned before it posted: ${invocation.action}`)); return; }
        // One id holds one resolver: a second ask beside a standing one would leave the first waiting on nothing.
        if (pending.has(id)) { reject(new VerbRefusal("delegation-standing", `delegation-standing: ${invocation.action} asks the house while another ask of this same call (${id}) still waits; ask them one after the other`)); return; }
        // One call may ask under its one id again once its first ask answered, as a watch does when its wiki moves. So each ask takes
        // its own leaving with it: a leaving that outlived its answer would drop the next ask's entry, and nobody could end that one.
        const leave = (): void => { if (pending.delete(id)) reject(new Error(`delegation abandoned: ${invocation.action} (${id})`)); };
        const settles = <T>(then: (value: T) => void) => (value: T): void => { signal?.removeEventListener("abort", leave); then(value); };
        pending.set(id, { resolve: settles(resolve), reject: settles(reject) });
        signal?.addEventListener("abort", leave, { once: true });
        try { post(mkDaemonDelegateVerb({
          requestId:   id,
          verb:        invocation.action,
          args:        invocation.args as Record<string, unknown>,
          requestedBy: invocation.requestedBy,
          ...(invocation.targets?.length ? { targets: [...invocation.targets] } : {}),
          ...(invocation.batchMode       ? { batchMode: String(invocation.batchMode) } : {}),
          ...beside,
        })); } catch (error) { pending.delete(id); settles(reject)(error instanceof Error ? error : new Error(String(error))); }   // a post that throws leaves no entry
      });
    },
    answer(requestId, answer) {
      const entry = pending.get(requestId);
      if (!entry) return false;
      pending.delete(requestId);
      // A refusal by name crosses whole, so the island's outcome reads its reason (`dispatchVerb`).
      if (answer.error) entry.reject(answer.refusal !== undefined ? new VerbRefusal(answer.refusal, answer.error) : new Error(answer.error));
      else              entry.resolve(answer.result ?? {});
      return true;
    },
    size: () => pending.size,
  };
}
