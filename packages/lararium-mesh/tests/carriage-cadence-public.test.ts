import { expect, test, vi } from "vitest";
import { carriageCap, CARRIAGE_CAP, type CarriageComponent } from "../src/carriage-caps.js";
import { composeVessel } from "../src/cap-compose.js";
import { emptyMeshPalaceDoc } from "../src/mesh-palace.js";
test("idle time pulls nothing; verified remote edges coalesce and a mid-pull edge owes another drain", async () => {
  vi.useFakeTimers();
  let moved: () => void = () => {};
  let finish: (v: unknown) => void = () => {};
  let pulls = 0;
  const pullFlow = Object.assign(async () => { pulls++; return await new Promise<any>(r => { finish = r; }); }, {
    onChange: (l: () => void) => { moved = l; return () => { moved = () => {}; }; },
  });
  const handle = { doc: () => emptyMeshPalaceDoc(), change: () => {} };
  try {
    const vessel = await composeVessel([
      { id: CARRIAGE_CAP.meshpalace, build: () => ({ handle }) },
      carriageCap({ peers: [{ endpoint: "http://peer.test", gatePubKey: "ab".repeat(32) }], pullFlow }),
    ]);
    await vi.advanceTimersByTimeAsync(1e9);
    expect(pulls).toBe(1);
    moved(); moved(); finish({ ok: true, doc: { tiddlers: {} } });
    await vi.advanceTimersByTimeAsync(0);
    expect(pulls).toBe(2);
    finish({ ok: true, doc: { tiddlers: {} } });
    await vi.advanceTimersByTimeAsync(1e9);
    expect(pulls).toBe(2);
    await vessel.dispose(); moved();
    await vi.advanceTimersByTimeAsync(0); expect(pulls).toBe(2);
  } finally { vi.useRealTimers(); }
});
