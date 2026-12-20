import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { diskDoors } from "../.claude-plugin/hooks/lares-hear-disk.mjs";
import { hearOnce, summonedOf } from "../.claude-plugin/hooks/lares-hear-core.mjs";

const tid = (title, fields, text) => `title: ${title}\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${text}`;

test("one hearing from a scratch projection, no house standing: first lays the cursor, then a moved sibling and a msg read once", () => {
  const root = mkdtempSync(join(tmpdir(), "ear-"));
  const spirit = join(root, "realms", "forge", "wikis", "forge", "ha.ka.ba", "shrine", "spirit", "pet");
  const put = (path, text) => { mkdirSync(join(path, ".."), { recursive: true }); writeFileSync(path, text); };
  const base = "lar:///ha.ka.ba/shrine/spirit/pet";
  put(join(spirit, "a.b.c.tid"), tid(`${base}/a.b.c`, {}, "orders"));
  put(join(spirit, "x.y.z.tid"), tid(`${base}/x.y.z`, {}, "sibling v1"));
  const at = summonedOf({ LARES_SUMMONED: `pet@lar://forge/ha.ka.ba/shrine/spirit/pet/a.b.c` });
  const doors = diskDoors(root);
  hearOnce(at, doors);
  put(join(spirit, "x.y.z.tid"), tid(`${base}/x.y.z`, {}, "sibling v1\nsibling v2"));
  put(join(spirit, "msg", "hear", "m1.tid"), tid(`${base}/msg/hear/m1`, { "msg-to": `${base}`, "msg-from": "lar:///ha.ka.ba/shrine/spirit/other", note: "hello ear" }, ""));
  const { block } = hearOnce(at, doors);
  assert.match(block, /sibling x\.y\.z.*sibling v2/);
  assert.match(block, /hello ear/);
  assert.deepEqual(hearOnce(at, doors), { block: null, pending: 0 }, "handed once, the cursor moved");
});
