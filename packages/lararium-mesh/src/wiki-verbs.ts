/**
 * wiki-verbs: the one body of a vessel's four wiki verbs (switch, hold, release, active) and of the hold list it seats.
 *
 * A wiki wakes on reference; `remount: true` marks a person's own remount and forgets the wiki's mount-failure streak first, so the
 * cap re-opens on a hand's act and never on elapsed time. A hold lands on the vessel's one budget and, where a face stands lit, in
 * that face's own hold list, so the next light seats it again. A vessel hands in only where it differs: how it opens a wiki, whose
 * holder asks, where the face's records rest, and what it repaints on a change.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/wiki-verbs
 */
import type { FaceRecordDoor } from "./face-record-door.js";
import { HOLD_LIST_TITLE, holdListFilter, holdListWith, readHoldList } from "./hold-list.js";
import { routingString } from "./routing-arg.js";
import { VerbRefusal } from "./verb-refusal.js";
import type { WikiActivationCap } from "./wiki-activation.js";
import { wikiInSetting, type WikiListed } from "./wiki-by-word.js";

export interface WikiVerbPorts {
  readonly activation: () => WikiActivationCap;
  readonly pool: () => { forgetMountFailures(wikiId: string): void; inspect(): readonly { readonly wikiId: string; readonly temperature: string }[] };
  /** The asking face's hold holder; null where the vessel stands at a floor that holds nothing. */
  readonly holder: () => string | null;
  /** The lit face's daemon-wiki records; null where no face stands lit, so a hold lives in memory alone. */
  readonly records: () => FaceRecordDoor | null;
  /** The lit face's wikis with its own word for each (`list-wikis`), so a list that holds a word finds its wiki. */
  readonly wikis: () => Promise<readonly WikiListed[]>;
  /** Opens a wiki for `wiki-switch`; absent, the activation cap wakes it. */
  readonly open?: (slug: string) => Promise<{ readonly ok: boolean; readonly cause?: string; readonly detail?: string }>;
  /** Reads the hold budget's own source afresh, ahead of a hold. */
  readonly budget?: () => Promise<{ readonly source: string; readonly note: string | null }>;
  /** The id a wiki runs under for this asker, and its slug off a running id (null for a wiki another face runs); absent, the slug serves as both. */
  readonly runs?: { readonly at: (slug: string) => string; readonly slug: (wikiId: string) => string | null };
  /** Hears that a hold moved. */
  readonly changed?: () => void;
}

/** One word of a hold list, turned to its id. A word two wikis wear stands as typed, and its own hold then refuses by name. */
const heldId = (word: string, wikis: readonly WikiListed[]): string => { try { return wikiInSetting(word, wikis); } catch { return word; } };

export function wikiVerbs(ports: WikiVerbPorts) {
  const at = (slug: string): string => ports.runs?.at(slug) ?? slug;
  const slugsOf = (ids: readonly string[]): string[] => ids.flatMap((id) => (ports.runs ? ports.runs.slug(id) ?? [] : id));
  const heldBy = (holder: string | null): string[] => holder === null ? [] : slugsOf([...ports.activation().held(holder)]);
  const slugOf = (args: Record<string, unknown>, verb: string): string => {
    const slug = routingString(args, "slug", verb);
    if (!slug) throw new Error(`${verb}: \`slug\` required`);
    return slug;
  };
  const holderFor = (verb: string): string => {
    const holder = ports.holder();
    if (holder === null) throw new VerbRefusal("hold-floor-refused", `hold-floor-refused: ${verb} needs a lit face; the anon floor carries no wiki holds, so wear a face and ask again`);
    return holder;
  };
  // The list's read-modify-write rides one queue, so two racing holds each read the other's landing before they write.
  let writes: Promise<void> = Promise.resolve();
  const keep = (change: (slugs: readonly string[]) => readonly string[]): Promise<void> => {
    const records = ports.records();
    if (records === null) return Promise.resolve();
    const run = writes.then(async () => { await records.write(HOLD_LIST_TITLE, holdListFilter(change(readHoldList(await records.read(HOLD_LIST_TITLE))))); });
    writes = run.catch(() => {});
    return run;
  };
  return {
    switch: async (args: Record<string, unknown>) => {
      const slug = slugOf(args, "wiki-switch");
      if (args["remount"] === true) ports.pool().forgetMountFailures(at(slug));
      const opened = await (ports.open ? ports.open(slug) : ports.activation().ensureActive(at(slug), { now: true }));
      return { verb: "wiki-switch", slug, active: opened.ok, ...(!opened.ok ? { cause: opened.cause, detail: opened.detail } : {}), held: heldBy(ports.holder()) };
    },
    hold: async (args: Record<string, unknown>) => {
      const slug = slugOf(args, "wiki-hold");
      const holder = holderFor("wiki-hold");
      await ports.budget?.();   // the budget's own word first, so a budget it moved grants this hold
      const held = await ports.activation().hold(at(slug), holder);
      if (held.ok) await keep((slugs) => holdListWith(slugs, slug));
      ports.changed?.();
      return { verb: "wiki-hold", slug, held: held.ok, ...(held.ok ? {} : { cause: held.cause, detail: held.detail }), holds: heldBy(holder), budget: ports.activation().grant.holdBudget };
    },
    release: async (args: Record<string, unknown>) => {
      const slug = slugOf(args, "wiki-release");
      const holder = holderFor("wiki-release");
      ports.activation().release(at(slug), holder);
      const wikis = ports.records() === null ? [] : await ports.wikis();
      await keep((said) => said.filter((word) => heldId(word, wikis) !== slug));
      ports.changed?.();
      return { verb: "wiki-release", slug, holds: heldBy(holder) };
    },
    active: async () => {
      const budget = await ports.budget?.();
      const active = ports.pool().inspect().filter((s) => s.temperature === "wela").map((s) => s.wikiId);
      return {
        verb: "wiki-active", active: slugsOf(active), held: heldBy(ports.holder()),
        activationCap: ports.activation().grant.activationCap, holdBudget: ports.activation().grant.holdBudget,
        ...(budget ? { holdBudgetSource: budget.source, ...(budget.note !== null ? { holdBudgetNote: budget.note } : {}) } : {}),
      };
    },
    /** Seat the lit face's kept holds. A fault costs the face its holds and nothing else; each refusal names its cause. */
    seat: async (): Promise<void> => {
      const holder = ports.holder();
      const records = ports.records();
      if (holder === null || records === null) return;
      try {
        await ports.budget?.();   // the budget stands before the hold list seats against it
        const said = readHoldList(await records.read(HOLD_LIST_TITLE)), wikis = said.length > 0 ? await ports.wikis() : [];
        for (const slug of new Set(said.map((word) => heldId(word, wikis)))) {
          const held = await ports.activation().hold(at(slug), holder);
          if (!held.ok) console.warn(`[hold-list] the face's hold of ${slug} refused: ${held.cause}: ${held.detail}`);
        }
        ports.changed?.();
      } catch (e: unknown) { console.warn(`[hold-list] the face's hold list did not seat: ${e instanceof Error ? e.message : String(e)}`); }
    },
  };
}
