/**
 * page-notices — A NOTICE LANDS WHERE A PERSON READS ITS WIKI: on every page that shows it, and through the port a page reads it by. Where
 * nobody reads it, it says so to its caller.
 */
import { expect, test } from "vitest";
import { layNotice } from "../src/page-notices.js";

test("RED: a notice lands on each page that shows its wiki and through a port, a page that left spoils it for nobody, and no reader rejects", async () => {
  const shows = new Map([["one", "daemon"], ["two", "daemon"], ["gone", "daemon"], ["herm-page", "herm"]]), seen: string[] = [];
  const lay = layNotice({
    pages: (wiki) => [...shows].filter(([, at]) => at === wiki).map(([session]) => session),
    onPage: async (session) => { if (session === "gone") throw new Error("the page left"); seen.push(session); },
    lent: (wiki) => wiki === "garden", inWorker: async (wiki) => { seen.push(`port of ${wiki}`); },
  });
  const notice = { verb: "system-alert" as const, args: { message: "bag added" }, requestedBy: "daemon" as const };
  await lay("daemon", notice);
  await lay("garden", notice);
  expect(seen).toEqual(["one", "two", "port of garden"]);
  await expect(lay("cellar", notice)).rejects.toThrow("no page shows cellar");
});
