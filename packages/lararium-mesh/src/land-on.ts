/**
 * THE ONE PLACE A WRITE LEAVES MESH: a document handle takes its change here, and every named door (`landIntent`, and its kin)
 * lands through it. Private to mesh (no package export names it): exported, it would serve as `.change(` under another name.
 *
 * The body runs `handle.change(write)` at the call, so a caller's read-then-write holds its order today; the answer rides a
 * promise so a later repo, whose change turns async, moves no caller. A throw inside `write` rejects the promise and leaves
 * the document as it stood (a change that throws lands nothing).
 */
export interface Landing<D> { change(write: (draft: D) => void): unknown }

export async function landOn<D>(handle: Landing<D>, write: (draft: D) => void): Promise<void> {
  handle.change(write);
}
