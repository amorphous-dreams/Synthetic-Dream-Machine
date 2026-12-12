/**
 * The runner side of the browser-ci JOIN EXCHANGE (see the header of tools/browser-ci.sh).
 *
 * A browser profile joins the node's face through the fleet-join door: the node offers, the page mints a request,
 * the node answers, the page lands the answer. The runner holds no Docker, so the host driver
 * (`browser-ci.sh qa-join …`) carries the node's two acts. One join runs two legs under one fresh id:
 *
 *   requestOffer()            prints `JOIN-OFFER <id>`, waits for `<id>.offer` (or `<id>.refused`)
 *   requestAnswer(id, req)    writes `<id>.request` whole, prints `JOIN-REQUEST <id>`, waits for `<id>.answer`
 *   pageRequest(page, offer)  pastes the offer into the page's door and reads back the request the page minted
 *   joinThroughPage(page)     the three above in order: it answers the node's answer, NOT yet pasted, so the
 *                             caller marks the standing document first and then calls `pasteAnswer`
 *
 * The page's door: `#admit-paste` takes the pasted file, `#admit-apply` applies it, `#admit-status` names the
 * outcome (`✓ request minted …` with the request in the textarea, `✓ answer landed …` before the reload, or `✗ …`).
 * Each wait ends on an event: a leg's file landing in the exchange directory (the watch stands before the first read),
 * or the page's own DOM. No bound cuts a wait; the outer runner's cancellation ends a run that never completes, and that
 * run reads incomplete, never refused.
 */
import { randomBytes } from "node:crypto";
import { watch } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** The host or the page refused a leg. The message names which. */
export class JoinRefused extends Error {
  constructor(message) { super(message); this.name = "JoinRefused"; }
}

const exchangeDir = (dir) => {
  if (!dir) throw new JoinRefused("JoinRefused: BROWSER_CI_EXCHANGE stands unset; run through `browser-ci.sh qa-join`");
  return dir;
};

/**
 * Wait for `<id>.<want>` or `<id>.refused`; answer the parsed JSON of the first, throw on the second. The watch on the
 * exchange directory stands BEFORE the first read, so a file that lands between the read and the wait still wakes it; the
 * host writes each file whole (tmp + mv), so one event names a complete file.
 */
async function awaitLeg(dir, id, want, kind) {
  const read = (name) => readFile(join(dir, name), "utf8").catch(() => null);
  let wake = () => {};
  let stirred = false;
  const watcher = watch(dir, () => { stirred = true; wake(); });
  watcher.on("error", () => { stirred = true; wake(); });
  try {
    for (;;) {
      stirred = false;
      const refused = await read(`${id}.refused`);
      if (refused !== null) throw new JoinRefused(`JoinRefused: ${refused.trim()}`);
      const text = await read(`${id}.${want}`);
      if (text !== null) {
        let value;
        try { value = JSON.parse(text); } catch { throw new JoinRefused(`JoinRefused: the host's ${want} does not read as JSON: ${text.slice(0, 80)}`); }
        if (value?.kind !== kind) throw new JoinRefused(`JoinRefused: the host's ${want} names kind ${JSON.stringify(value?.kind)}, not ${kind}`);
        return value;
      }
      if (!stirred) await new Promise((resolve) => { wake = resolve; });
    }
  } finally { watcher.close(); }
}

/**
 * Wait on the page's own word across reloads: the function's first truthy answer ends the wait. A navigation that swaps
 * the document under the wait re-asks on the new document once it loads; a closed page throws. Silence stays pending.
 */
export async function untilPage(page, fn, arg) {
  for (;;) {
    try { return await (await page.waitForFunction(fn, arg, { timeout: 0 })).jsonValue(); }
    catch (e) {
      if (page.isClosed() || !/context was destroyed|navigat/i.test(String(e?.message ?? e))) throw e;
      await page.waitForLoadState("domcontentloaded", { timeout: 0 });
    }
  }
}

/** Leg one: ask the host for a fresh offer from the node. Answers `{ id, offer }`. */
export async function requestOffer({ dir = process.env.BROWSER_CI_EXCHANGE } = {}) {
  const at = exchangeDir(dir);
  const id = randomBytes(16).toString("hex");
  console.log(`JOIN-OFFER ${id}`);
  return { id, offer: await awaitLeg(at, id, "offer", "fleet-join-offer") };
}

/** Leg two: hand the host the request the page minted; answers the node's signed answer. */
export async function requestAnswer(id, request, { dir = process.env.BROWSER_CI_EXCHANGE } = {}) {
  const at = exchangeDir(dir);
  if (!/^[a-z0-9-]{1,64}$/.test(id)) throw new JoinRefused(`JoinRefused: the join id must be 1-64 lowercase letters, digits or dashes, got "${id}"`);
  if (request?.kind !== "fleet-join-request") throw new JoinRefused(`JoinRefused: the page's request names kind ${JSON.stringify(request?.kind)}, not fleet-join-request`);
  // Written whole: the host reads `<id>.request` only after the line below, and the rename lands it at once.
  await writeFile(join(at, `${id}.request.part`), JSON.stringify(request, null, 2) + "\n", { mode: 0o644 });
  await rename(join(at, `${id}.request.part`), join(at, `${id}.request`));
  console.log(`JOIN-REQUEST ${id}`);
  return awaitLeg(at, id, "answer", "fleet-join-answer");
}

/** Paste the offer into the page's door; answer the request the page minted, or throw the page's own refusal. */
export async function pageRequest(page, offer) {
  await page.locator("#admit-paste").fill(JSON.stringify(offer, null, 2));
  await page.locator("#admit-apply").click();
  const handle = await page.waitForFunction(() => {
    const status = document.querySelector("#admit-status")?.textContent ?? "";
    if (status.startsWith("✗")) return { refused: status };
    if (!status.startsWith("✓ request minted")) return false;
    return { request: document.querySelector("#admit-paste")?.value ?? "" };
  }, undefined, { timeout: 0 });
  const read = await handle.jsonValue();
  if (read.refused) throw new JoinRefused(`JoinRefused: the page minted no request: ${read.refused}`);
  try { return JSON.parse(read.request); }
  catch { throw new JoinRefused(`JoinRefused: the page's request does not read as JSON: ${read.request.slice(0, 80)}`); }
}

/** Offer, request, answer: the whole exchange short of the landing. Answers `{ offer, request, answer }`. */
export async function joinThroughPage(page) {
  const { id, offer } = await requestOffer();
  const request = await pageRequest(page, offer);
  const answer = await requestAnswer(id, request);
  return { offer, request, answer };
}

/** Paste the answer and apply it: the page lands it, stashes the admit it carries, and reloads into boot. */
export async function pasteAnswer(page, answer) {
  await page.locator("#admit-paste").fill(JSON.stringify(answer, null, 2));
  await page.locator("#admit-apply").click();
}
