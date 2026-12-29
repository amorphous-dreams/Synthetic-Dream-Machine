/** One vessel's worker whose storage refuses a sealed piece: it says what waits, and ends when its test ends it. */
import { hiveWaits } from "@lararium/keyhive/hive-waits";
import { openHiveIdb } from "../../src/hive-idb.js";

const rests = await openHiveIdb(self.name);
await rests.pieces.write("aa", "ab", new Uint8Array([1, 2, 3]));
self.postMessage({ reads: [...(await rests.pieces.read("aa", "ab"))!], files: hiveWaits().reduce((sum, { files }) => sum + files, 0), why: await rests.pieces.waits!() });
