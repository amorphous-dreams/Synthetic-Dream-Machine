/**
 * THE WAIT BOARD (lar:///waits.stand-on-one-board): one replaceable record per standing wait, one end door.
 *
 *   W1 RED   a standing wait shows on the board with what it waits on, its blocker and its outcome, never its end.
 *   W2 RED   the end door ends the wait so named by the person's words, answers its own outcome, and the board clears once
 *            the wait settles; a name no wait holds answers null and ends nothing.
 *   W3       listeners hear each change of the standing once per turn; an unchanged standing tells nothing.
 */
import { describe, expect, test } from "vitest";
import { waitBoard, type EndableWait } from "../src/nalu/waits.js";

const turn = (): Promise<void> => new Promise((resolve) => queueMicrotask(resolve));

describe("the wait board", () => {
  test("W1/W2 RED: a standing wait shows, the end door ends it by name with its own outcome, and the board clears when it settles", () => {
    const board = waitBoard();
    const said: string[] = [];
    let standing = true;
    board.stand((): EndableWait[] => standing ? [{
      wait: "holder", waitsOn: "1 call on the holder", blocker: "a native lock", ends: "every call rejects by the person's words",
      end: (why) => { said.push(why); standing = false; return { killed: true }; },
    }] : []);
    expect(board.standing()).toEqual([{ wait: "holder", waitsOn: "1 call on the holder", blocker: "a native lock", ends: "every call rejects by the person's words" }]);
    expect(board.end("nothing", "a person")).toBeNull();
    expect(said).toEqual([]);
    expect(board.end("holder", "a person ended it")).toEqual({
      wait: "holder", waitsOn: "1 call on the holder", blocker: "a native lock", ends: "every call rejects by the person's words", outcome: { killed: true },
    });
    expect(said).toEqual(["a person ended it"]);
    expect(board.standing()).toEqual([]);
    expect(board.end("holder", "again")).toBeNull();
  });

  test("W3: listeners hear each change once per turn, an unchanged standing tells nothing, and an unseated road leaves", async () => {
    const board = waitBoard();
    const heard: string[][] = [];
    board.onMoved((now) => heard.push(now.map((w) => w.wait)));
    let names: string[] = ["a"];
    const unseat = board.stand(() => names.map((wait) => ({ wait, waitsOn: "x", blocker: null, ends: "y", end: () => null })));
    board.moved(); board.moved();
    await turn();
    expect(heard).toEqual([["a"]]);
    board.moved();
    await turn();
    expect(heard).toEqual([["a"]]);
    names = ["a", "b"];
    board.moved();
    await turn();
    unseat();
    await turn();
    expect(heard).toEqual([["a"], ["a", "b"], []]);
  });

  test("a road that throws is reported and the others still stand", () => {
    const reported: unknown[] = [];
    const board = waitBoard((e) => reported.push(e));
    board.stand(() => { throw new Error("broken road"); });
    board.stand(() => [{ wait: "ok", waitsOn: "x", blocker: null, ends: "y", end: () => null }]);
    expect(board.standing().map((w) => w.wait)).toEqual(["ok"]);
    expect(reported).toHaveLength(1);
  });
});

test("a wait's name reads as the end door's argv words: its kind, then the rest whole", async () => {
  const { waitWords } = await import("../src/nalu/waits.js");
  expect(waitWords("island")).toEqual(["island"]);
  expect(waitWords("wiki/lar:///ha.ka.ba/bags/test/wiki")).toEqual(["wiki", "lar:///ha.ka.ba/bags/test/wiki"]);
});
