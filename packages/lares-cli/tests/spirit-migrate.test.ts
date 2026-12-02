import { describe, expect, test } from "vitest";
import { migrateShrines, oldShrineRoots, type MigrateDoor } from "../src/commands/spirit-migrate.js";

const M = "lar:///ha.ka.ba/kahua/memory/";
const NEW = "lar:///ha.ka.ba/shrine/spirit/";

/** A fake wiki: titles map to a marker; rename moves a root with its slots and leaves a forwarder at the old title. */
function wiki(titles: string[], pageSize = 32) {
  const store = new Set(titles);
  const calls: string[] = [];
  const door: MigrateDoor = async (verb, args) => {
    const title = String(args["title"] ?? "");
    calls.push(`${verb} ${title}`);
    if (verb === "wiki-filter") {
      const prefix = /prefix\[([^\]]*)\]/.exec(String(args["filter"]))![1]!;
      const all = [...store].filter((t) => t.startsWith(prefix)).sort();
      const at = args["after"] === undefined ? 0 : Number(args["after"]);
      const end = at + pageSize;
      return { titles: all.slice(at, end), next: end < all.length ? String(end) : null };
    }
    if (verb === "tiddler-get") return { tiddler: store.has(title) ? { fields: { title } } : null };
    if (verb === "tiddler-rename") {
      const to = String(args["to"]);
      for (const t of [...store]) if (t === title || t.startsWith(`${title}#`)) { store.delete(t); store.add(to + t.slice(title.length)); }
      store.add(title);
      return { decision: "renamed", forwarder: title };
    }
    if (verb === "tiddler-delete") return { decision: store.delete(title) ? "removed" : "absent" };
    throw new Error(`unexpected door verb ${verb}`);
  };
  return { door, store, calls };
}

const shrine = (root: string): string[] => [root, `${root}#/entry`, `${root}#/open`];

describe("the shrine migration moves every old root to the one root", () => {
  test("roots come from slot titles; handbacks and plain notes name none", async () => {
    const w = wiki([...shrine(`${M}spirit/aa`), ...shrine(`${M}familiar/bb`), `${M}spirit/aa-handback-1234`, `${M}familiar/note`, `${M}spirit/Bad Name#/x`]);
    expect(await oldShrineRoots(w.door)).toEqual([`${M}familiar/bb`, `${M}spirit/aa`]);
  });

  test("a dry run lands nothing and names each move", async () => {
    const w = wiki(shrine(`${M}spirit/aa`));
    const out = await migrateShrines(w.door, true);
    expect(out.moved).toEqual([{ from: `${M}spirit/aa`, to: `${NEW}aa` }]);
    expect(w.calls.some((c) => c.startsWith("tiddler-rename"))).toBe(false);
  });

  test("each root moves with its slots; the old titles leave in the same act; the handback stays", async () => {
    const w = wiki([...shrine(`${M}spirit/aa`), ...shrine(`${M}familiar/bb`), `${M}spirit/aa-handback-1234`], 2);
    const out = await migrateShrines(w.door, false);
    expect(out.moved).toHaveLength(2);
    expect(out.skipped).toEqual([]);
    expect([...w.store].sort()).toEqual([...shrine(`${NEW}aa`), ...shrine(`${NEW}bb`), `${M}spirit/aa-handback-1234`].sort());
    expect(out.cleared).toBe(2);
  });

  test("a target already standing skips its root, naming why, and the act repeats safely", async () => {
    const w = wiki([...shrine(`${M}spirit/aa`), ...shrine(`${NEW}aa`)]);
    const out = await migrateShrines(w.door, false);
    expect(out.moved).toEqual([]);
    expect(out.skipped[0]!.why).toContain("already stands");
    expect(w.store.has(`${M}spirit/aa#/entry`)).toBe(true);
    const again = await migrateShrines(wiki(shrine(`${NEW}aa`)).door, false);
    expect(again.moved).toEqual([]);
  });
});
