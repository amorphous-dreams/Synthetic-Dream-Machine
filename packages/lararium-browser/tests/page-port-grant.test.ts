import { describe, expect, test } from "vitest";
import { pagePortGrant } from "../src/page-port-grant.js";

describe("the browser vessel's grant to its own page", () => {
  test("a wiki surface's page may edit the default bag and nothing wider, the daemon's own wiki among them; CONTROL: with no face that wiki stays read-only", () => {
    expect(pagePortGrant({ binding: "b", islandKey: "lararium", faceId: "face:T", daemonKey: "daemon" }))
      .toEqual({ faceId: "face:T", actor: "b", edits: true, bags: [], admin: false });
    expect(pagePortGrant({ binding: "b", islandKey: "daemon", faceId: "face:T", daemonKey: "daemon" }))
      .toEqual({ faceId: "face:T", actor: "b", edits: true, bags: [], admin: false });
  });
  test("with no face worn the grant names the island's own key", () => {
    expect(pagePortGrant({ binding: "b", islandKey: "lararium", faceId: null, daemonKey: "daemon" }).faceId).toBe("lararium");
    expect(pagePortGrant({ binding: "b", islandKey: "daemon", faceId: null, daemonKey: "daemon" }).edits).toBe(false);
  });
});
