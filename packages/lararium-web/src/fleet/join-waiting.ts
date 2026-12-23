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
  /** End the join and keep the floor, with no unlock asked; rejects with the reason where the join stays. */
  readonly abandon: (face: string) => Promise<unknown>;
}

const WORDS: Record<WaitingFleetJoin["waitsOn"], { readonly line: string; readonly more: (face: string) => string }> = {
  answer: {
    line: " for its answer",
    more: (face) => `This browser asked to join the face ${face} and waits for the reply. Carry the request to the device that holds that face, then paste its answer here. Lost the request? Paste the same offer again and it shows again.`,
  },
  boot: {
    line: " for you to finish it",
    more: (face) => `The answer for the face ${face} arrived, and this browser keeps it. Nothing needs pasting again.`,
  },
};

/** Paint every waiting join into `host`; none empties it. Each stands as one line that opens on a tap, so it covers little of the
 *  wiki beneath it, and a line the person opened stays open across a repaint. */
export function paintJoinsWaiting(host: HTMLElement, joins: readonly WaitingFleetJoin[], doors: JoinWaitingDoors | null): void {
  const open = new Set([...host.querySelectorAll<HTMLDetailsElement>("details[open]")].map((d) => d.dataset["larJoinFace"]));
  host.replaceChildren(...joins.map(({ face, waitsOn }) => {
    const join = document.createElement("details");
    join.dataset["larJoin"] = waitsOn;
    join.dataset["larJoinFace"] = face;
    join.open = open.has(face);
    const line = document.createElement("summary"), rest = document.createElement("span");
    rest.textContent = WORDS[waitsOn].line;
    line.append("A join waits", rest);
    const words = document.createElement("p");
    words.textContent = `${WORDS[waitsOn].more(`${face.slice(0, 10)}…`)} What you wrote here stays, whether you finish or leave.`;
    join.append(line, words);
    if (doors) {
      const button = (key: string, text: string, act: () => void): HTMLButtonElement => {
        const b = document.createElement("button");
        b.type = "button"; b.dataset[key] = ""; b.textContent = text;
        b.addEventListener("click", act);
        return b;
      };
      const onward = waitsOn === "answer"
        ? button("larJoinPaste", "paste the answer", () => { join.open = false; doors.paste(); })
        : button("larJoinFinish", "finish the join", () => doors.finish(face));
      const abandon = button("larJoinAbandon", "leave this join", () => {
        abandon.disabled = true;
        doors.abandon(face).catch((err: unknown) => {
          abandon.disabled = false;
          words.textContent = `The join still waits: ${err instanceof Error ? err.message : String(err)}`;
        });
      });
      join.append(onward, abandon);
    }
    return join;
  }));
}
