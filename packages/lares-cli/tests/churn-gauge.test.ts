import { describe, expect, test } from "vitest";
import { measureChurn, writeChurn, type ChurnHouse } from "../src/churn-gauge.js";

describe("canon churn", () => {
  test("counts distinct landings per current meme, including unmoved memes, not unrelated files", async () => {
    const files = new Map([["bags/a/a.mem", "<<^ code=`&#x0001;` to=`lar:///a.x.moves`>>"], ["bags/a/b.mem", 'title = "lar:///b.x.moves"'], ["bags/a/c.mem", 'title = "lar:///c.x.moves"']]);
    const log = "\0LANDING\0one\0bags/a/a.mem\0bags/a/a.mem\0bags/a/b.mem\0other.txt\0\0LANDING\0two\0bags/a/a.mem\0bags/deleted.mem\0";
    expect(measureChurn(files, log, 2)).toEqual([
      { title: "lar:///a.x.moves", revisions: 2 }, { title: "lar:///b.x.moves", revisions: 1 }, { title: "lar:///c.x.moves", revisions: 0 },
    ]);
  });
  test("writes independent encoded title rows with the measured window", async () => {
    const rows = new Map<string, Record<string, string>>();
    const house: ChurnHouse = { put: async (title, fields) => { rows.set(title, fields); return true; } };
    await writeChurn(house, [{ title: "lar:///a/x", revisions: 0 }, { title: "lar:///b/x", revisions: 3 }], 7, "abc");
    expect(rows.size).toBe(3);
    expect(rows.get("lar:///ha.ka.ba/herm/churn/lar%3A%2F%2F%2Fa%2Fx")).toMatchObject({ meme: "lar:///a/x", revisions: "0", landings: "7", head: "abc" });
  });
});
