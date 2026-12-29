/**
 * A person opens a page that holds a picture and sees the picture, or a plain line that names it and says it waits. The page runs a
 * whole TiddlyWiki beside an island with a whole TiddlyWiki of its own, and the two speak through the record port alone.
 */
import { createHash } from "node:crypto";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { readPortIslandMsg } from "@lararium/mesh/record-port";
import { skinnyHandleTiddler } from "@lararium/mesh/content-handle";
import { BODY_PREFIX } from "../src/bodies-by-cid.js";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { realPort, WORKING } from "./record-port-real-rig.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const PNG = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64"));
const cidOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const TITLE = "lar:///ha.ka.ba/album/lantern";
const picture = (bytes: Uint8Array, more: Record<string, string> = {}): Record<string, string> =>
  ({ ...skinnyHandleTiddler(TITLE, cidOf(bytes), bytes.length, ".png", "image/png") as Record<string, string>, ...more });
const dataOf = (bytes: Uint8Array): string => `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
/** The four ways a page shows a picture: opened as a page, transcluded, embedded, and through the widget itself. */
const ROADS = [["opened", `<$tiddler tiddler="${TITLE}">{{||$:/core/ui/ViewTemplate/body}}</$tiddler>`], ["transcluded", `{{${TITLE}}}`], ["embedded", `[img[${TITLE}]]`], ["the widget", `<$image source="${TITLE}"/>`]] as const;
const html = (engine: TW5Engine, text: string): string => engine.wiki.renderText("text/html", "text/vnd.tiddlywiki", text);
const srcOf = (drawn: string): string => /<img[^>]*\bsrc="([^"]*)"/.exec(drawn)?.[1] ?? "";

describe.skipIf(wikiSkip)(`a picture on a page${skipNote}`, () => {
  const ends: Array<() => unknown> = [];
  afterEach(async () => { for (const end of ends.splice(0).reverse()) await end(); });

  /** An island holding `fields`, its content store, and a page on its port. */
  async function stand(fields: Record<string, string>) {
    const kept: string[] = [], written: string[] = [];
    const shelf = new Map<string, Uint8Array>(), island = await bootTestWiki(), page = await bootTestWiki();
    const r = await realPort({}, island, { resolveByCid: async (cid: string) => shelf.get(cid) ?? null });
    ends.push(() => r.close());
    await r.composite.put({ tiddler: fields as { title: string } }, { kind: "tw-local", instanceId: "seed" }, { bag: WORKING });
    let hear: ((msg: never) => void) | null = null;
    const post = r.ctx.post;
    Object.assign(r.ctx, { post: (msg: { type: string }) => { post(msg as never); if (msg.type.startsWith("port:")) { expect(readPortIslandMsg(msg)).not.toBeNull(); queueMicrotask(() => hear?.(msg as never)); } } });
    const adaptor = makeGlassPortAdaptor({ wiki: page.$tw.wiki as never, Tiddler: page.$tw.Tiddler as never, portId: "p", wikiUri: "wiki", actor: "p", width: "full",
      journal: { read: () => [], keep: ({ title }) => { kept.push(title); }, drop: () => {} },
      transport: { send: (msg) => { if (msg["type"] === "port:write") for (const { title } of msg["records"] as { title: string }[]) written.push(title); void r.send(msg as { type: string }); }, onMessage: (listener) => { hear = listener as never; return () => { hear = null; }; } } });
    ends.push(() => adaptor.close());
    await vi.waitFor(() => expect(page.$tw.wiki.getTiddler(TITLE)).toBeDefined());
    const stored = async (): Promise<Record<string, unknown>> => (await r.composite.get(TITLE) as LarTiddlerRecord).tiddler as Record<string, unknown>;
    return { r, shelf, page, stored, adaptor, kept, written };
  }

  test.each(ROADS)("%s: the first look names the picture and says it waits, and the picture draws once its bytes come", async (_road, text) => {
    const { shelf, page } = await stand(picture(PNG));
    shelf.set(cidOf(PNG), PNG);
    const first = html(page, text);
    expect(first).toContain(`${TITLE}: this picture waits for its bytes.`);
    expect(first).not.toContain("<img");
    await vi.waitFor(() => expect(srcOf(html(page, text))).toBe(dataOf(PNG)));
  });

  test("a picture whose bytes no store here holds keeps its line, and draws when the vessel says bytes came", async () => {
    const { r, shelf, page } = await stand(picture(PNG));
    const look = (): string => html(page, `{{${TITLE}}}`);
    look();
    await vi.waitFor(() => expect(r.messages).toContainEqual(expect.objectContaining({ type: "port:answer", reason: "cas-missing" })));
    expect(look()).toContain("waits for its bytes");
    shelf.set(cidOf(PNG), PNG);
    r.arrived();
    await vi.waitFor(() => expect(srcOf(look())).toBe(dataOf(PNG)));
  });

  test("bytes that hash to another name never draw", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => {});
    const { r, shelf, page } = await stand(picture(PNG));
    shelf.set(cidOf(PNG), new Uint8Array([1, 2, 3]));
    html(page, `{{${TITLE}}}`);
    await vi.waitFor(() => expect(r.messages).toContainEqual(expect.objectContaining({ type: "port:answer", reason: "cas-corrupt" })));
    await vi.waitFor(() => expect(html(page, `{{${TITLE}}}`)).toContain("the bytes that came do not match this picture's name."));
    said.mockRestore();
  });

  test("a photograph heavier than one answer crosses in parts and draws whole", async () => {
    const heavy = new Uint8Array(2_000_000).map((_, i) => (i * 31) % 251);
    const { r, shelf, page } = await stand(picture(heavy));
    shelf.set(cidOf(heavy), heavy);
    html(page, `{{${TITLE}}}`);
    await vi.waitFor(() => expect(srcOf(html(page, `{{${TITLE}}}`))).toBe(dataOf(heavy)), 5000);
    expect(r.messages.filter((msg) => msg.type === "port:answer")).toHaveLength(3);
  });

  test.each([["none", {}], ["the author's own", { _canonical_uri: `ni:///sha-256;${createHash("sha256").update(PNG).digest("base64url")}` }]] as const)(
    "a tag, a draft and a copy made on the page leave with the address the record had (%s), and the picture keeps drawing", async (_name, authored) => {
      const { r, shelf, page, stored } = await stand(picture(PNG, authored));
      shelf.set(cidOf(PNG), PNG);
      html(page, `{{${TITLE}}}`);
      await vi.waitFor(() => expect(srcOf(html(page, `{{${TITLE}}}`))).toContain("data:"));
      const { wiki, Tiddler } = page.$tw, standing = wiki.getTiddler(TITLE)!;
      wiki.addTiddler(new Tiddler(standing.fields, { tags: ["lamp"] }));
      wiki.addTiddler(new Tiddler({ text: "" }, standing.fields, { title: "Copy" }));
      wiki.addTiddler(new Tiddler({ text: "" }, standing.fields, { title: `Draft of '${TITLE}'`, "draft.of": TITLE, "draft.title": TITLE }));
      await vi.waitFor(async () => expect((await stored())["tags"]).toBeDefined());
      await vi.waitFor(async () => { expect(await r.composite.get("Copy")).not.toBeNull(); expect(await r.composite.get(`Draft of '${TITLE}'`)).not.toBeNull(); });
      for (const title of [TITLE, "Copy", `Draft of '${TITLE}'`]) {
        const { tiddler } = (await r.composite.get(title))!;
        expect([title, tiddler["_canonical_uri"], tiddler["textCid"], tiddler.text ?? ""]).toEqual([title, (authored as Record<string, string>)["_canonical_uri"], cidOf(PNG), ""]);
      }
      expect((await r.composite.entries()).filter((entry) => entry.title.startsWith(BODY_PREFIX))).toEqual([]);
      expect(srcOf(html(page, `{{${TITLE}}}`))).toContain("data:");
      expect(srcOf(html(page, "{{Copy}}"))).toContain("data:");
    });

  test.each([["a long text", "text/vnd.tiddlywiki", new TextEncoder().encode("the ''whole'' book"), "this text waits for its bytes", "the <strong>whole</strong> book"], ["a sound", "audio/mpeg", PNG, "this sound waits for its bytes", dataOf(PNG).replace("image/png", "audio/mpeg")]])(
    "%s waits by name, then reads on the page; a tag leaves the record a pointer, and an opened draft holds the words themselves, or the pointer where no words read", async (_name, type, bytes, waits, drawn) => {
      const { r, shelf, page, stored } = await stand({ title: TITLE, type, textCid: cidOf(bytes), size: String(bytes.length) });
      shelf.set(cidOf(bytes), bytes);
      expect(html(page, `{{${TITLE}}}`)).toContain(waits);
      await vi.waitFor(() => expect(html(page, `{{${TITLE}}}`)).toContain(drawn));
      const { wiki, Tiddler } = page.$tw, standing = wiki.getTiddler(TITLE)!, DRAFT = `Draft of '${TITLE}'`;
      wiki.addTiddler(new Tiddler({ text: "" }, standing.fields, { title: DRAFT, "draft.of": TITLE, "draft.title": TITLE }));
      wiki.addTiddler(new Tiddler({ text: "" }, standing.fields, { tags: ["read"] }));
      await vi.waitFor(async () => { expect((await stored())["tags"]).toBeDefined(); expect(await r.composite.get(DRAFT)).not.toBeNull(); });
      const read = async (title: string): Promise<unknown[]> => { const { tiddler } = (await r.composite.get(title))!; return [tiddler["textCid"], tiddler.text]; };
      expect(await read(TITLE)).toEqual([cidOf(bytes), undefined]);
      await vi.waitFor(async () => expect(await read(DRAFT)).toEqual(type === "audio/mpeg" ? [cidOf(bytes), undefined] : [undefined, new TextDecoder().decode(bytes)]));
      expect(html(page, `{{${DRAFT}}}`)).toContain(drawn);
    });

  test("what this tab draws from stays in this tab: the body's own tiddler enters no write and no journal, where a tag beside it enters both", async () => {
    const { shelf, page, stored, kept, written } = await stand(picture(PNG));
    shelf.set(cidOf(PNG), PNG);
    html(page, `{{${TITLE}}}`);
    await vi.waitFor(() => expect(page.$tw.wiki.getTiddler(BODY_PREFIX + cidOf(PNG))?.fields["_canonical_uri"]).toBe(dataOf(PNG)));
    page.$tw.wiki.addTiddler(new page.$tw.Tiddler(page.$tw.wiki.getTiddler(TITLE)!.fields, { tags: ["lamp"] }));
    await vi.waitFor(async () => expect((await stored())["tags"]).toBeDefined());
    expect([kept, written]).toEqual([[TITLE], [TITLE]]);
  });

  test("another hand's change to the page keeps the picture drawn: no blink, and no second fetch", async () => {
    const { r, shelf, page } = await stand(picture(PNG));
    shelf.set(cidOf(PNG), PNG);
    html(page, `{{${TITLE}}}`);
    await vi.waitFor(() => expect(srcOf(html(page, `{{${TITLE}}}`))).toContain("data:"));
    const asks = r.messages.filter((msg) => msg.type === "port:answer").length;
    await r.composite.put({ tiddler: { ...picture(PNG), caption: "Lamp" } as never }, { kind: "tw-local", instanceId: "other" }, { bag: WORKING });
    await vi.waitFor(() => expect(page.$tw.wiki.getTiddler(TITLE)?.fields["caption"]).toBe("Lamp"));
    expect(srcOf(html(page, `{{${TITLE}}}`))).toContain("data:");
    expect(r.messages.filter((msg) => msg.type === "port:answer")).toHaveLength(asks);
  });

  test("a page reads a picture's bytes only by a title whose record names them", async () => {
    const { r, shelf } = await stand(picture(PNG));
    const other = new TextEncoder().encode("a letter");
    shelf.set(cidOf(other), other);
    await r.send({ type: "port:ask", portId: "p", askId: "sly", kind: "cas", subject: cidOf(other), titles: [TITLE] } as never);
    await vi.waitFor(() => expect(r.messages).toContainEqual(expect.objectContaining({ askId: "sly", status: "refused", reason: "cas-tier-unknown" })));
  });
});
