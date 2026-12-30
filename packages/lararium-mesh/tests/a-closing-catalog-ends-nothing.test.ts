import { expect, test, vi } from "vitest";
import { planeRegistrar } from "../src/plane-registration.js";

test("a catalog that closes under an entry's write gets said by name, and no rejection stands unheard", async () => {
  const unheard = vi.fn(), said = vi.spyOn(console, "warn").mockImplementation(() => {});
  process.on("unhandledRejection", unheard);
  try {
    const catalog = { doc: () => ({ tiddlers: {} }), change: async () => { throw new Error("Document is closed"); } };
    planeRegistrar(catalog as never, () => null)("lar:///ha.ka.ba/bags/probe", "automerge:probe");
    await vi.waitFor(() => expect(said).toHaveBeenCalledWith(expect.stringMatching(/bags\/probe took no entry \(Document is closed\)/)));
    await new Promise((heard) => setImmediate(heard));
    expect(unheard).not.toHaveBeenCalled();
  } finally { process.off("unhandledRejection", unheard); said.mockRestore(); }
});
