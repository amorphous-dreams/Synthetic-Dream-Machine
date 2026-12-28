/** A wave lands each file as its page, and asks each page about itself alone: an empty one refuses no neighbour, and a JSON file with a `.meta` beside it stands as one page, as TiddlyWiki reads it. */
import { expect, test } from "vitest";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { carrierHash } from "@lararium/mesh/crypto";
import { registerActionReactors } from "../src/action-handler.js";
import { VerbTable, type VerbContext } from "../src/verb-dispatcher.js";
import { tw5 } from "./test-tw5.js";

const WORKING = "lar:///ha.ka.ba/wikis/probe/working";
const file = (title: string, ext: string, text: string, meta?: string) => ({ uri: title, file: `${title}${ext}`, ext, text, size: text.length, diskHash: carrierHash(text), syncedHash: null, ...(meta ? { meta } : {}) });

const meme = (n: number): string => `<<^ code=\`&#x0001;\` from=\`?\` to=\`lar:///a.wave.grows/${n}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "a.wave.grows/${n}"\n\`\`\`\n\n! Room\n\nwords ${n}\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

async function house() {
  const composite = new CompositeStore();
  const store = new AutomergeDocStore(await openRepo({ backend: new MemoryBackend() }).create(emptyLarDoc()), WORKING);
  composite.addLayer({ bagId: WORKING, store, writable: true, defaultWritable: true });
  const table = new VerbTable();
  registerActionReactors(table, { tw5, composite });
  const send = (verb: "INGEST" | "LOAD", carriers: readonly unknown[]) => {
    const args = { "source-uri": "file:///scratch/probe", "to-bag": WORKING, "change-id": "c", carriers };
    return table.get(verb)!(args, { daemon: composite, cap: async () => ({ ok: true }), asker: "cli", invocation: { requestId: "r", title: "lar:///lararium.local.vm/verbs/r", action: verb, args, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-12-27T00:00:00Z" } } as unknown as VerbContext);
  };
  return { composite, store, send };
}

test("RED: a wave asks for the whole bag's titles no more often as its pages grow", async () => {
  const whole = async (count: number): Promise<number> => {
    const { store, send } = await house(), list = store.listVisible.bind(store);
    let asked = 0;
    store.listVisible = (under = "") => { if (under === "") asked += 1; return list(under); };
    await send("INGEST", Array.from({ length: count }, (_, n) => [file(`Room ${n}`, ".tid", `title: Room ${n}\n\nwords ${n}\n`), file(`lar:///a.wave.grows/${n}`, ".mem", meme(n))]).flat());
    expect(await list("lar:///a.wave.grows/")).toHaveLength(count);
    return asked;
  };
  expect(await whole(12)).toBe(await whole(3));
});

test.each(["INGEST", "LOAD"])("RED: %s lands an empty page, a full page and a JSON page beside each other", async (verb) => {
  const { composite, send } = await house();
  const pages = [file("Quiet Room", ".json", "", "title: Quiet Room\ntype: application/json\nsays: a refused shell\n"), file("Listed Room", ".json", `{"n":1,"title":"Not A Page"}`, "title: Listed Room\ntype: application/json\n"), file("Loud Room", ".tid", "title: Loud Room\n\nwords\n")];
  await send(verb as "INGEST", verb === "LOAD" ? pages.map(({ uri, ext, text, meta }) => ({ title: uri, ext, text, ...(meta ? { meta } : {}) })) : pages);
  expect((await composite.get("Loud Room"))?.tiddler["text"]).toBe("words\n");
  expect((await composite.get("Quiet Room"))?.tiddler).toMatchObject({ text: "", says: "a refused shell", type: "application/json" });
  expect((await composite.get("Listed Room"))?.tiddler).toMatchObject({ text: `{"n":1,"title":"Not A Page"}`, type: "application/json" });
  expect(await composite.get("Not A Page")).toBeNull();
});

const CARRIER = "text/memetic-wikitext+tiddlywiki";
test.each([["", "section first"], ["", "page first"], [CARRIER, "section first"]])("RED: a plain page's file leaves the section it calls standing (type '%s', %s)", async (type, order) => {
  const { composite, send } = await house();
  const page = "lar:///ha.ka.ba/probe/ruling", part = `${page}#/entry`;
  const root = file(page, ".tid", `title: ${page}\n${type === "" ? "" : `type: ${type}\n`}\nwords\n\n<<~ kahea ahu slot=\`#/entry\`>>\n`);
  const section = file(part, ".tid", `title: ${part}\ntype: ${CARRIER}\n\nthe whole ruling`);
  await send("INGEST", order === "page first" ? [root, section] : [section, root]);
  expect((await composite.getLive(page))?.tiddler["text"], "control: the page landed").toContain("words");
  expect((await composite.getLive(part))?.tiddler["text"]).toBe("the whole ruling");
});
