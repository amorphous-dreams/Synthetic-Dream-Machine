/** A page's documents outlive the vessel that served them: what it wrote reaches the next one. */
import { expect, test } from "vitest";
import { MemoryBackend } from "../src/document-backend.js";
import { openRepo } from "../src/automerge-repo.js";
import { makeIslandRepo, serveIsland } from "../src/island-repo.js";
import { movingPort } from "../src/moving-port.js";

type Doc = { notes: Record<string, string> };
const turns = async (ok: () => boolean): Promise<void> => { for (let i = 0; i < 400 && !ok(); i++) await new Promise((r) => setTimeout(r, 5)); };

/** One vessel over the store every tab of the origin shares. `fall` cuts its line and answers nothing more, as a closed tab does. */
function vesselOver(backend: MemoryBackend, unserved = false) {
  const repo = openRepo({ backend }), { port1, port2 } = new MessageChannel();
  const stop = unserved ? () => {} : serveIsland(repo, port1, () => true);
  return { repo, port: port2, fall: () => { stop(); port1.close(); } };
}

test("a word written while no vessel stands reaches the next one, and its flush answers there", async () => {
  const store = new MemoryBackend(), first = vesselOver(store);
  const made = await first.repo.create<Doc>({ notes: { a: "before" } });
  await first.repo.flush();
  const line = movingPort(); line.moveTo(first.port);
  const page = makeIslandRepo({ docsPort: line.port }), mine = await page.find<Doc>(made.url);
  expect(mine.doc()!.notes).toEqual({ a: "before" });

  first.fall();
  mine.change((d) => { d.notes["b"] = "between vessels"; });
  let rested = false;
  const flushed = page.flush([mine.documentId]).then(() => { rested = true; });
  await new Promise((r) => setTimeout(r, 40));
  expect(rested, "CONTROL: nothing vouches for the word while no vessel stands").toBe(false);

  const second = vesselOver(store); line.moveTo(second.port);
  await flushed;
  expect((await second.repo.find<Doc>(made.url)).doc()!.notes).toEqual({ a: "before", b: "between vessels" });
});

test("a word one vessel took and never vouched for goes again, and the next vessel's own words arrive", async () => {
  // The first vessel's store dies with it, as records do that no flush rested.
  const lost = new MemoryBackend(), kept = new MemoryBackend(), first = vesselOver(lost), second = vesselOver(kept);
  const made = await first.repo.create<Doc>({ notes: {} });
  await first.repo.flush();
  const id = made.documentId, whole = await first.repo.export(id);
  await second.repo.import(whole!, { docId: id }); await second.repo.flush();
  const line = movingPort(); line.moveTo(first.port);
  const page = makeIslandRepo({ docsPort: line.port }), mine = await page.find<Doc>(made.url);
  mine.change((d) => { d.notes["mine"] = "taken, never flushed"; });
  await turns(() => made.doc()!.notes["mine"] !== undefined);
  expect(made.doc()!.notes, "CONTROL: the first vessel took it").toEqual({ mine: "taken, never flushed" });
  first.fall();

  const there = await second.repo.find<Doc>(made.url);
  there.change((d) => { d.notes["theirs"] = "written meanwhile"; });
  line.moveTo(second.port);
  await turns(() => there.doc()!.notes["mine"] !== undefined && mine.doc()!.notes["theirs"] !== undefined);
  expect(there.doc()!.notes).toEqual({ mine: "taken, never flushed", theirs: "written meanwhile" });
  expect(mine.doc()!.notes).toEqual(there.doc()!.notes);
});
