// engine-entry — the automerge engine entry the peak tools load: AUTOMERGE_ENTRY when set, else the engine
// packages/lararium-mesh resolves (the vendored pin), through its ESM fullfat node entry.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const cjs = createRequire(new URL("../../packages/lararium-mesh/package.json", import.meta.url)).resolve("@automerge/automerge");
export const ENTRY = process.env.AUTOMERGE_ENTRY ?? join(dirname(cjs), "..", "mjs", "entrypoints", "fullfat_node.js");
