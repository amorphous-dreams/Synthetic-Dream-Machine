/**
 * browser-ci smoke: the page the node serves boots a vessel in the runner's Chromium.
 * Run through the runner: `tools/browser-ci.sh qa node tools/browser-ci-smoke.mjs`.
 *
 * Two named refusals, each with exit 1:
 *   InsecureContext  the page reads isSecureContext !== true (a browser withholds Web Locks and crypto.subtle there)
 *   VesselNotLive    the vessel panel's status reading never reads "live — …"; the reading's own text prints
 * `join` mode (`tools/browser-ci.sh qa-join node tools/browser-ci-smoke.mjs join`): after the page boots, join the
 * node's face through the fleet-join door over the join exchange (the node offers, the page mints its request, the
 * node answers), paste the answer, and wait on DOM state. It prints `joined: …` with the status reading when the vessel
 * reboots live on the face the answer named, else a named stop and exit 1:
 *   JoinRefused      the host or the page refused a leg of the exchange
 *   JoinNotTaken     the page's admit line or status reading names a refusal; the page's own text prints
 * Every wait ends on the page's own DOM or an exchange file landing. A run its outer runner cancels reads INCOMPLETE:
 * the cancel says only that the page had not yet said, never that it refused.
 */
import { chromium } from "playwright";
import "./core-ward.mjs";
import { joinThroughPage, pasteAnswer, untilPage, JoinRefused } from "./browser-ci-join.mjs";
// The published test route answers the custody form a fresh vessel raises (a harness door; never a person's passphrase).
import { armTestCustody } from "../packages/lararium-node/dist/probes/browser-test-custody.js";

const URL_ = process.env.LARES_URL ?? "http://localhost:4321";

/** In the page: the vessel panel's status reading once it reads live or names a boot failure, else false. */
const settledStatusReading = () => {
  const reading = [...document.querySelectorAll(".line")].find((r) => (r.querySelector(":scope > .k")?.textContent ?? "").trim() === "status");
  const text = (reading?.querySelector(":scope > .v")?.textContent ?? "").trim();
  return text.startsWith("live") || text.includes("boot failed:") ? { reading: text } : false;
};

/** Join the node's face through the page's paste door, and report what the page did with the answer. */
async function join(page) {
  // The page dials the relay its own origin answers with: a join needs LARES_URL to name a hearth's own page (its banner prints it).
  const key = (await page.locator("#vessel-key").innerText()).trim();
  let answer;
  try { ({ answer } = await joinThroughPage(page)); }
  catch (e) { if (e instanceof JoinRefused) { console.error(`${e.message} (device=${key})`); return 1; } throw e; }
  await page.evaluate(() => { globalThis.__smokeBeforeLand = true; });
  await pasteAnswer(page, answer);
  // A landed answer stashes the admit it carries and RELOADS the page (the marker set above leaves with the unloaded document);
  // a refused paste names itself in the admit line and stays. Either word ends the wait.
  const landing = await untilPage(page, () => {
    if (globalThis.__smokeBeforeLand !== true) return { reloaded: true };
    const line = (document.querySelector("#admit-status")?.textContent ?? "").trim();
    return line.startsWith("\u2717") ? { refused: line } : false;
  });
  if (landing.refused) { console.error(`JoinNotTaken: device=${key} admit-line="${landing.refused}"`); return 1; }
  const { reading } = await untilPage(page, settledStatusReading);
  if (!reading.startsWith("live")) { console.error(`JoinNotTaken: device=${key} status="${reading}"`); return 1; }
  // The face the page persisted must match the one the answer's device edge named (the join TOOK, beyond a bare landing).
  const edge = answer.edge;
  const joined = await page.evaluate(async () => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open("lares:vessel"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    try {
      if (!db.objectStoreNames.contains("bootstrap")) return null;
      return await new Promise((ok, no) => { const r = db.transaction("bootstrap", "readonly").objectStore("bootstrap").get("social-bootstrap"); r.onsuccess = () => ok(r.result ?? null); r.onerror = () => no(r.error); });
    } finally { db.close(); }
  }).catch(() => null);
  const faceJoined = joined?.personaKelPrefix === edge.personaKelPrefix && joined?.signerDid === edge.signerDid;
  if (!faceJoined) { console.error(`JoinNotTaken: device=${key} status="${reading}" the page persisted no face binding matching the answer`); for (const t of trace) console.error(t); return 1; }
  // The connection reading (a page build that paints one) reads connected or names a refusal; a build that paints none beside its
  // live status reading reports none. A painted reading that has not yet said leaves the wait pending.
  const { conn } = await untilPage(page, () => {
    const el = document.querySelector('[data-live-status="connection"]');
    if (!el) return { conn: "" };
    const text = (el.textContent ?? "").trim();
    return /^connected/.test(text) || /gate-unreachable|disconnected|refus|denied/i.test(text) ? { conn: text } : false;
  });
  if (/^connected/.test(conn)) { console.log(`joined: device=${key} status="${reading}" face=joined connection="${conn}"`); return 0; }
  if (conn === "") { console.log(`joined: device=${key} status="${reading}" face=joined connection=unreported (this page build paints no connection reading)`); return 0; }
  console.error(`JoinNotTaken: device=${key} status="${reading}" connection="${conn}"`);
  return 1;
}

const trace = [];
const browser = await chromium.launch({ args: ["--no-sandbox"] });
let code = 0;
try {
  const page = await browser.newPage();
  await armTestCustody(page, "browser-ci-smoke");
  page.on("console", (m) => { if (/\[vessel\]|\[face-join\]|\[lararium-browser\]|\[dyad\]/.test(m.text())) trace.push(m.text()); });
  await page.goto(URL_, { waitUntil: "domcontentloaded" });
  const secure = await page.evaluate(() => globalThis.isSecureContext);
  if (secure !== true) {
    console.error(`InsecureContext: ${URL_} reads isSecureContext=${String(secure)}`);
    code = 1;
  } else {
    // The arrival page may reload under us; the wait re-asks on each new document and ends on the reading's own word.
    const { reading } = await untilPage(page, settledStatusReading);
    if (!reading.startsWith("live")) {
      console.error(`VesselNotLive: status reading reads "${reading}"`);
      code = 1;
    } else {
      console.log(`live: ${URL_} isSecureContext=true status="${reading}"`);
      if (process.argv[2] === "join") code = await join(page);
    }
  }
} finally {
  await browser.close();
}
process.exit(code);
