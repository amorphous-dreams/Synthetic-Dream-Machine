/**
 * wikis-beside-ports — each wiki beside the face rides a transport and a binding of its own through the vessel's doors.
 */
import { expect, test } from "vitest";
import { makeWikiPorts } from "../src/page/wikis-beside-ports.js";

function rig() {
  const placed: Array<{ surface: string; binding: string; msg: any }> = []; const closed: string[] = []; const woken: string[] = [];
  let n = 0; let up = true;
  const ports = makeWikiPorts({
    vessel: () => up ? {
      place: (surface, binding, msg) => { placed.push({ surface, binding, msg }); return { ok: true } as never; },
      close: (binding) => { closed.push(binding); },
      openWiki: async (surface) => { woken.push(surface); return surface === "locked" ? "the wiki stays shut" : null; },
    } : null,
    actor: () => "did:key:me", mint: () => `id-${++n}`,
  });
  return { ports, placed, closed, woken, down: () => { up = false; } };
}

test("each wiki takes its own binding and port id, and sends under its own word", () => {
  const r = rig();
  const camp = r.ports.options.port("camp"), yard = r.ports.options.port("yard");
  expect(camp.portId).not.toBe(yard.portId);
  expect(camp).toMatchObject({ wikiUri: "camp", actor: "did:key:me", width: "full" });
  camp.transport.send({ type: "port:open", portId: camp.portId } as never);
  yard.transport.send({ type: "port:open", portId: yard.portId } as never);
  expect(r.placed.map(({ surface }) => surface)).toEqual(["camp", "yard"]);
  expect(new Set(r.placed.map(({ binding }) => binding)).size).toBe(2);
  expect(r.ports.bindings().sort()).toEqual(r.placed.map(({ binding }) => binding).sort());
});

test("a reply reaches the wiki its binding names and no other", () => {
  const r = rig();
  const camp = r.ports.options.port("camp"), yard = r.ports.options.port("yard");
  const campHeard: any[] = [], yardHeard: any[] = [];
  camp.transport.onMessage((message) => campHeard.push(message));
  yard.transport.onMessage((message) => yardHeard.push(message));
  const [campBinding] = r.ports.bindings();
  expect(r.ports.deliver(campBinding!, { type: "port:snapshot", portId: camp.portId, i: 1, n: 1, records: [] })).toBe(true);
  expect(campHeard.map((message) => message.type)).toEqual(["port:snapshot"]);
  expect(yardHeard).toEqual([]);
  // The face's own binding belongs to the page's first transport: nothing here takes it.
  expect(r.ports.deliver("the-face-binding", { type: "port:snapshot" })).toBe(false);
});

test("a wake asks the vessel by the wiki's word, and a release closes that wiki's binding alone", async () => {
  const r = rig();
  expect(await r.ports.options.wake("camp")).toBeNull();
  expect(await r.ports.options.wake("locked")).toBe("the wiki stays shut");
  expect(r.woken).toEqual(["camp", "locked"]);
  r.ports.options.port("camp"); r.ports.options.port("yard");
  const [campBinding, yardBinding] = r.ports.bindings();
  r.ports.options.released("camp");
  expect(r.closed).toEqual([campBinding]);
  expect(r.ports.bindings()).toEqual([yardBinding]);
  r.down();
  expect(await r.ports.options.wake("camp")).toBe("vessel-absent");
});

test("another vessel under the tab reopens every wiki's port by the adaptor's own reset", async () => {
  const r = rig();
  const camp = r.ports.options.port("camp");
  const heard: any[] = [];
  camp.transport.onMessage((message) => heard.push(message));
  r.ports.rebound("tab-took-the-floor");
  await new Promise((resolve) => setTimeout(resolve, 5));
  expect(heard).toEqual([{ type: "port:reset", portId: camp.portId, reason: "tab-took-the-floor" }]);
});
