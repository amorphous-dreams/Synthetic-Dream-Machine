/**
 * landed-read — THE LANE'S HEADS, READ BY THE HOST (forge-hand.hum.heads-arrive-as.data): the vessel reads no git, so the host's
 * hand (`tools/hum-heads.mjs`) reads the branch heads here and hands them to the hum as data. Node built-ins alone, so the host
 * hand loads this file straight from the checkout.
 */
import { execFileSync } from "node:child_process";

/**
 * THE LANE'S HEADS ARRIVE AS DATA (forge-hand.hum.heads-arrive-as.data): a bare `lares spirit hum <pet>` gates its landed fold on
 * every sha the lane's arms stand at, a continuing round reading unlanded until its `lane-head` fact names the latest. The vessel
 * reads no git for them: the host's hand (`tools/hum-heads.mjs`) reads them here and hands them over as `heads=<sha,…>`; a hum
 * naming none reads the fact's own heads.
 */
export const LANE_HEAD_SHA = /^[0-9a-f]{7,64}$/;

/** The shas a `heads=` word names (comma or space separated), each once, in order; null where one reads no sha. Pure. */
export function headsOfWord(word: string): string[] | null {
  const shas = [...new Set(word.split(/[\s,]+/).map((s) => s.trim().toLowerCase()).filter((s) => s !== ""))];
  return shas.every((sha) => LANE_HEAD_SHA.test(sha)) ? shas : null;
}

/** THE HOST'S HEADS READ: the shas every `origin/bench/<lane>/<bearing>` and local `bench/<lane>/<bearing>` stands at, in the checkout. */
export const headsReadIn = (root: string) => (lane: string): string[] => {
  let out = "";
  try { out = execFileSync("git", ["-C", root, "for-each-ref", "--format=%(objectname)", `refs/remotes/origin/bench/${lane}/`, `refs/heads/bench/${lane}/`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { /* no such branch */ }
  return [...new Set(out.split("\n").map((sha) => sha.trim()).filter((sha) => sha !== ""))];
};
