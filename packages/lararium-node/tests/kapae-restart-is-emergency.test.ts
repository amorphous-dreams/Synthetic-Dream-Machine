/**
 * kapae-restart-is-emergency — a kapae-driven daemon restart on a node reaches the holder carrying `KAPAE_EMERGENCY_REASON`, so a refused prepare
 * fails closed (the shadowed island does not keep running). A browser runs no daemon island: the page stands that wiki, keeps its engine, and its
 * person hears that a reload waits. Source weld, with a CONTROL: the holder module exports the constant and a
 * planted prose reason would read red.
 */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { KAPAE_EMERGENCY_REASON } from "@lararium/tw5";

const read = (rel: string): string => readFileSync(new URL(rel, import.meta.url), "utf8");

describe("a kapae-driven restart is flagged an emergency", () => {
  test("RED: the node vessel's arrival restart passes the constant, never prose", () => {
    const src = read("../src/open-node-vessel.ts");
    // The restart takes its reason as a parameter defaulting to the constant (a hand's verb passes the routine reason).
    expect(src).toMatch(/restartDaemonNow = async \(reason: string = KAPAE_EMERGENCY_REASON\)[\s\S]*?daemonHolder\.restart\(reason\)/);
    expect(src).not.toContain(KAPAE_EMERGENCY_REASON.length ? `restart("${KAPAE_EMERGENCY_REASON}")` : "");
  });
  test("RED: a browser asks the page that stands the daemon wiki to load again, and restarts no hidden daemon island", () => {
    const src = read("../../lararium-browser/src/open-browser-vessel.ts");
    expect(src).toMatch(/const restartWikiIsland = async [\s\S]{0,400}?DAEMON_SURFACE_ID\) paintPanel\([^;]*"reload-asked"/);
    expect(src).not.toMatch(/daemonHolder/);
  });
  test("CONTROL: the constant names a kapae restart, and the planted prose form would match the forbidden shape", () => {
    expect(KAPAE_EMERGENCY_REASON).toMatch(/kapae/);
    expect(`daemonHolder.restart("${KAPAE_EMERGENCY_REASON}")`).toContain(`restart("${KAPAE_EMERGENCY_REASON}")`);
  });
});
