#!/usr/bin/env node
/** Residency decisions may read a mirror grant or the record's kind, never title families. */
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { PROJECTION_FILTER_TEXT } from "../packages/lararium-mesh/dist/projection-filter.js";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const forbiddenFilter = /bags\/|daemon|nexus-handles|swarm|hand-store|dreamnet|realm-bag|ledger\/|local\.vm/i;
for (const [name, text] of Object.entries(PROJECTION_FILTER_TEXT)) {
  if (forbiddenFilter.test(text)) throw new Error(`ProjectionFilter ${name} still names residency by title`);
}
const decisionFiles = [
  ["packages/lararium-node/src/disk-projector.ts", /isControlPlaneUri|isDaemonCanonWithheld|isVolatileVmUri|isBagManifestUri|isRealmBagAnnounceUri|isNexusHandlesUri|neverProjects|NeverProjectedPathRefusal|declaresNoProjection/],
  ["packages/lararium-node/src/bag-paths.ts", /isBagManifestUri|isRealmBagAnnounceUri|isNexusHandlesUri|isControlPlaneUri|isDaemonCanonWithheld|isVolatileVmUri/],
  ["packages/lararium-mesh/src/kahua-stage.ts", /isControlPlaneUri|isDaemonCanonWithheld|isBagManifestUri|isRealmBagAnnounceUri|isNexusHandlesUri/],
  ["packages/lararium-node/src/kahua-door.ts", /isControlPlaneUri|isDaemonCanonWithheld|isBagManifestUri|isRealmBagAnnounceUri|isNexusHandlesUri/],
  ["packages/lararium-tw5/src/action-handler.ts", /projectionWithheld|isControlPlaneUri|isDaemonCanonWithheld|isBagManifestUri|isRealmBagAnnounceUri|isNexusHandlesUri|neverProjects|NeverProjectedPathRefusal/],
  ["packages/lares-cli/src/ingest-core.ts", /projectionWithheld|isControlPlaneUri|isDaemonCanonWithheld|neverProjects|NeverProjectedPathRefusal/],
];
for (const [path, pattern] of decisionFiles) {
  const text = read(path);
  const match = pattern.exec(text);
  if (match) throw new Error(`${path} still decides residency from title logic: ${match[0]}`);
}

