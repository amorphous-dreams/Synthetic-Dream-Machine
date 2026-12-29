/**
 * ceremony-paint — the ceremony document's one waiting line (`ceremony.html` `#ceremony-state`) reads while no ask stands,
 * and leaves once an ask paints; a word the ceremony says after that shows.
 */
import { expect, test } from "vitest";
import type { CeremonyAsk } from "../src/ceremony-protocol.js";
import page from "../ceremony.html?raw";

test("an ask standing hides the waiting line, and a later word shows", async () => {
  const lay = (): void => { document.body.innerHTML = new DOMParser().parseFromString(page, "text/html").querySelector("main")!.outerHTML; };
  lay();
  const { paint } = await import("../src/ceremony/ceremony.js");
  lay();
  const state = document.getElementById("ceremony-state")!;
  expect(state.hidden).toBe(false);
  paint({ t: "ask", askId: "a", kind: "bind-first", act: "found", face: null, words: "", digest: "00", routes: ["passphrase"], passkeys: [] } as unknown as CeremonyAsk, new MessageChannel().port1);
  expect(state.hidden).toBe(true);
  const pass = document.getElementById("ceremony-pass") as HTMLInputElement, again = document.getElementById("ceremony-again") as HTMLInputElement;
  pass.value = "one"; again.value = "two";
  (document.getElementById("ceremony-form") as HTMLFormElement).requestSubmit();
  expect([state.hidden, state.textContent]).toEqual([false, "The two passphrases differ; type them again."]);
});
