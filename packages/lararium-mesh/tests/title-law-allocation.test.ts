/**
 * The title law runs once per record on every read: its verdicts hold, and a pass over a store allocates near nothing.
 * `old*` below carries the check as it stood before, so the verdicts compare title by title.
 */
import { Session } from "node:inspector/promises";

/** The sampled allocations a stopped heap profile carries; the protocol sends `samples`, the shipped types name only `head`. */
const samplesOf = (profile: object): readonly { readonly size: number }[] => (profile as { readonly samples: readonly { readonly size: number }[] }).samples;
import { describe, expect, it } from "vitest";
import { offerWithheldTitle } from "../src/canon-offer.js";
import { ANSWER_HOME_ID, SECRET_HOME_ID, HAND_STORE_URI_PREFIX } from "../src/lar-uris.js";
import { projectionWithheld, resolvedTitlePath } from "../src/projection-filter.js";

function oldResolved(title: string): string {
  const scheme = /^[A-Za-z][A-Za-z0-9+.-]*:/.exec(title)?.[0] ?? "";
  let rest = title.slice(scheme.length);
  try { rest = decodeURIComponent(rest); } catch { /* a malformed escape keeps its bytes */ }
  const segments = rest.split("/");
  let leading = 0;
  while (leading < segments.length && segments[leading] === "") leading++;
  const out: string[] = Array(leading).fill("");
  for (const segment of segments.slice(leading)) {
    if (segment === "" || segment === ".") continue;
    if (segment === ".." && out.length > leading && out[out.length - 1] !== "") { out.pop(); continue; }
    out.push(segment);
  }
  return scheme.toLowerCase() + out.join("/");
}

const volatile = ["$:/temp/", "$:/state/", "$:/status/", "$:/StoryList", "$:/HistoryList"];
function oldWithheld(title: string): boolean {
  if (volatile.some((p) => title.startsWith(p)) || title.startsWith(HAND_STORE_URI_PREFIX)) return true;
  const path = oldResolved(title);
  if ([ANSWER_HOME_ID, SECRET_HOME_ID].some((home) => path === home || path.startsWith(`${home}/`))) return true;
  return /^lar:\/\/\/ha\.ka\.ba\/bags\/[^/]+\/cap(?:\/|$)/.test(path);
}

/** Every string of up to five atoms: schemes, slashes, dot segments and escapes in each order. */
function spellings(): string[] {
  const atoms = ["", "lar:", "LAR:", "a", ":", "/", ".", "..", "%2e", "%2F", "%"];
  let layer = [""];
  const all = new Set<string>(layer);
  for (let n = 0; n < 5; n++) {
    layer = [...new Set(layer.flatMap((head) => atoms.map((atom) => head + atom)))];
    for (const s of layer) all.add(s);
  }
  return [...all];
}

const homes = [ANSWER_HOME_ID, SECRET_HOME_ID, "lar:///ha.ka.ba/bags/daemon/cap", HAND_STORE_URI_PREFIX, ...volatile];
const nearHome = homes.flatMap((h) => [
  h, `${h}/`, `${h}/x`, `${h}x`, `${h}/../x`, `x/${h}`, h.replace("lar:", "LAR:"), h.replace("ha.ka.ba", "ha.ka.ba/."),
  h.replace("ha.ka.ba", "ha.ka.ba//"), h.replace("ha.ka.ba", "x/../ha.ka.ba"), h.replace("bags", "b%61gs"), `${h}%2Fx`,
]);

const store = Array.from({ length: 8000 }, (_, i) =>
  i % 4 === 0 ? `A plain note ${i}` : i % 4 === 1 ? `$:/config/lares/entry-${i}` : `lar:///ha.ka.ba/memory/stream/spirit.${i}`);

/** Bytes allocated while `run` runs, collected objects included (V8's sampling heap profiler). */
async function allocatedBy(run: () => void): Promise<number> {
  const session = new Session();
  session.connect();
  try {
    await session.post("HeapProfiler.startSampling", {
      samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true,
    } as never);
    run();
    const { profile } = await session.post("HeapProfiler.stopSampling");
    return samplesOf(profile).reduce((sum, s) => sum + s.size, 0);
  } finally { session.disconnect(); }
}

describe("the title law", () => {
  it("resolves every spelling as before", () => {
    for (const title of [...spellings(), ...nearHome]) expect(resolvedTitlePath(title), JSON.stringify(title)).toBe(oldResolved(title));
  });

  it("answers every verdict as before", () => {
    for (const title of [...spellings(), ...nearHome, ...store]) expect(offerWithheldTitle(title), JSON.stringify(title)).toBe(oldWithheld(title));
  });

  it("still refuses an unreadable filter whatever the earlier steps answered", () => {
    expect(projectionWithheld("b", [], () => "[prefix[a]nope[x]]")).toBe(true);
    expect(projectionWithheld("b", [], () => "[prefix[a]!lar.path[]]")).toBe(true);
    expect(projectionWithheld("lar:///x/./y", [], () => "[lar.path[]match[lar:///x/y]]")).toBe(true);
  });

  it("allocates near nothing over a pass of 8,000 titles", async () => {
    let kept = 0;
    // indexed: a `for…of` here would charge the harness's own iterator results to the check
    const pass = (): void => { for (let i = 0; i < store.length; i++) if (offerWithheldTitle(store[i]!)) kept++; };
    for (let i = 0; i < 50; i++) pass(); // warm: compile the filter and let the JIT settle
    const perPass = (await allocatedBy(() => { for (let i = 0; i < 20; i++) pass(); })) / 20;
    expect(kept).toBe(0);
    expect(perPass).toBeLessThan(256 * 1024);
  });
});
