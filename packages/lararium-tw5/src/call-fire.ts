/**
 * call-fire — ONE CALL, ITS ANSWER LANDED AS A TIDDLER: the road `<$action-call>` and the palette's house acts share.
 *
 * The record at `title` stands at band `owed` while the call flies, then carries the answer (`band`, `text`, `answer`) or the
 * refusal (band `void`, its code in `refused`, its runnable cure in `cure`).
 */
export type CallFace = (word: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>;

/** The fields one answer lands with: the human line as text, the whole answer as JSON. */
export function answerFields(answer: Record<string, unknown>): Record<string, string> {
  const human = typeof answer["human"] === "string" ? answer["human"] : "";
  return { band: typeof answer["band"] === "string" ? answer["band"] : "answered", text: human || JSON.stringify(answer, null, 2), answer: JSON.stringify(answer) };
}

/** Land the owed record, call, then land the answer (or the refusal) over it. */
export function fireCall(wiki: { addTiddler(fields: never): void }, call: CallFace | undefined, at: { title: string; word: string; params: Record<string, unknown>; request: string; absent?: { refused: string; text: string } }): void {
  const base = { title: at.title, word: at.word, params: JSON.stringify(at.params), "request-id": at.request };
  const land = (fields: Record<string, string>): void => { wiki.addTiddler({ ...base, ...fields } as never); };
  if (call === undefined) {
    land({ band: "void", ...(at.absent ?? { refused: "call-face-absent", text: "this wiki carries no call face ($tw.lares.call)" }) });
    return;
  }
  land({ band: "owed", text: "" });
  void call(at.word, at.params).then(
    (answer) => { land(answerFields(answer)); },
    (error: unknown) => {
      const reason = (error as { reason?: unknown })?.reason;
      const code = typeof reason === "string" ? reason : "call-unavailable";
      const cure = (error as { cure?: unknown })?.cure;
      land({ band: "void", refused: code, text: error instanceof Error ? error.message : code, ...(typeof cure === "string" && cure !== "" ? { cure } : {}) });
    });
}

/** The door of a wiki beside the face, by its word; undefined where the page holds no such wiki open. */
export const besideDoor = (lares: unknown, word: string): CallFace | undefined =>
  (lares as { wikis?: { get(word: string): { wiki?: { callDoor?: CallFace } } | null } } | undefined)?.wikis?.get(word)?.wiki?.callDoor;
