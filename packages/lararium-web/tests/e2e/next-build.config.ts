/**
 * e2e/next-build.config: the page's own build with a keeper wire that speaks another protocol, as a later release would.
 */
import type { Plugin } from "vite";
import { KEEPER_PROTOCOL } from "@lararium/mesh/keeper-wire";
import base from "../../vite.config.js";

const next = (): Plugin => ({
  name: "lararium:e2e-next-keeper-protocol",
  transform: (code) => (code.includes(KEEPER_PROTOCOL) ? { code: code.replaceAll(KEEPER_PROTOCOL, "e2e".padEnd(64, "0")), map: null } : null),
});
const worker = base.worker as { plugins: () => Plugin[] };

export default { ...base, plugins: [...(base.plugins ?? []), next()], worker: { ...worker, plugins: () => [...worker.plugins(), next()] } };
