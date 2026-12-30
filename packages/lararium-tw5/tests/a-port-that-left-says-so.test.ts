/**
 * A PORT THAT LEFT SAYS SO: one whose face changed ends by a reset, its next open under the other face hears why, and an ask on a port the island never opened gets one too.
 */
import { expect, test } from "vitest";
import { ofType, open, pump, realPort } from "./record-port-real-rig.js";
import { bootTestWiki, wikiSkip } from "./test-wiki.js";

test.skipIf(!!wikiSkip)("a-changed-face-says-so: the port that left with its face ends by a reset, an open under another face hears why, and the first face standing again opens anew and reads what moved", async () => {
  let face = { id: "alice" };
  const r = await realPort({ faceOf: () => face }, await bootTestWiki());
  const moves = async (text: string) => { await r.composite.put({ tiddler: { title: "Page", text } }, { kind: "tw-local", instanceId: "foreign" }); await pump(); };
  await moves("base"); await r.send(open);
  face = { id: "bob" };
  await moves("a peer's");   // the entry finds the face gone, and nothing else would say so
  expect(ofType(r.messages, "port:reset").map((msg) => msg.reason)).toEqual(["island-restarted"]);
  expect(ofType(r.messages, "port:changes")).toEqual([]);
  await r.send(open);
  expect(ofType(r.messages, "port:reset").at(-1)?.reason).toBe("face-changed");
  face = { id: "alice" };
  await r.send(open); await pump();
  expect(ofType(r.messages, "port:snapshot").at(-1)?.records.find((record) => record.title === "Page")?.fields["text"]).toBe("a peer's");
  await r.close();
});

test.skipIf(!!wikiSkip)("an-ask-on-no-port-gets-an-answer: an island that holds no such port asks its holder to open again; CONTROL a closed port stays silent to its close", async () => {
  const island = await realPort({}, await bootTestWiki());
  await island.send({ type: "port:close", portId: "p" });
  expect(island.messages).toEqual([]);
  await island.send({ type: "port:ask", portId: "p", askId: "l", kind: "load", subject: "Page" } as never);
  expect(ofType(island.messages, "port:reset").map((msg) => msg.portId)).toEqual(["p"]);
  await island.close();
});
