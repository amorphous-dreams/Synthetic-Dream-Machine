/**
 * rite-kukulu-mark — THE PERMANENT MARK'S FILE: `<house>/config/kukulu-permanent.json`, the head, image and branch of the last kūkulu
 * landing that read par. Two hands write it, through this one leaf: the rite at its own landing, and the raise hand
 * (tools/vulcan-raise.mjs) where it lands halves a rite left begun. The leaf imports node alone, so a host tool loads it unbuilt.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { PermanentMark } from "./rite-kukulu.js";

/** The mark's path under a house root. */
export const markPathOf = (house: string): string => join(house, "config", "kukulu-permanent.json");

/** The mark the file holds; null where no path names one, the file stands absent, or it reads no mark of that shape. */
export function readMarkAt(path: string | null): PermanentMark | null {
  if (path === null) return null;
  try {
    const m = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
    return typeof m["head"] === "string" && typeof m["image"] === "string" && typeof m["branch"] === "string" ? { head: m["head"], image: m["image"], branch: m["branch"] } : null;
  } catch { return null; }
}

/** Write the mark whole (a sibling file, then a rename), so no reader meets half a mark. */
export function writeMarkAt(path: string, mark: PermanentMark): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.next`, `${JSON.stringify(mark)}\n`);
  renameSync(`${path}.next`, path);
}
