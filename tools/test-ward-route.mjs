// test-ward-route — a TEST HARNESS'S explicit ward and face routes for the `lares` processes it spawns (seat-harness#/the-ward).
//
// The product binary reads a ward act's route from its own terminal alone and never answers one from a file. A harness that drives
// the CLI with no terminal loads THIS module ahead of the binary (`node --import tools/test-ward-route.mjs lares.js …`), and it seats
// the published test route as that process's ward gatherer and new-face route, only in a `lares` CLI process and only under a root
// the harness staged (`.lar-test-scratch`); the e2e configs hand it to their children through NODE_OPTIONS. The binary then
// keeps the gatherer it finds seated. A vessel the rig stands under such a root takes a lent hand the same way. Nothing in the
// product imports this file.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

/** The seed of the card one scratch house keeps, by its identity folder: the same card `test-face-card.ts` grows. */
export const houseCardSeed = (identityDir) => new Uint8Array(createHash("sha256").update(`test-face-card:${identityDir}`).digest());

/** Seat the harness's published test route as a process's ward gatherer and new-face route, on the node package it hands in, with the
 *  card this scratch house keeps: grown from its path, the same card `test-face-card.ts` grows, so a later face finds it again. */
export function seatHarnessRoutes(node) {
  node.seatReadBackStandIn(true);
  node.seatWardGatherer(async () => [{ kind: "passphrase", passphrase: "test-founding-passphrase" }]);
  // A face the staged CLI founds binds under the same published test route (its face tree and its ward); the binary keeps a
  // face route it finds seated, as it keeps the ward gatherer.
  node.seatFaceRoute(async () => [{ t: 1, pins: [{ kind: "passphrase", passphrase: "test-founding-passphrase" }] }]);
  node.seatFaceCard(async ({ index }) => {
    const { faceFromCard } = await import(new URL("../packages/lararium-mesh/dist/face-card.js", import.meta.url).href);
    return faceFromCard(houseCardSeed(node.larIdentityDir()), index);
  });
}

// A `lares` CLI process alone: a daemon a suite stands seats no route here, so its own refusals stay what the product's are.
// The CLI runs as its built entry or its committed shim (`bin/lares.mjs`, the image's own entrypoint).
const cli = /lares-cli[\\/](?:dist[\\/]src[\\/]bin[\\/]lares\.js|bin[\\/]lares\.mjs)$/.test(process.argv[1] ?? "");
// The root a CLI reads: its `root=<dir>` param, as the CLI reads it, else LAR_ROOT.
const rootFlag = process.argv.find((x) => x.startsWith("root="))?.slice(5);
const root = rootFlag ?? process.env.LAR_ROOT;
const storageOverride = process.argv.some((x) => x.startsWith("storage="));
// Importing this module explicitly seats the harness. Container callers gate that import in test-container-route.sh
// and their test-only compose; non-container e2e harnesses also stage roots without the container signal.
if (cli && !storageOverride && root && existsSync(join(root, ".lar-test-scratch"))) {
  seatHarnessRoutes(await import(new URL("../packages/lararium-node/dist/src/index.js", import.meta.url).href));
  seatFoundingRoutes(await import(new URL("../packages/lares-cli/dist/src/commands/found.js", import.meta.url).href));
  // The card a person types back: this house's own, or the one `LAR_TEST_CARD_OF` names by the identity folder of the house that
  // founded the face, where the act runs on another device of that face. It answers the card's words, never whose hand types them.
  const { setFaceCardPrompt } = await import(new URL("../packages/lares-cli/dist/src/face-card-prompt.js", import.meta.url).href);
  const { coldKeyCode } = await import(new URL("../packages/lararium-mesh/dist/cold-key-card.js", import.meta.url).href);
  setFaceCardPrompt(async () => coldKeyCode(houseCardSeed(process.env.LAR_TEST_CARD_OF ?? join(root, "hearth", "identity"))));
}

// THE VESSEL A RIG STANDS under a root it staged: lend it a hand (`test-hand`), so an act a person's hand alone runs reaches a walk in
// a place whose socket table reads nothing. The vessel proves the route against its own keys at each ask, and a peer that reads as an
// AI still refuses. A suite's own process names neither entry, so it seats nothing here.
if (/lararium-node[\\/]dist[\\/]src[\\/]main\.js$/.test(process.argv[1] ?? "")) {
  const at = process.argv.indexOf("--root"), served = at < 0 ? process.env.LAR_ROOT : process.argv[at + 1];
  if (served && existsSync(join(served, ".lar-test-scratch"))) {
    const { seatTestHand } = await import(new URL("../packages/lararium-node/dist/src/test-hand.js", import.meta.url).href);
    seatTestHand([{ kind: "passphrase", passphrase: "test-founding-passphrase" }]);
  }
}

/**
 * Seat the published test route as the founding's own two seams, on the CLI's found module (the binary imports the same file, so
 * it finds them seated): the route a founding binds at birth, so a staged root needs no custody seeded before its founding, and
 * the route a standing tree opens by (a place's lift, a stopped founding's resume, a late face), where no terminal answers.
 */
export function seatFoundingRoutes(found) {
  found.setFoundingRoute(async () => [{ t: 1, pins: [{ kind: "passphrase", passphrase: "test-founding-passphrase" }] }]);
  found.setFoundingResumeRoute(async () => [{ kind: "passphrase", passphrase: "test-founding-passphrase" }]);
}
