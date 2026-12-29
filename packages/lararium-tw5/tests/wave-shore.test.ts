import { describe, expect, it, vi } from "vitest";
import { proposePass, PROPOSAL, WAVE, type KiloWiki } from "../src/kilo.js";
import { islandTap } from "@lararium/mesh/nalu";
import { hasWaveShore, islandWaveShore, landWave,WAVE_ASK, WAVE_CHANNEL, type WaveChannel } from "../src/wave-shore.js";
import { KILO_POINTER } from "../src/kilo-place.js";
import { TRUNK_FACTS } from "../src/raise/raise-proposal.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { HULLS_TS_ONLY } from "@lararium/mesh/flow";
import { IslandKernel } from "../src/island-kernel.js";
import { makeDaemonBehavior } from "../src/daemon-behavior.js";
import { memoryAnswerStore } from "./answer-store-fixture.js";
import { houseSkins, vendoredCore, wikiSkip, skipNote } from "./test-wiki.js";

const wave = (over: Record<string, unknown> = {}) => ({ road: "disk/home", family: "coalesce" as const, depth: 0, reserve: 0, drops: 3, drained: 1, ...over });

function store() {
  const held = new Map<string, Record<string, string>>();
  let writes = 0;
  const wiki: KiloWiki = {
    get: (t) => held.get(t),
    put: (f) => { held.set(f["title"]!, { ...f }); },
    remove: (t) => { held.delete(t); },
    titles: (p) => [...held.keys()].filter((t) => t.startsWith(p)).sort(),
    open: () => {},
  };
  const tw = {
    getTiddler: (t: string) => (held.has(t) ? { fields: held.get(t)! } : undefined),
    addTiddler: (f: Record<string, unknown>) => { writes++; wiki.put(f as Record<string, string>); },
    deleteTiddler: (t: string) => { held.delete(t); },
    filterTiddlers: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  return { held, wiki, tw, writes: () => writes };
}

describe("wave shore", () => {
  it("replaces one record per road and writes nothing for an unchanged wave", () => {
    const s = store();
    landWave(s.tw, wave());
    landWave(s.tw, wave());
    expect(s.writes()).toBe(1);
    landWave(s.tw, wave({ drained: 2 }));
    expect([...s.held.keys()]).toEqual([`${WAVE}disk/home`]);
    expect(s.held.get(`${WAVE}disk/home`)).toMatchObject({ drained: "2", family: "coalesce" });
  });

  it("sends a road's newest wave once, and nothing after close", async () => {
    const sent: unknown[] = [];
    const channel: WaveChannel = { postMessage: (m) => sent.push(m), onmessage: null, close: () => {} };
    const timeouts = vi.spyOn(globalThis, "setTimeout");
    const hostTask = () => new Promise<void>((r) => setImmediate(r));
    const shore = islandWaveShore(channel);
    shore.port.moved("disk/home", () => wave());
    shore.port.moved("disk/home", () => wave({ drained: 5 }));
    expect(sent, "one host task's moves fold; nothing leaves inside it").toEqual([]);
    expect(timeouts, "no window timer paces a road").not.toHaveBeenCalled();
    timeouts.mockRestore();
    await hostTask(); await hostTask();
    expect(sent).toEqual([wave({ drained: 5 })]);
    shore.close();
    shore.port.moved("disk/home", () => wave({ drained: 6 }));
    await hostTask(); await hostTask();
    expect(sent).toHaveLength(1);
  });
});

describe("the island's own port", () => {
  const fake = () => {
    const sent: unknown[] = [];
    const channel: WaveChannel = { postMessage: (m) => sent.push(m), onmessage: null, close: () => {} };
    return { sent, channel };
  };
  const mount = (ctx: Record<string, unknown>, channel: WaveChannel) =>
    hasWaveShore(() => channel).onEa!(ctx as never) as () => void;

  it("carries a seat's road under the island's slug and answers a herm's ask with the latest", async () => {
    const { sent, channel } = fake();
    const leave = mount({ recipe: { wikiSlug: "home" } }, channel);
    const tap = islandTap("projection");
    tap.port.moved(tap.road, () => wave({ road: tap.road }));
    await new Promise((r) => setTimeout(r, 2100));
    expect(sent).toEqual([wave({ road: "projection/home" })]);
    channel.onmessage!({ data: WAVE_ASK });
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
    leave();
  });

  it("RED hears the runs of the wiki it stands over, and lets go as it leaves", async () => {
    const { channel } = fake();
    const s = store();
    s.held.set(KILO_POINTER, { title: KILO_POINTER, passes: "placement talos" });
    s.held.set(`${TRUNK_FACTS}node/r`, { title: `${TRUNK_FACTS}node/r`, head: "f00d" });
    const hears = vi.spyOn(s.tw, "addEventListener"), lets = vi.spyOn(s.tw, "removeEventListener");
    const leave = mount({ recipe: { wikiSlug: "forge" }, tw5: { ready: true, $tw: { wiki: s.tw } } }, channel);
    expect(hears).toHaveBeenCalled();
    leave();
    await Promise.resolve();   // a listener leaves the list once the walk has ended
    expect(lets).toHaveBeenCalledTimes(hears.mock.calls.length);
  });

  it("asks once as the herm mounts and lands no ask as a wave", () => {
    const { sent, channel } = fake();
    const s = store();
    const leave = mount({ floorJudge: true, tw5: { ready: true, $tw: { wiki: s.tw } } }, channel);
    expect(sent, "RED the herm relays no run facts: the forge wiki holds them").toEqual([WAVE_ASK]);
    channel.onmessage!({ data: WAVE_ASK });
    expect(s.writes()).toBe(0);
    leave();
  });
});

describe.skipIf(wikiSkip)(`the daemon island stands a port${skipNote}`, () => {
  it("carries a seat's wave from the daemon island onto the wave channel", async () => {
    const listener = new BroadcastChannel(WAVE_CHANNEL);
    const heard: unknown[] = [];
    listener.onmessage = ({ data }) => { heard.push(data); };
    const kernel = new IslandKernel((() => {}) as never);
    const wikiUri = "lar:///ha.ka.ba/wikis/daemon";
    await kernel.bootTw5(wikiUri, vendoredCore(), houseSkins());
    const behavior = makeDaemonBehavior({ runnableHulls: HULLS_TS_ONLY, verifierFactory: async () => undefined as never });
    await behavior.onEa({
      wikiUri, composite: new CompositeStore(), answers: memoryAnswerStore(), tw5: kernel.tw5()!, handles: new Map(), post: () => {},
      repo: undefined, catalogUrl: null, floorUrl: null, engine: { sha256: "", version: "" }, recipe: { wikiSlug: "daemon" },
    } as never);
    const tap = islandTap("probe");
    tap.port.moved(tap.road, () => wave({ road: tap.road }));
    await new Promise((r) => setTimeout(r, 2200));
    listener.close();
    expect(heard).toContainEqual(wave({ road: "probe/daemon" }));
  });
});

describe("kilo hears a wave out of band", () => {
  const proposal = `${PROPOSAL}wave/git`;
  it("proposes for an accumulate road that drops, and withdraws when it returns", () => {
    const s = store();
    landWave(s.tw, wave({ road: "git", family: "accumulate", drops: 1 }));
    proposePass(s.wiki);
    expect(s.held.get(proposal)).toMatchObject({ kind: "wave", status: "proposed" });
    landWave(s.tw, wave({ road: "git", family: "accumulate", drops: 0 }));
    proposePass(s.wiki);
    expect(s.held.has(proposal)).toBe(false);
  });

  it("leaves a coalesce road's folds alone", () => {
    const s = store();
    landWave(s.tw, wave({ drops: 900 }));
    proposePass(s.wiki);
    expect(s.wiki.titles(`${PROPOSAL}wave/`)).toEqual([]);
  });
});
