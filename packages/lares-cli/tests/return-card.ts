/** THE RETURN CARD IN SMALL (its proof stands in `@lararium/tw5` `tests/spirit-return-card.test.ts`): a rig's own shelf answers it. */
type Fields = Record<string, string>;
/** `read` answers a stream's fields in the island its address names (null: home), or undefined where it rests in none; `waits` names what holds the return. */
export function returnCard(args: Record<string, unknown>, shelf: { read(title: string, island: string | null): Fields | undefined; write(title: string, fields: Fields, island: string | null): void; waits?: readonly string[] }): { wrote: string[]; human: string } {
  const { title: address, words, landed } = args["params"] as { title: string; words: string; landed?: string };
  const [, island = "", rest] = /^lar:\/\/([^/]*)\/(.*)$/.exec(address)!, at = island === "" ? null : island;
  const stream = `lar:///${rest}`, title = `${stream}/ah/00000001`, was = shelf.read(stream, at), returned = "2026-12-16T00:00:00.000Z";
  if ((shelf.waits ?? []).length > 0) return { wrote: [], human: shelf.waits!.join("\n") };
  if (was === undefined || (was["breath"] === undefined && was["text"] === undefined)) return { wrote: [], human: "" };
  const { refused: _refused, why: _why, ...kept } = was;
  if (shelf.read(title, at) === undefined) shelf.write(title, { text: words, breath: "hum", bearing: stream.split("/").at(-1)!, created: "20261216000000000" }, at);
  shelf.write(stream, { ...kept, breath: "hum", returned, ...(landed === undefined ? {} : { landed }), ...(was["wires"] === undefined ? {} : { wires: "" }) }, at);
  return { wrote: [title, stream], human: `returned: ${stream}` };
}
