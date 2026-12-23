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

  test("an address that names another of the face's wikis walks there through the page's door; with no page it alerts, and another face's opens nothing", () => {
    const asks: unknown[] = [];
    const page = fixture(["notes", "yard"], "notes", { ask: (kind, args, settle) => { asks.push([kind, args]); settle("yard did not open: it sleeps"); } });
    expect(page.navigate("lar://yard/#Room%204")["navigateTo"]).toBe("");
    expect(asks).toEqual([["route", { action: "open", wiki: "yard", title: "Room 4" }]]);
    expect(String(page.wiki.getTiddler("$:/temp/lares/alert/refused/navigate")?.fields["text"])).toContain("it sleeps");
    page.navigate("mara:lar://yard/#Room%204");
    expect(asks.length).toBe(1);
    // The herm answers under every face, named as a realm, with no label record behind it.
    page.navigate("herm:lar:///ha.ka.ba/lares/api/pono/lar-uri");
    expect(asks[1]).toEqual(["route", { action: "open", wiki: "herm", title: "lar:///ha.ka.ba/lares/api/pono/lar-uri" }]);
    const f = fixture(["notes", "yard"], "notes");
    expect(f.navigate("lar://yard/#Room%204")["navigateTo"]).toBe("");
    expect(String(f.wiki.getTiddler("$:/temp/lares/alert/refused/navigate")?.fields["text"])).toContain("navigate-other-wiki");
  });

  test("OPEN QUESTION ANSWERED: a plain title such as $:/config/x opens in the wiki the person stands in, as written", () => {
    const f = fixture(["notes", "yard"], "notes");
    expect(f.navigate("$:/config/x")["navigateTo"]).toBe("$:/config/x");
    expect(f.navigate("Room 4")["navigateTo"]).toBe("Room 4");
    expect(landingOf(f.wiki, "$:/config/x", "notes")).toEqual({ to: "$:/config/x" });
  });

  test("CONTROL: an address the parser refuses by name opens nothing", () => {
    const f = fixture(["notes"], "notes");
    expect(f.navigate("lar://notes/Bad_Root/x")["navigateTo"]).toBe("");
  });
});
