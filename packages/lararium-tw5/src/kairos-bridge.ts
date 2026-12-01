import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { watchBookOf, type WatchWiki, type WatchView } from "./modules/watch.js";

const PREFIX = "$:/config/lares/kairos/";
type Wiki = WatchWiki & WatchView;
type Act = { trigger: string; act: string; args: Record<string, unknown> };

/** Bind the mounted wiki's triggers only while its face's intent door stands. */
export function startKairosBridge(wiki: Wiki, face: string, issue: (act: Act, digest: string) => Promise<void>, log: (message: string) => void): () => void {
  const book = watchBookOf(wiki);
  const bound = new Map<string, { id: string; spec: string; act: Act }>();
  const issued = new Set<string>();
  let closed = false;
  const scan = (): void => {
    const present = new Set<string>();
    for (const title of wiki.filterTiddlers(`[prefix[${PREFIX}]]`)) {
      const trigger = title.slice(PREFIX.length), fields = wiki.getTiddler(title)?.fields;
      if (!fields || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trigger) || typeof fields["on"] !== "string" || !fields["on"] || typeof fields["act"] !== "string" || !fields["act"].startsWith("lar:///")) continue;
      let args: unknown;
      try { args = JSON.parse(typeof fields["args"] === "string" ? fields["args"] : "{}"); } catch { continue; }
      if (!args || typeof args !== "object" || Array.isArray(args)) continue;
      const act = { trigger, act: fields["act"], args: args as Record<string, unknown> };
      const spec = JSON.stringify([fields["on"], act]);
      const id = `kairos-${sha256HexBytesSync(new TextEncoder().encode(trigger)).slice(0, 32)}`;
      present.add(trigger);
      if (bound.get(trigger)?.spec !== spec || !book.entry(id)) {
        if (bound.has(trigger)) { book.hold(id, -1); book.unask(id); }
        try { book.bind({ id, filter: fields["on"], recipe: "default", face, view: wiki, visible: () => true }); }
        catch (error) { book.unask(id); bound.delete(trigger); log(`kairos ${trigger}: ${String(error)}`); continue; }
        book.hold(id, 1);
        bound.set(trigger, { id, spec, act });
      }
    }
    for (const [trigger, entry] of bound) if (!present.has(trigger)) { book.hold(entry.id, -1); book.unask(entry.id); bound.delete(trigger); }
    for (const { id, act } of bound.values()) {
      const digest = book.entry(id)?.digest;
      if (!digest || wiki.getTiddler(`kairos/${act.trigger}/${digest.slice(0, 12)}`)) continue;
      const key = `${act.trigger}@${digest}`;
      if (issued.has(key)) continue;
      issued.add(key);
      void issue(act, digest).catch((error: unknown) => { issued.delete(key); if (!closed) log(`kairos ${act.trigger}: ${String(error)}`); });
    }
  };
  const listener = (): void => { if (!closed) scan(); };
  wiki.addEventListener("change", listener);
  scan();
  return () => { closed = true; wiki.removeEventListener?.("change", listener); for (const { id } of bound.values()) { book.hold(id, -1); book.unask(id); } };
}
