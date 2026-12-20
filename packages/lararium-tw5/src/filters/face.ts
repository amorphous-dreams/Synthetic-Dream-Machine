/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/face
type: application/javascript
module-type: filteroperator
\*/
/**
 * [face[engineer]] — the records whose `face` field names that face. A wiki seats several faces at once, so the field reads as a
 * TiddlyWiki list; a field holding one name answers as a plain field does. `!` turns it round.
 */
interface FaceWiki { getTiddler(title: string): { fields: Record<string, unknown> } | undefined }
type Source = (callback: (tiddler: { fields: Record<string, unknown> } | undefined, title: string) => void) => void;
declare const $tw: { utils: { parseStringArray(value: string): string[] | null } };

export function face(source: Source, operator: { operand: string; prefix?: string }, _options: { wiki: FaceWiki }): string[] {
  const out: string[] = [];
  const wanted = operator.operand ?? "", turned = (operator.prefix ?? "").includes("!");
  source((tiddler, title) => {
    const held = String(tiddler?.fields["face"] ?? "");
    const named = held === wanted || (wanted !== "" && ($tw.utils.parseStringArray(held) ?? []).includes(wanted));
    if (named !== turned) out.push(title);
  });
  return out;
}
