/**
 * cut-move: a vessel stops hard while a shared book moves to its home at another Nexus, with one record over and the rest still to come.
 *
 * A suite loads this ahead of one vessel, FIRST among its `NODE_OPTIONS` imports: a module another import already read never passes here. It names a file in `LAR_CUT_MOVE`. The first move writes how many
 * records stood to go into that file and kills the process, as a power cut does. While the file stands, moves run whole. A seam that
 * moved throws at the vessel's boot.
 */
import { existsSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

const file = process.env["LAR_CUT_MOVE"], SEAM = "await home.backend.store(at, event.records)";
if (file) {
  globalThis.__cutMove = async (home, at, records) => {
    if (existsSync(file)) return;
    await home.backend.store(at, records.slice(0, 1)); await home.backend.flush([at]);
    writeFileSync(file, String(records.length)); process.kill(process.pid, "SIGKILL");
  };
  registerHooks({ load(url, context, next) {
    const loaded = next(url, context);
    if (!url.endsWith("lararium-keyhive/dist/src/repo-homes.js")) return loaded;
    const source = String(loaded.source);
    if (source.split(SEAM).length !== 2) throw new Error(`cut-move: ${url} no longer holds one "${SEAM}"`);
    return { ...loaded, source: source.replace(SEAM, `await (globalThis.__cutMove(home, at, event.records)).then(() => home.backend.store(at, event.records))`) };
  } });
}