// THE SECRET HOME (placement over patterns, item A): every secret-family write lands through the secret handle, the place's
// own hive takes the home before any write and rests it sealed, each shore keeps the home on its vessel, and no recipe or mirror names it.
const ceremony = read("packages/lararium-keyhive/src/ceremony-core.ts");
for (const writer of ["writeDyad(doc", "writeGroupSecretSeal(doc"]) {
  let at = ceremony.indexOf(writer);
  while (at >= 0) {
    // The nearest write opener above it, a mesh door (`landX(handle, …`) or a bare `handle.change(`: only the secret home's door passes.
    const opener = [...ceremony.slice(0, at).matchAll(/\bland\w*\(\s*\w+|\b\w+\.change\(/g)].at(-1)?.[0] ?? "no opener";
    if (!/^landSecret\(\s*secretHandle$/.test(opener)) throw new Error(`ceremony-core: ${writer.slice(0, -4)} lands outside the secret home's door (${opener})`);
    at = ceremony.indexOf(writer, at + 1);
  }
}
if (/flushCapEvents\([^,]+,\s*daemonHandle/.test(ceremony)) throw new Error("ceremony-core: cap events flush into the daemon document");
for (const [path, needle] of [
  // The place's own hive takes the secret home as its home before the first word, on each shore; that hive rests it sealed.
  ["packages/lararium-node/src/secret-home-store.ts", "beginsAtPlace(repo, address.documentId);\n  return standSecretHome(repo, address);"],
  ["packages/lararium-browser/src/open-browser-vessel.ts", "bindBrowserPlace(repo, (documentId) => { secretHomes.add(documentId); hives.begins(documentId, null); });"],
  // Each shore tells its wiki islands the secret home stays on this vessel.
  ["packages/lararium-node/src/open-node-vessel.ts", "(deviceDocs.has(documentId) || documentIdOfUrl(secretHome?.url) === documentId)"],
  ["packages/lararium-browser/src/open-browser-vessel.ts", "(vesselOnly.has(documentId) || secretHomes.has(documentId))"],
]) if (!read(path).includes(needle)) throw new Error(`${path} lost its secret-home seat: ${needle}`);
for (const path of ["packages/lararium-mesh/src/wiki-recipe.ts", "packages/lararium-node/src/bag-paths.ts", "packages/lararium-tw5/src/daemon-vm-core.ts", "packages/lararium-node/src/disk-projector.ts"]) {
  if (/SECRET_HOME_ID|bags\/secret/.test(read(path))) throw new Error(`${path} names the secret home: no recipe or mirror may`);
}
console.log("placement-residency-witness: the secret home takes every secret write, rests sealed, and no recipe, mirror or peer reaches it");

// ── THE ANSWER HOME: a verb's answers rest in no document, so none can reach a mirror by placement ────────────────────
// Outcomes and their effect index title under the answer home (`answer-home`: memory alone), which no recipe composes and
// no mirror names; the daemon wiki's mirrors (working top, face canon, kahua stage) name neither it nor the daemon document.
// The vessel's control document burned whole: no source names its id (spelled from its parts, so the census reads none here).
const burnedId = ["CONTROL", "_HOME_ID"].join("");
for (const path of ["packages/lararium-mesh/src/lar-uris.ts", "packages/lararium-mesh/src/index.ts", "packages/lararium-mesh/src/secret-home.ts", "packages/lararium-mesh/src/register-bags.ts", "packages/lararium-tw5/src/daemon-vm-core.ts", "packages/lararium-tw5/src/sovereign-kernel.ts", "packages/lararium-node/src/open-node-vessel.ts", "packages/lararium-node/src/uds-channel/seat.ts"]) {
  if (read(path).includes(burnedId)) throw new Error(`${path} names the burned control home`);
}
if (/AutomergeDocStore|repo\.(create|find|import)/.test(read("packages/lararium-mesh/src/answer-home.ts"))) throw new Error("answer-home stands a document: the answers rest in memory alone");
const mesh = await import("../packages/lararium-mesh/dist/index.js");
const { daemonDiskMirrors } = await import("../packages/lararium-node/dist/src/bag-paths.js");
const families = {
  outcomes: mesh.OUTCOME_URI_PREFIX, effects: mesh.EFFECT_URI_PREFIX,
};
for (const [family, prefix] of Object.entries(families)) {
  if (typeof prefix !== "string" || !prefix.startsWith(`${mesh.ANSWER_HOME_ID}/`)) throw new Error(`answer family ${family} titles outside the answer home: ${prefix}`);
}
// The fixed-title families (lease slots, device pointers) title under the vessel's state, its secret home.
// The place's floor accepts rest beside the floor's registry in its daemon document, which stands before any face.
if (typeof mesh.FLOOR_ACCEPT_PREFIX !== "string" || !mesh.FLOOR_ACCEPT_PREFIX.startsWith(mesh.FLOOR_REGISTRY_ROOT)) throw new Error(`floor accepts title outside the floor's registry: ${mesh.FLOOR_ACCEPT_PREFIX}`);
const stateFamilies = { "lease epochs": mesh.leaseEpochPrefix("witness"), "daemon slots": mesh.DAEMON_SLOT_TITLE_ROOT, "daemon canons": mesh.DAEMON_CANON_TITLE_ROOT };
for (const [family, prefix] of Object.entries(stateFamilies)) {
  if (typeof prefix !== "string" || !prefix.startsWith(`${mesh.SECRET_HOME_ID}/`)) throw new Error(`state family ${family} titles outside the vessel state: ${prefix}`);
}
const PRIVATE_HOMES = new Set([mesh.ANSWER_HOME_ID, mesh.SECRET_HOME_ID, mesh.DAEMON_BAG_ID]);
const F = "123e4567-e89b-42d3-a456-426614174000";
const daemonRecipe = mesh.daemonRecipe({ wikiSlug: "daemon", canonBag: mesh.daemonFaceCanonBag(F) });
for (const slot of mesh.expandRecipe(daemonRecipe)) {
  if (slot === mesh.ANSWER_HOME_ID || slot === mesh.SECRET_HOME_ID) throw new Error(`the daemon recipe composes a private home: ${slot}`);
}
for (const face of [{ relation: F, segment: "witness" }, null]) {
  for (const mirror of daemonDiskMirrors({ projectionRoot: "/witness", canonBags: "/witness-absent", face, canon: face !== null, temp: true })) {
    if (PRIVATE_HOMES.has(mirror.bagId)) throw new Error(`a daemon mirror names a private home by placement: ${mirror.bagId} -> ${mirror.mirrorRoot}`);
  }
}
// Ward alerts and realm feeds do not append unread per-event ledger titles.
if (/WARD_AUDIT_URI_PREFIX|auditTitle/.test(read("packages/lararium-tw5/src/worker-data-verbs.ts"))) throw new Error("ward alert writes an audit title");
if (/REALM_FEED_RECEIPT_PREFIX|ledger\/realm-feed\//.test(read("packages/lararium-tw5/src/cabal-realm-verbs.ts"))) throw new Error("realm feed writes a receipt title");
// No remote summons channel stands: nothing titles a summons, and the dispatcher scans none.
if (/SUMMONS_URI_PREFIX|heedSummons/.test(read("packages/lararium-tw5/src/verb-dispatcher.ts") + read("packages/lararium-mesh/src/verb-tiddler.ts"))) throw new Error("a summons channel still stands");

// Each family's writer names its own home, never a wiki layer or the daemon document.
const familyWriters = [
  ["packages/lararium-tw5/src/verb-vm.ts", /await answers\.put\(entry, origin\)/, /daemon\.put\(/],
  ["packages/lararium-node/src/vessel-mailbox.ts", /updateCustodyRecord\("identity", MAILBOX_FILE/, /ANSWER_HOME_ID|DAEMON_BAG_ID/],
  // The hand's store records rest in the vessel's sealed custody record: the port's default road calls the seat's update door,
  // and each write updates the identity home's own record. The node composition hands the hand store door that record.
  ["packages/lararium-node/src/hand-store-wiki.ts", /updateCustodyRecord\(home, file, decide\)[\s\S]*io\.update\("identity", HAND_STORE_RECORDS_FILE/, /DAEMON_BAG_ID|ANSWER_HOME_ID|DocHandle/],
  ["packages/lararium-node/src/open-node-vessel.ts", /handStoreWiki: custodyHandStoreWiki\(\)/, /controlHandStoreWiki/],
  ["packages/lararium-keyhive/src/lease-frontier.ts", /storeForBag\(VESSEL_STATE_HOME\)/, /DAEMON_BAG_ID|ANSWER_HOME_ID/],
  // The verb door reads the vessel's answer store alone, never a wiki layer.
  ["packages/lararium-node/src/uds-channel/seat.ts", /const composite = opts\.answers;/, /wikiSlotUri\("daemon", "working"\)/],
];
for (const [path, must, mustNot] of familyWriters) {
  const text = read(path);
  if (!must.test(text)) throw new Error(`${path} no longer writes its family through its own home (${must})`);
  const stray = mustNot.exec(text);
  if (stray) throw new Error(`${path} writes a family where a mirror may read it: ${stray[0]}`);
}

// ── HOUSE-MINTED WRITERS INTO A MIRRORED DOCUMENT ─────────────────────────────────────────────────────────────────
// The crossroads bag mirrors to its canon source, so a record the house mints at runtime and writes into the crossroads
// board lands in the tracked tree. Each house-minted family rests on a board no recipe mounts: a realm announce on the
// realm-announce board, a plugin offering's announce and a floor release on the publication board, a handle card on the
// WHO board. No source writes one through a crossroads handle, no writer of an offering or a release names the crossroads
// document at all, and no reader folds one off a crossroads document.
const HOUSE_WRITERS = {
  writeRealmBagAnnounce: "a realm announce",
  writeOfferingAnnounce: "a plugin offering announce",
  writeFloorRelease:     "a floor release",
  writeHandleAnnounce:   "a handle card",
  announceToWhoFace:     "a handle card",
};
const HOUSE_READERS = ["publicRealmBooksFromDoc", "offeringAnnouncesFromDoc", "floorReleaseEntriesFromBoard", "offeringLookup", "ingestAnnounceDoc"];
const writerCall = new RegExp(`(\\w+)\\.change\\(\\s*\\(?\\w+\\)?\\s*=>\\s*\\{?\\s*(${Object.keys(HOUSE_WRITERS).filter((w) => w.startsWith("write")).join("|")})\\(`, "g");
const readerCall = new RegExp(`\\b(${HOUSE_READERS.join("|")})\\(\\s*(?:[\\w.]+,\\s*)?([\\w.]+)`, "g");
const sourceFiles = execSync("git ls-files 'packages/*/src/*.ts'", { cwd: new URL(".", root), encoding: "utf8" }).split("\n").filter(Boolean);
for (const path of sourceFiles) {
  const text = read(path);
  for (const m of text.matchAll(writerCall)) {
    if (/crossroads/i.test(m[1])) throw new Error(`${path} writes ${HOUSE_WRITERS[m[2]]} into the mirrored crossroads document: ${m[0]}`);
    if (/^write(OfferingAnnounce|FloorRelease)$/.test(m[2]) && /\bcrossroadsDocUrl\(|CROSSROADS_DOC_URI/.test(text)) {
      throw new Error(`${path} writes ${HOUSE_WRITERS[m[2]]} beside a crossroads handle: it rests on the publication board alone`);
    }
  }
  for (const m of text.matchAll(/announceToWhoFace\(\s*(\w+)/g)) {
    if (/crossroads/i.test(m[1])) throw new Error(`${path} writes a handle card into the mirrored crossroads document: ${m[0]}`);
  }
  for (const m of text.matchAll(readerCall)) {
    if (/crossroads/i.test(m[2])) throw new Error(`${path} folds a house-minted family off a crossroads document: ${m[0]}`);
  }
  // A dead residency field: placement decides disk, so no source stamps one.
  if (/["']disk-projection["']\s*:/.test(text)) throw new Error(`${path} stamps a disk-projection field, which no projector reads`);
}
const climb = read("packages/lararium-mesh/src/nexus-board-climb.ts");
if (!/materializeSharedLarDoc\(repo, realmAnnounceDocUrl\(nexusPubkey\)/.test(climb) || /crossroadsDocUrl/.test(climb)) {
  throw new Error("nexus-board-climb: the realm re-announce writes somewhere other than the realm-announce board");
}
for (const [path, needle] of [
  ["packages/lararium-node/src/open-node-vessel.ts", 'announceHandle:   await materializeSharedLarDoc(repo, realmAnnounceDocUrl(nexusPubkey)'],
  ["packages/lararium-node/src/open-node-vessel.ts", "announceDoc:   () => hermAnnounces.doc()"],
  ["packages/lararium-mesh/src/deterministic-doc.ts", "    realmAnnounceDocUrl(nexus),"],
  ["packages/lararium-mesh/src/federation-gate.ts", "keys.flatMap(nexusBoardUrls)"],
]) if (!read(path).includes(needle)) throw new Error(`${path} lost the realm-announce board's seat: ${needle}`);
// The publication board's seats: its two writers, every reader, and the gate that federates it.
for (const [path, needle] of [
  ["packages/lararium-node/src/commands/nexus-publish.ts", "const boardUrl = publicationDocUrl("],
  ["packages/lararium-node/src/commands/nexus-release.ts", "materializeSharedLarDoc(repo, publicationDocUrl("],
  ["packages/lararium-node/src/commands/nexus-offering-inspect.ts", "const boardUrl = publicationDocUrl("],
  ["packages/lararium-node/src/floor-porch.ts", "materializeSharedLarDoc(repo, publicationDocUrl(nexusPubkey)"],
  ["packages/lararium-node/src/open-node-vessel.ts", "materializeSharedLarDoc(repo, publicationDocUrl(nexusPubkey), \"board:publication\")"],
  ["packages/lararium-browser/src/open-browser-vessel.ts", "publicationHandle ??= await materializeSharedLarDoc(repo, publicationDocUrl(nexusPubkey)"],
  ["packages/lararium-mesh/src/deterministic-doc.ts", "    publicationDocUrl(nexus),"],
]) if (!read(path).includes(needle)) throw new Error(`${path} lost the publication board's seat: ${needle}`);
// The browser's face verbs write handle cards onto the WHO board the who-plane reads, never onto the crossroads document.
const whoResolver = /const resolveWhoBoard = [\s\S]*?materializeSharedLarDoc\(repo, (\w+)\(/.exec(read("packages/lararium-browser/src/open-browser-vessel.ts"));
if (whoResolver?.[1] !== "whoBoardDocUrl") throw new Error(`open-browser-vessel: the face verbs write handle cards onto ${whoResolver?.[1] ?? "no board"}, not the WHO board`);
// The daemon's born-from-source seeds rest in the shadow layer: each seed module lays its records through `seedShadows`.
for (const path of ["daemon-ui-tiddlers", "promote-ui-tiddlers", "daemon-persona-tiddlers", "daemon-circle-tiddlers", "daemon-roster-tiddlers", "daemon-intent-tiddlers", "daemon-flow-tiddlers"]) {
  if (!/seedShadows\(tw5, "/.test(read(`packages/lararium-tw5/src/${path}.ts`))) throw new Error(`${path}: a daemon seed writes outside the shadow layer`);
}
console.log("placement-residency-witness: projection and ingest decisions read placement, not title patterns; every verb answer rests in the unmirrored answer home (memory alone); no house-minted announce, offering, release, handle card or seed writes into a mirrored document");
