import { expect, test } from "vitest";
import { breathOf } from "../src/vessel-readiness-wait.js";
test("breath stays a diagnostic reading and carries no repeat-read policy", () => {
 expect(breathOf(null)).toBeNull();
 expect(breathOf({ breath: [{ wikiUri: "daemon", state: "mounting", progress: 1 }, { wikiUri: "daemon", state: "fault" }, {}] })).toHaveLength(2);
});
