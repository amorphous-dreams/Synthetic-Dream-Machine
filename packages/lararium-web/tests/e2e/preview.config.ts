/**
 * e2e/preview.config — the page's own preview, with a house's door for the pages its seed leaves out.
 *
 * The tracked seed names every canon page and ships the doors' alone; a house hands the rest over by CID (`floor-porch`), cut out of its
 * canon git (`houseCanonGit`). A preview holds no house, so this lends it that one door over the same reader: `GET /cas/<cid>` and
 * `POST /cas/pack`. A CID the seed names nowhere answers 404, as a house answers.
 */
import { execFileSync } from "node:child_process";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Plugin } from "vite";
import { assertPageFresh } from "../../built-from.js";
import base from "../../vite.config.js";

const REPO = resolve(import.meta.dirname, "../../../..");
const GENESIS = resolve(process.env["LAR_GENESIS"] ?? join(REPO, "genesis"));
/** Every canon page past the seed comes out of git. Where git does not answer, a page would wait for words that never come, so the
 *  preview refuses at its start: a forge bench's git answers only inside the forge container. */
function gitAnswers(): void {
  try { execFileSync("git", ["-C", REPO, "rev-parse", "--verify", "HEAD"], { stdio: ["ignore", "ignore", "pipe"], encoding: "utf8" }); }
  catch (error) { throw new Error(`preview-git-dark: git does not answer in ${REPO}, so no canon page could reach the walk (${String((error as { stderr?: string }).stderr || error).trim()})`, { cause: error }); }
}
/** The built packages load as they stand on disk, outside vite's own bundling of this file. */
const built = <T>(at: string): Promise<T> => import(pathToFileURL(join(REPO, "packages", at)).href) as Promise<T>;

function serveCanonPages(): Plugin {
  const stand = async () => {
    const { houseCanonGit } = await built<typeof import("../../../lararium-node/dist/src/canon-git-reader.js")>("lararium-node/dist/src/canon-git-reader.js");
    const { readVerifiedCasBlobFromFs } = await built<typeof import("../../../lararium-node/dist/src/node-cas.js")>("lararium-node/dist/src/node-cas.js");
    const pack = await built<typeof import("@lararium/mesh/cas-pack")>("lararium-mesh/dist/cas-pack.js");
    const cas = join(GENESIS, "cas"), git = houseCanonGit({ casDir: cas, genesisDir: GENESIS, checkouts: [REPO] });
    const held = new Map<string, Uint8Array | null>();   // each fresh browser asks for every page again, so git answers once
    const read = (cid: string): Uint8Array | null => {
      if (!held.has(cid)) held.set(cid, readVerifiedCasBlobFromFs(cid, cas) ?? git.bodyOf(cid));
      return held.get(cid)!;
    };
    return { pack, read };
  };
  let standing: ReturnType<typeof stand> | null = null;
  const answer = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const { pack, read } = await (standing ??= stand()), path = (req.url ?? "/").split("?")[0];
    const send = (parts: Uint8Array[]): void => {
      res.writeHead(200, { "content-type": "application/octet-stream", "content-length": parts.reduce((sum, part) => sum + part.byteLength, 0) });
      for (const part of parts) res.write(part);
      res.end();
    };
    if (req.method === "POST" && path === "/pack") {
      const ask: Buffer[] = [];
      for await (const part of req) ask.push(part as Buffer);
      const members: [string, Uint8Array][] = [];
      for (const [at, cid] of pack.readCasPackAsk(Buffer.concat(ask).toString("latin1")).entries()) {
        if (at % 64 === 0) await new Promise<void>((turn) => { setImmediate(turn); });   // the page's own files answer between reads
        const bytes = read(cid);
        if (bytes) members.push([cid, bytes]);
      }
      send([pack.casPackHeader(members), ...members.map(([, bytes]) => bytes)]);
      return;
    }
    const cid = /^\/([0-9a-f]{64})$/.exec(path ?? "")?.[1], bytes = cid ? read(cid) : null;
    if (bytes) send([bytes]); else { res.writeHead(404); res.end("not found"); }
  };
  return {
    name: "lararium:e2e-canon-pages",
    configurePreviewServer(server) {
      gitAnswers();
      assertPageFresh(join(REPO, "packages"), resolve(server.config.root, server.config.build.outDir));
      server.middlewares.use("/cas", (req, res, next) => { answer(req, res).catch(next); });
    },
  };
}

export default { ...base, plugins: [...(base.plugins ?? []), serveCanonPages()] };
