/**
 * offering-hand — the vessel's hand on the offering road: each arrival rests in git and lays one offered record in the herm; the
 * vessel names its own kairos; the fold runs when kilo asks it; the stand only recovers what a crash dropped.
 *
 *   H1  an arrival rests in the receiving realm's git before it answers, and its offered record lands once the herm door binds
 *   H2  a kairos fact names how many bodies the realm holds on offer
 *   H3  the fold hand folds every body on offer into ONE commit, answers on the msg and removes the records the fold carried
 *   H4  the stand's recovery lays a record for each unfolded offering the herm lacks, and none for one it holds or a fold carries
 *   H5  a door that refuses keeps the record owed; the next bind lands it
 *
 * Each test stands on a scratch realms home and a recording herm.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { OFFERED, OFFERING_FOLD, OFFERING_KAIROS, offeredTitle } from "@lararium/mesh/offering-records";
import { OFFERINGS_FOLD_REF, foldOfferings, listOfferings, offerBody } from "../src/offering.js";
import { offeringHand } from "../src/offering-hand.js";

let scratch: string;
let realms: string;
const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" } }).trim();
const body = (s: string): Uint8Array => new TextEncoder().encode(s);

beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "offering-hand-"));
  realms = join(scratch, "realms");
  const library = join(realms, "library");
  mkdirSync(library, { recursive: true });
  git(library, "init", "-q");
});
afterEach(() => { rmSync(scratch, { recursive: true, force: true }); });

/** A herm that answers the daemon's record verbs over a Map, and refuses while `down` stands. */
function herm(): { held: Map<string, Record<string, string>>; down: boolean; ask: (verb: string, args: Record<string, unknown>) => Promise<unknown> } {
  const held = new Map<string, Record<string, string>>();
  const h = {
    held, down: false,
    ask: async (verb: string, args: Record<string, unknown>): Promise<unknown> => {
      if (h.down) throw new Error("the herm door stands shut");
      expect(args["recipe"]).toBe("herm");
      const title = String(args["title"] ?? "");
      if (verb === "tiddler-put") { held.set(title, { title, ...(args["text"] !== undefined ? { text: String(args["text"]) } : {}), ...(args["fields"] as Record<string, string>) }); return { status: "ok" }; }
      if (verb === "tiddler-delete") { held.delete(title); return { status: "ok" }; }
      if (verb === "tiddler-get") return { tiddler: held.has(title) ? { fields: held.get(title) } : null };
      if (verb === "wiki-filter") {
        const m = /^\[prefix\[(.*)\]\]$/.exec(String(args["filter"]));
        // The door answers two titles a page, so every reader of a list walks its pages.
        const all = m ? [...held.keys()].filter((t) => t.startsWith(m[1]!)).sort() : [];
        const at = Number(args["after"] ?? 0);
        return { titles: all.slice(at, at + 2), next: at + 2 < all.length ? String(at + 2) : null };
      }
      throw new Error(`no verb ${verb}`);
    },
  };
  return h;
}

describe("the vessel's offering hand", () => {
  test("H1 — an arrival rests in git before it answers, and its record lands once the herm door binds", async () => {
    const h = herm();
    const hand = offeringHand({ ask: h.ask, realmsHome: () => realms });
    const { cid, realm } = hand.arrive(body("an upload"), { origin: "upload", bag: "lar:///ha.ka.ba/bags/photos" });
    expect(realm).toBe("library");
    expect(listOfferings(join(realms, "library")).has(cid)).toBe(true);
    expect(h.held.size).toBe(0);
    await hand.bind();
    expect(h.held.get(offeredTitle("library", cid)!)).toMatchObject({ cid, realm: "library", origin: "upload", bag: "lar:///ha.ka.ba/bags/photos", size: "9" });
  });

  test("H2 — a kairos fact names how many bodies the realm holds on offer", async () => {
    const h = herm();
    const hand = offeringHand({ ask: h.ask, realmsHome: () => realms });
    await hand.bind();
    offerBody(join(realms, "library"), body("one"));
    offerBody(join(realms, "library"), body("two"));
    await hand.kairos("library", "keep", "cut-1");
    expect(h.held.get(`${OFFERING_KAIROS}library`)).toMatchObject({ kind: "keep", "caused-by": "cut-1", "on-offer": "2" });
  });

  test("H3 — the fold folds every body on offer into one commit, answers the msg and removes the records it carried", async () => {
    const h = herm();
    const hand = offeringHand({ ask: h.ask, realmsHome: () => realms });
    await hand.bind();
    const cids = ["a", "b", "c"].map((s) => hand.arrive(body(s), { origin: "shore" }).cid);
    await hand.settled();
    h.held.set(`${OFFERING_FOLD}library`, { title: `${OFFERING_FOLD}library`, realm: "library", breath: "ask", cids: cids.join(" ") });
    const f = await hand.fold("library");
    expect(f?.wave).toBe(1);
    expect(git(join(realms, "library"), "rev-list", "--count", OFFERINGS_FOLD_REF)).toBe("1");
    expect(h.held.get(`${OFFERING_FOLD}library`)).toMatchObject({ breath: "rest", answer: `folded wave 1 ${f!.commit!.slice(0, 12)}` });
    expect([...h.held.keys()].filter((t) => t.startsWith(OFFERED))).toEqual([]);
  });

  test("H4 — the stand's recovery lays a record for each unfolded offering the herm lacks, and none else", async () => {
    const h = herm();
    const hand = offeringHand({ ask: h.ask, realmsHome: () => realms });
    await hand.bind();
    const library = join(realms, "library");
    offerBody(library, body("folded already"));
    foldOfferings(library);
    const held = ["one", "two", "three", "four", "five"].map((s) => hand.arrive(body(`${s} stands on record`), { origin: "shore" }).cid);
    await hand.settled();
    const dropped = offerBody(library, body("a crash dropped my record")).cid;
    const laid = await hand.recover();
    expect(laid).toEqual([offeredTitle("library", dropped)]);
    expect(h.held.get(offeredTitle("library", dropped)!)?.["origin"]).toBe("recovered");
    for (const cid of held) expect(h.held.get(offeredTitle("library", cid)!)?.["origin"]).toBe("shore");
  });

  test("H5 — a door that refuses keeps the record owed; the next bind lands it", async () => {
    const h = herm();
    const hand = offeringHand({ ask: h.ask, realmsHome: () => realms });
    h.down = true;
    await hand.bind();
    const { cid } = hand.arrive(body("waits"), { origin: "generated" });
    await hand.settled();
    expect(hand.owed()).toEqual([offeredTitle("library", cid)]);
    h.down = false;
    await hand.bind();
    expect(hand.owed()).toEqual([]);
    expect(h.held.has(offeredTitle("library", cid)!)).toBe(true);
    expect(sha256HexBytesSync(body("waits"))).toBe(cid);
  });
});
