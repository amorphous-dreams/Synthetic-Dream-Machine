/**
 * face-facets-guard — the organs stay apart: the daemon rides a face's facets as its own sovereign document, and no path hands
 * the sensorium to a facet.
 *
 * Each red stands beside a CONTROL.
 */
import { describe, expect, test } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { generateAutomergeUrl } from "@automerge/automerge-repo";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { isSovereignBag } from "@lararium/mesh/mesh-palace";
import { personaMembershipEntries } from "@lararium/mesh/persona-planes";
import { faceFleetFacets } from "../src/face-fleet-view.js";

const groupA = "0x" + "55".repeat(16);

function vessel() {
  const daemon = generateAutomergeUrl();
  const boot: Record<string, { text?: string }> = { [DAEMON_BAG_ID]: { text: daemon } };
  for (const e of personaMembershipEntries({ personaGroupId: groupA, url: generateAutomergeUrl() })) boot[e.title] = e.text == null ? {} : { text: e.text };
  return { daemon, boot };
}

describe("the organs stay apart", () => {
  test("RED (guard): the facet list holds the daemon as one document of its own, and the daemon stays sovereign", () => {
    const v = vessel();
    const facets = faceFleetFacets(v.boot, groupA)!;
    expect(facets.documents.filter((d) => d.name === "daemon")).toEqual([{ name: "daemon", document: v.daemon, layer: "plane" }]);
    expect(isSovereignBag("daemon")).toBe(true);
  });

  test("RED (guard): no source file hands a sensorium url to the facet builders; CONTROL: the scanner sees a planted call", () => {
    const PACKAGES = join(import.meta.dirname, "..", "..");
    const callers: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name === "dist" || name === "tests") continue;
        const full = join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (name.endsWith(".ts") && !name.endsWith(".d.ts")) callers.push(full);
      }
    };
    walk(PACKAGES);
    const handsSensorium = (src: string): boolean =>
      /faceFleet(?:Facets|Views)\s*\([^;]*sensorium/is.test(src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, ""));
    expect(handsSensorium("faceFleetFacets(boot, group, () => sensoriumUrl)")).toBe(true);
    expect(callers.filter((file) => handsSensorium(readFileSync(file, "utf8")))).toEqual([]);
  });
});
