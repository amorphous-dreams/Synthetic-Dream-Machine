/** A face's persona plane rests in the catalog as a private home, on every vessel; its siblings rest there as ordinary bags. */
import { expect, test } from "vitest";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { personaBagIdFor, personaSiblingBagIds } from "../src/persona-scope.js";
import { planeRegistrar, registerPersonaPlanes, registerProvenPlanes } from "../src/plane-registration.js";
import { plainField } from "../src/stored-value.js";

test("the persona plane registers private and only where a proof vouched for its url; a proven sibling registers as a bag", async () => {
  const repo = openRepo({ backend: new MemoryBackend() }), catalog = await repo.create<LarDoc>(emptyLarDoc());
  const mine = `0x${"ab".repeat(32)}`, other = `0x${"cd".repeat(32)}`, register = planeRegistrar(catalog, () => "public");
  registerPersonaPlanes([{ personaGroupId: mine, url: "automerge:mine" }, { personaGroupId: other, url: "automerge:unproven" }], new Map([[mine, "automerge:mine"], [other, "automerge:another"]]), () => register);
  const ids = personaSiblingBagIds(personaBagIdFor(mine))!;
  expect(registerProvenPlanes(register, mine, { circles: "automerge:circles", identities: null, sessions: null, intents: "automerge:intents" })).toEqual([ids.circles, ids.intents]);
  const kind = (bag: string): unknown => { const entry = catalog.doc()!.tiddlers[bag]; return entry === undefined ? "absent" : [plainField(entry, "kind"), plainField(entry, "cap-tier") ?? null]; };
  await expect.poll(() => kind(ids.intents)).toEqual(["registry", "public"]);
  expect(kind(personaBagIdFor(mine)), "a private home never wears a public tier").toEqual(["private-synced", null]);
  expect([kind(personaBagIdFor(other)), kind(ids.identities)]).toEqual(["absent", "absent"]);
});
