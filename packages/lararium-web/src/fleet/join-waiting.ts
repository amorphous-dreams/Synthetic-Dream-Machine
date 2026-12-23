/**
 * join-waiting — the page says which fleet join waits in this browser, and what the person can do about it
 * (lar:///ha.ka.ba/course/the-join-road).
 *
 * The vessel names each waiting join before any unlock, so these words stand on the floor, in a new tab, and beside a boot
 * that stopped. The two acts need a standing vessel: until it stands, `doors` reads null and the words stand alone.
 */
import type { WaitingFleetJoin } from "@lararium/browser/page";

export interface JoinWaitingDoors {
  /** Bring the paste box to the person. */
  readonly paste: () => void;
  /** Boot on the answer this browser keeps. */
  readonly finish: (face: string) => void;
  /** End the join and keep the floor; rejects with the reason where the person's unlock did not open the face. */
  readonly abandon: (face: string) => Promise<unknown>;
}

const WORDS: Record<WaitingFleetJoin["waitsOn"], (face: string) => string> = {
  answer: (face) => `A join waits for its answer. This browser asked to join face ${face}. Carry its request to the device that holds the face, then paste the answer here. If you lost the request, paste the same offer again and it shows again.`,
  boot: (face) => `A join waits for you to finish it. This browser keeps the answer for face ${face}, so nothing needs pasting again.`,
};

/** Paint every waiting join into `host`; none empties it. */
export function paintJoinsWaiting(host: HTMLElement, joins: readonly WaitingFleetJoin[], doors: JoinWaitingDoors | null): void {
  host.replaceChildren(...joins.map(({ face, waitsOn }) => {
    const section = document.createElement("section");
    section.dataset["larJoin"] = waitsOn;
    section.dataset["larJoinFace"] = face;
    const words = document.createElement("p");
    words.textContent = `${WORDS[waitsOn](`${face.slice(0, 10)}…`)} What you wrote here stays here either way.`;
    section.append(words);
    if (doors) {
      const button = (key: string, text: string, act: () => void): HTMLButtonElement => {
        const b = document.createElement("button");
        b.type = "button"; b.dataset[key] = ""; b.textContent = text;
        b.addEventListener("click", act);
        return b;
      };
      const onward = waitsOn === "answer"
        ? button("larJoinPaste", "paste the answer", doors.paste)
        : button("larJoinFinish", "finish the join", () => doors.finish(face));
      const abandon = button("larJoinAbandon", "abandon this join", () => {
        abandon.disabled = true;
        doors.abandon(face).catch((err: unknown) => {
          abandon.disabled = false;
          words.textContent = `The join still waits: ${err instanceof Error ? err.message : String(err)}`;
        });
      });
      section.append(onward, abandon);
    }
    return section;
  }));
}
