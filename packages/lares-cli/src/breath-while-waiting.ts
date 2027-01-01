/**
 * breath-while-waiting — a terminal that waits for the house's answer says which wiki still opens, and at what step.
 *
 * Each island writes its opening into the house's `run/breath/` whether or not the vessel answers anybody, so a waiting line reads it
 * there. It speaks where two looks find one wiki at one step (`breathMoved` reads `still`), once per wiki and step.
 *
 * THE WAIT BELONGS TO THE ACT. Nothing here ends it, retries it or judges it.
 *
 * Meme: lar:///ha.ka.ba/lararium/cli
 */
import { breathMoved, type IslandBreathRecord } from "@lararium/mesh/island-breath-verdict";

const LOOK_PACE_MS = 10_000;

export interface WaitPorts {
  readonly look: () => Promise<readonly IslandBreathRecord[] | null>;
  /** Whether the process that wrote a record still runs; a record a gone house left behind says nothing of this wait. */
  readonly alive: (pid: number) => boolean;
  readonly say: (line: string) => void;
  /** Rests between two looks. */
  readonly rest: () => Promise<void>;
}

const LIVE: WaitPorts = {
  // The node index loads here alone, so a line the house answers at once never pays for it.
  look: async () => { const { breathDirFromEnv, readIslandBreath } = await import("@lararium/node"); return readIslandBreath(breathDirFromEnv()); },
  alive: (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; } },
  say: (line) => { process.stderr.write(`${line}\n`); },
  // clockless: P — the pause spaces looks at the breath; the house's answer alone ends the wait.
  rest: () => new Promise((done) => { setTimeout(done, LOOK_PACE_MS).unref(); }),
};

/** One opening in plain words: the wiki by its address, and the layer or the step it waits at. */
function openingLine({ wikiUri, phase }: IslandBreathRecord): string {
  const word = wikiUri.slice(wikiUri.indexOf("@") + 1), whole = word.includes("/") ? word : `lar://${word}/`, layer = /^slot joining .*\/(working|personal)$/.exec(phase)?.[1];
  return `no answer yet: ${whole} is still opening and ${layer ? `waits for its ${layer} layer` : `stands at "${phase}"`}`;
}

/** Run `act`, and while it waits say what the house still opens. Answers, or refuses, as the act does. */
export async function sayingWhatOpens<T>(act: () => Promise<T>, ports: WaitPorts = LIVE): Promise<T> {
  let over = false;
  const call = act().finally(() => { over = true; }), ended = call.then(() => {}, () => {}), said = new Set<string>();
  void (async () => {
    let before: readonly IslandBreathRecord[] | null = null;
    while (!over) {
      await Promise.race([ports.rest(), ended]);
      if (over) return;
      const now = (await ports.look() ?? []).filter((one) => one.pid !== undefined && ports.alive(one.pid));
      if (before !== null && breathMoved(before, now).verdict === "still") for (const one of now) {
        const line = one.state === "mounting" ? openingLine(one) : null;
        if (line !== null && !said.has(line)) { said.add(line); ports.say(line); }
      }
      before = now;
    }
  })().catch(() => {});   // a look that fails costs the person a line and never their act
  return call;
}
