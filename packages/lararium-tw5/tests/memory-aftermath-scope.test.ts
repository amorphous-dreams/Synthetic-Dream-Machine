import { expect, test } from "vitest";
import { aftermathOwns } from "../src/memory-aftermath-scope.js";
const root = "lar:///ha.ka.ba/kahua/memory/";
test("scope follows exact work and stream boundaries, including lane-about entries", () => {
  expect(aftermathOwns(root + "spirit/ferry-handback-deadbeefabcd", "ferry")).toBe(true);
  expect(aftermathOwns(root + "work/ferry#/entry", "ferry")).toBe(true);
  expect(aftermathOwns(root + "stream/ferry-2-deadbeef-note", "ferry", { stream: "ferry#2" })).toBe(true);
  expect(aftermathOwns(root + "stream/wave-1-deadbeef-note", "ferry", { stream: "wave#1", note: "landed", about: `spirit/ferry@${"a".repeat(40)}` })).toBe(true);
});
test("shared touches, near-prefix lanes, malformed owners and forged nonentries never enlarge scope", () => {
  for (const title of [root + "reference/shared", root + "work/ferry-other", root + "stream/ferry-other-1-note"]) expect(aftermathOwns(title, "ferry", { stream: "ferry-other#1" })).toBe(false);
  expect(aftermathOwns(root + "reference/shared", "ferry", { about: `spirit/ferry@${"a".repeat(40)}` })).toBe(false);
  expect(aftermathOwns(root + "stream/bad", "ferry", { stream: "ferry#2" })).toBe(false);
  expect(aftermathOwns(root + "stream/bad", "ferry", { stream: "ferry#!" })).toBe(false);
});
test("the profile's OWNS prefixes own the lane segment after each, and no other lane's", () => {
  const prefixes = ["seat/", "presence/", "lane-head/", "aftermath-invitation/", "aftermath/", "stream/"].map(n => root + n);
  expect(aftermathOwns(root + "seat/ferry/4", "ferry", {}, prefixes)).toBe(true);
  expect(aftermathOwns(root + "presence/ferry", "ferry", {}, prefixes)).toBe(true);
  expect(aftermathOwns(root + "lane-head/ferry", "ferry", {}, prefixes)).toBe(true);
  expect(aftermathOwns(root + "aftermath-invitation/ferry", "ferry", {}, prefixes)).toBe(true);
  expect(aftermathOwns(root + "aftermath/ferry/yes/1", "ferry", {}, prefixes)).toBe(true);
  expect(aftermathOwns(root + "seat/ferry-other/4", "ferry", {}, prefixes)).toBe(false);
  expect(aftermathOwns(root + "seat/other/4", "ferry", {}, prefixes)).toBe(false);
  expect(aftermathOwns(root + "seat/ferry/4", "ferry")).toBe(false);
});
