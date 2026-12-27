/**
 * node-holder-door — a suite's stand-in for the vessel's custody door. A suite names this module in its own
 * `vi.mock` of `sealed-act-door`: a vessel it stands still answers through the product's door, and with none
 * standing the act runs on the node's seated holder (`scratch-custody-setup` seats it). The product's door runs
 * no act outside a standing vessel.
 */
import { vi } from "vitest";
import { CustodyLocked, runSealedAct, readHearthDialPin, larBootstrapPath, ownedStore, vesselPlace, larDataDir, type SealedActContext, type SealedActName } from "@lararium/node";

// Both load at the first act: a module that imports the mocked door while this one is still loading would deadlock.
const product = () => vi.importActual<typeof import("../../src/sealed-act-door.js")>("../../src/sealed-act-door.js");

const context: SealedActContext = {
  personaSelves: null,
  island: null,
  backup: null,
  walk: { dialGate: () => readHearthDialPin(larBootstrapPath())?.gatePubKey ?? null, represent: null },
  hosting: { withRepo: async (act) => ownedStore(larDataDir(), await vesselPlace(), act), rolled: async () => {} },
  kelHead: async (prefix) => {
    const { storeVerb } = await import("../../src/store-door.js");
    const out = (await storeVerb("persona-kel-head", { prefix })).output;
    return { head: typeof out["head"] === "string" ? out["head"] : null, seq: typeof out["seq"] === "number" ? out["seq"] : null };
  },
};

export async function sealedActVia(act: SealedActName, args: Readonly<Record<string, unknown>> = {}): Promise<{ readonly result: Record<string, unknown>; readonly via: "vessel" | "direct" }> {
  try { return await (await product()).sealedActVia(act, args); }
  catch (err) {
    if (!(err instanceof CustodyLocked) || !err.message.startsWith("no vessel answers")) throw err;
    return { result: await runSealedAct(act, args, context), via: "direct" };
  }
}

export async function sealedAct<T = Record<string, unknown>>(act: SealedActName, args: Readonly<Record<string, unknown>> = {}): Promise<T> {
  return (await sealedActVia(act, args)).result as T;
}
