/**
 * lar-navigate — a navigation that carries a full address opens the record the address names, through the mesh's one fold; a title
 * outside the address grammar opens in the wiki the person stands in (lar:///ha.ka.ba/course/the-glass-speaks-the-address).
 */
import { describe, expect, test } from "vitest";
import { landingOf } from "../src/navigate-landing.js";
import { stand } from "../src/modules/lar-navigate.js";

const label = (slug: string): Record<string, unknown> => ({ title: `lar:///ha.ka.ba/lararium/islands/worn/${slug}`, owner: "worn", slug, petname: slug, space: slug });

/** A wiki that holds the island labels and every tiddler written to it; `hooks` records what the module stands. */
function fixture(slugs: readonly string[], here?: string, serviceDoor?: { ask(kind: string, args: Record<string, string>, settle: (status: string) => void): void }) {
  const store = new Map<string, Record<string, unknown>>(slugs.map((s) => [label(s)["title"] as string, label(s)]));
  const wiki = {
    filterTiddlers: (f: string) => f.includes("islands/") ? [...store.keys()].filter((t) => t.includes("/islands/")) : [],
    getTiddler: (t: string) => store.has(t) ? { fields: store.get(t)! } : undefined,
    addTiddler: (fields: Record<string, unknown>) => { store.set(String(fields["title"]), fields); },
  };
  const hooks = new Map<string, (event: Record<string, unknown>) => Record<string, unknown>>();
  stand({ wiki, hooks: { addHook: (n, fn) => { hooks.set(n, fn); } }, ...(here === undefined ? {} : { lares: { here, ...(serviceDoor ? { serviceDoor } : {}) } }) });
  const navigate = (to: string) => hooks.get("th-navigating")!({ type: "tm-navigate", navigateTo: to });
  return { wiki, navigate };
}

describe("a navigation that carries an address", () => {
  test("RED: an address that names this wiki opens its hostless title, never the spelled-out one", () => {
    const f = fixture(["notes"], "notes");
    expect(f.navigate("lar://notes/#Room%204")["navigateTo"]).toBe("Room 4");
    expect(f.navigate("lar://notes/#%24%3A%2Fconfig%2Fx")["navigateTo"]).toBe("$:/config/x");
    expect(f.navigate("lar:///ha.ka.ba/notes/a")["navigateTo"]).toBe("lar:///ha.ka.ba/notes/a");
  });

  test("any other address goes whole to the page's door, whatever this wiki's labels know; its refusal reaches the rail, as does a missing page", () => {
    const asks: unknown[] = [];
    const page = fixture(["notes", "yard"], "notes", { ask: (kind, args, settle) => { asks.push([kind, args]); settle("yard did not open: it sleeps"); } });
    const elsewhere = ["lar://yard/#Room%204", "herm:lar:///ha.ka.ba/lares/api/pono/lar-uri", "library:lar:///ha.ka.ba/lares/library/kumulipo", "mara:lar://yard/#Room%204"];
    for (const address of elsewhere) expect(page.navigate(address)["navigateTo"]).toBe("");
    expect(asks).toEqual(elsewhere.map((address) => ["route", { action: "open", address }]));
    const alert = (f: ReturnType<typeof fixture>): string => String(f.wiki.getTiddler("$:/temp/lares/alert/refused/navigate")?.fields["text"]);
    expect(alert(page)).toContain("it sleeps");
    const f = fixture(["notes", "yard"], "notes");
    expect(f.navigate("lar://yard/#Room%204")["navigateTo"]).toBe("");
    expect(alert(f)).toContain("navigate-other-wiki");
  });

  test("OPEN QUESTION ANSWERED: a plain title such as $:/config/x opens in the wiki the person stands in, as written", () => {
    const f = fixture(["notes", "yard"], "notes");
    expect(f.navigate("$:/config/x")["navigateTo"]).toBe("$:/config/x");
    expect(f.navigate("Room 4")["navigateTo"]).toBe("Room 4");
    expect(landingOf("$:/config/x", "notes")).toEqual({ to: "$:/config/x" });
  });

  test("CONTROL: an address the parser refuses by name opens nothing", () => {
    const f = fixture(["notes"], "notes");
    expect(f.navigate("lar://notes/Bad_Root/x")["navigateTo"]).toBe("");
  });
});

describe("a wiki that knows its own word alone", () => {
  const here = `id-${"n".repeat(26)}`, page = "lar:///ha.ka.ba/page";
  test("RED: it opens its own id and a blank wiki, and hands every other word on as its writer typed it", () => {
    for (const own of [`lar://${here}/ha.ka.ba/page`, page]) expect(landingOf(own, here), own).toEqual({ to: page });
    for (const other of ["lar://notes/ha.ka.ba/page", "garden:lar://notes/ha.ka.ba/page", "garden:lar:///ha.ka.ba/page", "lar://daemon/ha.ka.ba/page"]) expect(landingOf(other, here), other).toEqual({ elsewhere: other });
    expect(landingOf("lar://daemon/ha.ka.ba/page"), "the face's own wiki").toEqual({ to: page });
  });
});
