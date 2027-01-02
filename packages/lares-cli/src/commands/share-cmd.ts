/**
 * `lares bag share` · `lares wiki share` — THE SHARE CONFIG's one door (sealed-store#/the-share-config).
 *
 *   lares bag share <bag> [read=<names>] [write=<names>] [read-remove=<names>] [write-remove=<names>] [note=<why>]
 *   lares wiki share <wiki> [read=<names>] [write=<names>] [read-remove=<names>] [write-remove=<names>] [note=<why>] [workspace=<name>] [handle=<the name they see>]
 *
 * A LINE NAMES ITS DELTA: `read=`/`write=` add names beside the entry's standing ones, `read-remove=`/`write-remove=` take
 * names out, and what the line leaves unnamed (the other list, the note, the workspace, the owner) stands. The same line run
 * twice writes the same entry; the echo prints the resolved entry.
 *   lares bag share list=true        every entry, and the one resolver's answer per bag: who reads, who writes, who waits
 *   lares bag share list=true json=true each entry AS WRITTEN (its read and write title lists, `*` kept, its note, workspace and
 *                                 owner), beside the resolver's answer (`resolved`): a re-grant reads the entry's own policy here
 *   lares bag share <bag> remove=true · lares wiki share <wiki> remove=true   unshare: the entry leaves the file and the vessel state
 *
 * ONE ENTRY PER OWNER AND SLUG: two faces that each made a wiki of one word share each their own. A line means the worn face's own
 * where that face made it, else the one entry standing; where several stand, `owner=<face>` says which. A share of the other kind over a standing entry refuses `share-kind-standing` and writes nothing; unshare
 * that entry first through its own kind's door (`remove=true`).
 *
 * A line names faces by PET-NAME as a title list (`a b [[c d]]`), by `hN`, or `*` for every face; the door writes each face's KEY,
 * so a face named again keeps its shares. A word no face here wears refuses and names who stands here. The entry writes through
 * to `$LAR_ROOT/config/share.tid` (it survives a re-founding; a person edits it by hand, and the next boot reconciles it in,
 * the file winning) and, with a vessel standing, into the vessel's fixed-title state (`share-set`); then the operator's hand lands it
 * (`share-apply`): each lit grantee takes the bag's entry by reference and a delegation from the owner's hive, and a grant whose
 * face stands shut waits behind an opaque flag until it lights.
 *
 * A WIKI'S SHARE SEATS PEOPLE ON A LOCK: the landing seats each face the entry names on the lock of the wiki's working layer, one CRDT
 * every named face syncs. It founds no realm. `workspace=<name>` rests
 * the working layer's plaintext mirror in the operator-configured directory the host shim binds at `/lar/workspaces/<name>`, else
 * under `<root>/realms/<pet name>/wikis/<slug>`. The daemon wiki refuses (`share-face-private`).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { HOUSEHOLD_DEFAULT,
  assertShareKindFree,
  faceNamedHere,
  keyedShareEntries,
  orphanedShares,
  parseShareFile,
  parseShareFilter,
  resolveShare,
  serializeShareFile,
  shareEntryAgainst,
  shareEntryBag,
  shareEntryKey,
  shareEntryOwnedBy,
  shareFilterOf,
  ShareConfigRefusal,
  SHARE_CONFIG_FILE,
  type ShareFace,
  type ShareEntry,
} from "@lararium/mesh/share-config";
import { spellsId } from "@lararium/mesh/place-book";
import { calledOf } from "@lararium/mesh/handed-wiki";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { ensureRealmLabel, handCodeOf, handRefusalOf, readOwnHand } from "@lararium/node";
import type { SeatHeld } from "@lararium/mesh/share-config";
import type { ParsedArgs } from "../parse-args.js";
import { LIVE_SHARE_DOORS, demotedLine, formerFace, landShares, layShareEntry, shareFileText, sharedWord, shareWho, type ShareDoors } from "../share-doors.js";

/**
 * Turn each `hN` and each pet-name a line types into that face's key. A word no face here wears refuses and names who stands here:
 * left to wait, it would hand the share to whoever takes that word next. A word in `standing` (the entry holds it already) passes as it stands.
 */
export function faceKeysOf(filter: string, faces: readonly ShareFace[], standing: readonly string[] = [], unread: string | null = null): string {
  const parsed = parseShareFilter(filter);
  const refuse = (why: string): never => { throw new ShareConfigRefusal("share-filter-unsupported", why); };
  const names = parsed.names.map((n) => {
    if (standing.includes(n)) return n;
    const m = /^h(0|[1-9]\d*)$/.exec(n);
    const got = m ? null : faceNamedHere(n, faces);
    if (got?.found === "several") return refuse(`"${n}" names several faces here (${got.things.map((f) => `h${f.handleIndex} ${f.petname}`).join(", ")}); say which by its hN`);
    const face = m ? faces.find((f) => f.handleIndex === Number(m[1])) : got?.found === "one" ? got.thing : undefined;
    if (!face && unread !== null) return refuse(`this door could not read who stands here, so "${n}" names nobody yet: ${unread}`);
    if (!face) return refuse(`${m ? n : `"${n}"`} names no face here${faces.length > 0 ? `; here stand ${faces.map((f) => f.petname ?? `h${f.handleIndex}`).join(", ")}` : ""}. The share stands as it stood`);
    return face.key ?? refuse(`${n} names a face whose key does not read here; wear it once (\`lares wear ${face.handleIndex}\`), then share again`);
  });
  return shareFilterOf(parsed.all, names);
}

/**
 * THE DELTA A SHARE LINE NAMES, laid over the standing filter: `add` joins its names (and `*`), `drop` takes its names (and `*`)
 * out, and every name the line leaves unnamed stands. The same line over its own result changes nothing.
 */
export function shareDelta(standing: string, add: string, drop: string): string {
  const s = parseShareFilter(standing), a = parseShareFilter(add), d = parseShareFilter(drop);
  const gone = new Set(d.names);
  return shareFilterOf((s.all || a.all) && !d.all, [...s.names, ...a.names].filter((n) => !gone.has(n)));
}

/**
 * What `list=true json=true` prints: each entry as `config/share.tid` holds it (the policy a re-grant keeps: `*` stays `*`, a face by
 * its key, a word no face wears yet as it stands, the note, workspace and owner ride), and beside it the resolver's answer by handle index.
 */
export function shareListJson(entries: readonly ShareEntry[], faces: readonly ShareFace[]): { entries: Array<ShareEntry & { resolved: { read: number[]; write: number[]; waiting: string[] } }> } {
  return {
    entries: entries.map((entry) => {
      const a = resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces });
      return { ...entry, resolved: { read: [...a.read], write: [...a.write], waiting: [...a.waiting] } };
    }),
  };
}

/** The lines `list=true` prints: each entry and the one resolver's answer. */
/**
 * THE FACES A LINE TOOK OUT: each face the standing entry reads for that the narrowed entry leaves out of its readers, and each it
 * writes for that the narrowed entry leaves out of its writers (a writer demoted to a reader), by handle index. The entry's owner
 * never counts.
 */
export function retractedFaces(prior: ShareEntry, entry: ShareEntry, faces: readonly ShareFace[]): number[] {
  const before = resolveShare({ bag: shareEntryBag(prior), entries: [prior], faces });
  const after = resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces });
  const owner = faces.find((f) => f.key !== null && f.key === entry.owner)?.handleIndex;
  return before.read.filter((i) => i !== owner && (!after.read.includes(i) || (before.write.includes(i) && !after.write.includes(i))));
}

/** The faces an entry newly reads for: none of them read under the entry that stood before, and the owner never counts. */
export const newReaders = (prior: ShareEntry | undefined, entry: ShareEntry, faces: readonly ShareFace[]): number[] => {
  const before = prior ? resolveShare({ bag: shareEntryBag(prior), entries: [prior], faces }).read : [];
  return retractedFaces(entry, { ...entry, read: "", write: "" }, faces).filter((i) => !before.includes(i));
};

/** The resolver's answer for one entry, each face by pet name (`the referee@daemon`). */
function resolvedOf(entry: ShareEntry, faces: readonly ShareFace[]): { read: string; write: string; waiting: readonly string[] } {
  const label = (i: number): string => shareWho(faces, i);
  const a = resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces });
  return { read: a.read.map(label).join(", ") || "(none named)", write: a.write.map(label).join(", ") || "(none named)", waiting: a.waiting };
}

export function shareListLines(entries: readonly ShareEntry[], faces: readonly ShareFace[], said: (word: string) => string = (word) => word): string[] {
  if (entries.length === 0) return ["share: no share line stands; every wiki in a realm opens to each face here until its first share line, a face's own wiki stays its own, house canon reads for everyone, and any other bag stays its maker's"];
  const out: string[] = [];
  for (const entry of entries) {
    const a = resolvedOf(entry, faces);
    const twin = entry.owner && entries.some((r) => r !== entry && r.slug === entry.slug) ? ` (made by ${faces.find((f) => f.key === entry.owner)?.petname ?? said(entry.owner)})` : "";
    out.push(`${entry.kind} ${entry.slug}${twin}: read ${a.read} · write ${a.write}${entry.handle ? ` · published as "${entry.handle}"` : ""}${entry.note ? ` · ${entry.note}` : ""}`);
    for (const w of a.waiting) out.push(`  waits: "${said(w)}" names no face here; it lands when one carries that name`);
  }
  return out;
}

/** What other devices did to the seats this device's lines name, and what a hand still owes: one line each. */
export function seatsElsewhereLines(applied: Record<string, unknown> | null, faces: readonly ShareFace[]): string[] {
  type Seat = { slug: string; kind?: string; grantee: number; whole?: boolean };
  const seats = (key: string): Seat[] => Array.isArray(applied?.[key]) ? applied[key] as Seat[] : [];
  const word = ({ slug }: Seat): string => slug.slice(slug.lastIndexOf("/") + 1), line = (seat: Seat, rest: string): string => `\`lares ${seat.kind ?? "wiki"} share ${word(seat)} ${rest}\``;
  const called = ({ grantee }: Seat): string => faces.find((f) => f.handleIndex === grantee)?.petname ?? `h${grantee}`;
  return [
    ...seats("endedElsewhere").map((seat) => `${shareWho(faces, seat.grantee)}'s seat on ${word(seat)} got ended, and it stays ended; to give it back, run ${line(seat, `read=${called(seat)}`)}`),
    ...seats("saidApart").map((seat) => `your devices said two things about ${shareWho(faces, seat.grantee)} in ${word(seat)}: one sent them away while another let them in. They stay away until you choose; to let them in, run ${line(seat, `read=${called(seat)}`)}; to keep them out, run ${line(seat, `read-remove=${called(seat)}`)}`),
    ...seats("unsaid").map((seat) => `your other devices did not hear that ${shareWho(faces, seat.grantee)} left ${word(seat)}, so one of them may still let them in; on each of those, run ${line(seat, `read-remove=${called(seat)}`)}`),
    ...seats("endingsOwed").map((seat) => `${shareWho(faces, seat.grantee)} still reads ${word(seat)}, though config/${SHARE_CONFIG_FILE} names them there no more; to end that seat, run ${line(seat, seat.whole ? "remove=true" : `read-remove=${called(seat)}`)}`),
    ...(Array.isArray(applied?.["unlisted"]) ? applied["unlisted"] as string[] : []).map((slug) => `${slug.slice(slug.lastIndexOf("/") + 1)} left config/${SHARE_CONFIG_FILE}, and this device lost its note of whom it let in, so they may read it yet; name each of them in a share line, then run that line with remove=true`),
    ...(Array.isArray(applied?.["unremembered"]) ? applied["unremembered"] as string[] : []).map((slug) => `this device lost its note of whom it let into ${slug.slice(slug.lastIndexOf("/") + 1)}, so it lets nobody in there; to share it with everyone its line names, name one of them in a share line again`),
  ];
}

/** Each seat of one share that answers to the owner's card alone. */
const heldSeats = (applied: Record<string, unknown> | null, share: string): SeatHeld[] =>
  (Array.isArray(applied?.["cardEnds"]) ? applied["cardEnds"] as SeatHeld[] : []).filter((one) => one.slug === share);

/**
 * THE DEVICE THAT GAVE A SEAT ENDS IT, with no card: by itself where the person sent the guest away, or by the same line where only the right turned. The card serves where that device cannot answer: it stays in its
 * drawer until a line says `card=true`. Then this asks for it, ends each seat, and answers whether they left.
 */
async function endHeldSeats(doors: ShareDoors, faces: readonly ShareFace[], held: readonly SeatHeld[], what: string, line: string, card: boolean, sentAway: boolean): Promise<boolean> {
  const who = held.map((one) => one.grantee === undefined ? "somebody no face here answers to" : shareWho(faces, one.grantee)).join(", ");
  if (!card && sentAway) {
    doors.err(`  ${who} can still open ${what} for now: another of your devices let them in. It takes their seat back by itself once it meets this one.`);
    doors.err(`  If that device got lost or never wakes, your recovery card ends the seat from here: ${line} card=true`);
    return false;
  }
  if (!card) {
    doors.err(`  ${who} can still open ${what}: another of your devices let them in, and its word still stands.`);
    doors.err(`  On that device, run: ${line}`);
    doors.err(`  If that device got lost or never wakes, your recovery card ends it from here: ${line} card=true`);
    return false;
  }
  doors.out(`  Another of your devices let ${who} into ${what}. Your recovery card ends that: type the whole card, or two of its three sheets.`);
  if (!doors.endByCard) { doors.err("  no card reader stands here; run the same line at your own terminal."); return false; }
  try {
    const ended = await doors.endByCard(held, `${line} card=true`), went = ended.reduce((sum, one) => sum + one.went, 0);
    doors.out(`  ended by your card: ${who}.${ended.some((one) => one.others) ? " Your other devices stop once each one meets this device; until then they go on writing words the guest can open." : ""} What they read already stays with them.`);
    if (went > 0) doors.out(`  ${went} other seat(s) those had given left with them.`);
    return true;
  } catch (e) { doors.err(`  ${e instanceof Error ? e.message : String(e)}`); return false; }
}

/** The faces whose seats a landing ended, or null where it ended none. */
const whoLeft = (applied: Record<string, unknown> | null, faces: readonly ShareFace[], share: string): string | null => {
  const left = (Array.isArray(applied?.["left"]) ? applied["left"] as Array<{ slug?: unknown; grantee?: unknown }> : []).flatMap((one) => one.slug === share && typeof one.grantee === "number" ? [shareWho(faces, one.grantee)] : []);
  return left.length > 0 ? left.join(", ") : null;
};

export function cmdShare(kind: "bag" | "wiki", doors: ShareDoors = LIVE_SHARE_DOORS): (args: ParsedArgs) => Promise<number> {
  return async (args) => {
    const text = doors.file.read();
    let entries: ShareEntry[];
    try { entries = text === null ? [] : parseShareFile(text); }
    catch (e) { doors.err(`lares ${kind} share: ${e instanceof Error ? e.message : String(e)} (in ${SHARE_CONFIG_FILE})`); return 2; }
    // A LIST THAT WOULD NOT READ never passes for an empty house: a name that needs it refuses by that cause.
    let unread: string | null = null;
    const faces = await doors.faces().catch((e: unknown) => { unread = e instanceof Error ? e.message : String(e); return [] as readonly ShareFace[]; });
    try { entries = keyedShareEntries(entries, faces); }
    catch (e) { doors.err(`lares ${kind} share: ${e instanceof Error ? e.message : String(e)} (in ${SHARE_CONFIG_FILE})`); return 2; }
    const said = (word: string): string => sharedWord(doors, word);
    if (args.flags["list"] === true) {
      if (args.flags["json"] === true) { doors.out(JSON.stringify(shareListJson(entries, faces))); return 0; }
      for (const line of shareListLines(entries, faces, said)) doors.out(line);
      return 0;
    }
    const slug = args.positional[0];
    const byCardAsked = args.flags["card"] === true;
    const lineTyped = ["lares", kind, "share", slug ?? "", ...Object.entries(args.options).map(([k, v]) => `${k}=${/^[\w.*-]+$/.test(String(v)) && v !== "*" ? v : `'${v}'`}`), ...Object.entries(args.flags).filter(([k, v]) => v === true && k !== "card").map(([k]) => `${k}=true`)].join(" ");
    if (!slug) { doors.err(`lares ${kind} share: name the ${kind} (\`lares ${kind} share <${kind}> read=<names> [write=<names>]\`), or list=true`); return 2; }
    // A SHARE IS A PERSON'S ACT (sealed-store#/the-share-config): the gate reads the hand behind this run off its own branch, so
    // an AI seat and a chain nothing attests alike write no entry, in the file or the vessel state. A mark alone decides nothing.
    const hand = (doors.hand ?? (() => readOwnHand({ proveRoute: false })))();
    if ("refusal" in hand) {
      const refused = handRefusalOf(hand.refusal, { act: "a share", reads: "branch", line: `lares ${kind} share ${slug} …` });
      doors.err(`lares ${kind} share: ${handCodeOf("share-set")!}: ${refused.message} Nothing was written.`);
      return 1;
    }
    // WHOSE WIKI THE LINE MEANS: the owner it names, else the worn face where that face made this one, else the one entry standing.
    const typed = args.options["owner"], made = typed === undefined ? await doors.maker?.(slug).catch(() => null) ?? null : null;
    let owner: string | null = made;
    if (typed !== undefined) {
      try { owner = faceKeysOf(typed, faces, [], unread); } catch (e) { doors.err(`lares ${kind} share: ${e instanceof Error ? e.message : String(e)}`); return 2; }
      if (!faces.some((f) => f.key === owner)) { doors.err(`lares ${kind} share: owner= names one face here, by its pet name or hN`); return 2; }
    }
    const named = entries.filter((r) => r.slug === slug);
    if (owner === null && named.length > 1) {
      doors.err(`lares ${kind} share: ${named.length} faces each share a "${slug}" of their own (${named.map((r) => r.owner ? faces.find((f) => f.key === r.owner)?.petname ?? said(r.owner) : "one with no owner named").join(", ")}); say which with owner=<face>`);
      return 2;
    }
    const standing = owner === null ? named[0] : shareEntryOwnedBy(named, slug, owner);
    const maker = faces.find((f) => f.key !== null && f.key === owner), orphans = maker === undefined ? [] : orphanedShares(entries, maker, slug, faces, formerFace(doors));
    /** What an earlier founding left of the maker's own word on this wiki leaves with it, out of the vessel state and the lines to write. */
    const leaveOrphans = async (): Promise<void> => {
      for (const old of orphans) await doors.verb("share-set", { slug, owner: old.owner!, remove: true });
      if (orphans.length > 0) doors.out(`  the share of ${slug} an earlier founding left behind leaves too, so no later one wakes it`);
    };
    if (args.flags["remove"] === true && !standing && orphans.length > 0) {
      doors.file.write(shareFileText(doors, entries.filter((r) => !orphans.includes(r)), faces));
      doors.out(`share: ${kind} ${slug} unshared; its entry leaves config/${SHARE_CONFIG_FILE}`);
      await leaveOrphans();
      return 0;
    }
    if (args.flags["remove"] === true) {
      if (!standing) {
        // A SHARE THE FILE LOST still seats whom it gave: the vessel remembers them, and this line names the share to end.
        const lost = shareEntryKey({ slug, ...(owner ? { owner } : {}) }), unshare = () => doors.verb("share-apply", { faces: faces.map((f) => ({ ...f })), unshare: [lost], kind }).catch(() => null);
        let ended = await unshare();
        // The vessel says which share the word led to, its maker in front; each answer names the share so.
        const among = Array.isArray(ended?.["unsharesAmong"]) ? ended["unsharesAmong"] as string[] : [], met = Array.isArray(ended?.["unshares"]) ? ended["unshares"] as string[] : [], share = met[0] ?? lost;
        if (among.length > 0) {
          const makers = among.map((one) => faces.find((f) => f.key !== null && one.startsWith(`${f.key}/`))).flatMap((f) => f ? [`owner=h${f.handleIndex} (${shareWho(faces, f.handleIndex)})`] : []);
          doors.err(`lares ${kind} share: ${among.length} faces here each shared a ${slug} the file lost, so this line ended none; name whose: ${makers.join(", ")}`); return 2;
        }
        const sits = (): boolean => Array.isArray(ended?.["standing"]) && ended["standing"].includes(share);
        const byCard = heldSeats(ended, share);
        if (byCard.length > 0) {
          const first = whoLeft(ended, faces, share), byHand = await endHeldSeats(doors, faces, byCard, slug, lineTyped, byCardAsked, true);
          if (byHand) ended = await unshare();
          // ONLY A LANDING THAT FINDS NOBODY LEFT says so: one that answered nothing, or names a seat still held, leaves the line to run once more.
          if (!byHand || ended === null || heldSeats(ended, share).length > 0 || sits()) {
            if (first !== null) doors.err(`  ${first} left already.`);
            doors.err(`lares ${kind} share: ${byHand ? `this device could not confirm that everybody left ${slug}` : `whoever your other device let in still reads ${slug}`}. To try again: ${lineTyped}`);
            return 1;
          }
          doors.out(`share: ${kind} ${slug} unshared; config/${SHARE_CONFIG_FILE} held no entry for it, and the seats it had given end`);
          return 0;
        }
        if (ended === null || sits()) {
          doors.err(`lares ${kind} share: config/${SHARE_CONFIG_FILE} holds no entry for ${slug}, and ${ended === null ? "no vessel answered to say whom it still seats" : "whom it let in still reads it while a face of that share stands shut here"}. To try again: ${lineTyped}`); return 1;
        }
        const layers = Array.isArray(ended?.["workingLayers"]) ? ended["workingLayers"] as Array<{ removed?: unknown }> : [], left = layers.some((w) => Array.isArray(w.removed) && w.removed.length > 0);
        if (Number(ended?.["revoked"] ?? 0) > 0 || left) { doors.out(`share: ${kind} ${slug} unshared; config/${SHARE_CONFIG_FILE} held no entry for it, and the seats it had given end`); return 0; }
        doors.err(`lares ${kind} share: no entry stands for ${slug}; nothing to unshare`); return 2;
      }
      if (standing.kind !== kind) { doors.err(`lares ${kind} share: ${slug} stands shared as a ${standing.kind} entry; unshare it through its door (\`lares ${standing.kind} share ${slug} remove=true\`)`); return 2; }
      // THE UNSHARE TAKES THE LANDED GRANTS BACK, with the entry still standing in the vessel state (the landing reads it
      // there): the owner's hive revokes each reader the entry delegated to. A grant it cannot revoke here (an owner or grantee
      // face stands shut) still reads, so the door refuses to answer "unshared", names the slug, and leaves the entry where it stands.
      const unshare = () => doors.verb("share-apply", { faces: faces.map((f) => ({ ...f })), unshare: [shareEntryKey(standing)], kind });
      let taken = await unshare();
      const byCard = heldSeats(taken, shareEntryKey(standing));
      if (byCard.length > 0) {
        if (!await endHeldSeats(doors, faces, byCard, slug, lineTyped, byCardAsked, true)) {
          const gone = whoLeft(taken, faces, shareEntryKey(standing));
          if (gone !== null) doors.err(`  ${gone} left already, though config/${SHARE_CONFIG_FILE} still names them; no landing gives a seat back until a read= line names them.`);
          doors.err(`lares ${kind} share: ${slug} stays shared with whoever your other device let in; the entry stays in config/${SHARE_CONFIG_FILE}. To try again: ${lineTyped}`);
          return 1;
        }
        taken = await unshare();
        if (taken === null) { doors.err(`lares ${kind} share: your card ended those seats, and no vessel answered to say the rest left ${slug}; the entry stays. To finish: ${lineTyped}`); return 1; }
      }
      const stillReads = Array.isArray(taken?.["standing"]) ? taken["standing"] as string[] : [];
      if (stillReads.includes(shareEntryKey(standing))) {
        doors.err(`lares ${kind} share: ${slug} stays shared. A grant its entry landed still reads, and this vessel cannot revoke it while the owner's face or a grantee's face stands shut here.`);
        doors.err(`  The entry stays in config/${SHARE_CONFIG_FILE} and the vessel state. Light the faces (\`lares pulama light N\`), then run \`lares ${kind} share ${slug} remove=true\` again.`);
        return 1;
      }
      const rest = entries.filter((r) => r !== standing && !orphans.includes(r));
      doors.file.write(shareFileText(doors, rest, faces));
      doors.out(`share: ${kind} ${slug} unshared; its entry leaves config/${SHARE_CONFIG_FILE}`);
      if (taken !== null) doors.out(`  revoked: ${Number(taken["revoked"] ?? 0)} grant(s) the entry had landed`);
      // With its line gone the household default stands again (`householdShareEntries`), and the next landing seats every face.
      if (kind === "wiki" && !isHouseCanonBag(shareEntryBag({ slug }))) doors.out(`  every face of this house can open ${slug} again; to keep it yours: lares wiki share ${slug} read=`);
      await leaveOrphans();
      const removed = await doors.verb("share-set", { slug, ...(standing.owner ? { owner: standing.owner } : {}), remove: true });
      if (removed === null) doors.out("  no vessel stands: the next boot reconciles the file into the vessel state, the file winning");
      const unsaid = seatsElsewhereLines({ unsaid: taken?.["unsaid"] }, faces);
      for (const line of unsaid) doors.out(`  ${line}`);
      return unsaid.length > 0 ? 1 : 0;
    }
    try { assertShareKindFree(slug, kind, shareEntryAgainst(entries, { slug, kind, ...(owner ? { owner } : {}) })?.kind); } catch (e) { doors.err(`lares ${kind} share: ${e instanceof Error ? e.message : String(e)}`); return 2; }
    // A SHARE NAMES ITS DELTA (idempotent and isomorphic by intent): `read=`/`write=` add names beside the standing ones,
    // `read-remove=`/`write-remove=` take names out, and every part the line leaves unnamed (the other list, the note, the
    // workspace, the owner) stands as the entry held it. The same line run again writes the same entry.
    const prior = standing?.kind === kind ? standing : undefined;
    const removing = args.options["read-remove"] !== undefined || args.options["write-remove"] !== undefined;
    if (removing && !prior) { doors.err(`lares ${kind} share: no entry stands for ${slug}; read-remove= and write-remove= take names out of a standing entry. If another device of yours shared it, run this line there`); return 2; }
    let read: string, write: string;
    try {
      const keysOf = (option: string, standing: string): string => faceKeysOf(args.options[option] ?? "", faces, parseShareFilter(standing).names, unread);
      read = shareDelta(prior?.read ?? "", keysOf("read", prior?.read ?? ""), keysOf("read-remove", prior?.read ?? ""));
      write = shareDelta(prior?.write ?? "", keysOf("write", prior?.write ?? ""), keysOf("write-remove", prior?.write ?? ""));
    } catch (e) { doors.err(`lares ${kind} share: ${e instanceof Error ? e.message : String(e)}`); return 2; }
    const note = args.options["note"] ?? prior?.note;
    const workspace = kind === "wiki" ? args.options["workspace"] ?? prior?.workspace : undefined;
    if (kind === "bag" && args.options["workspace"] !== undefined) { doors.err("lares bag share: workspace= names where a WIKI's working layer rests; a bag takes none"); return 2; }
    // THE NAME READERS SEE: the person publishes it, hears it before anything lands, and renames the wiki at home without moving it.
    // THEIR OWN WORD STAYS HOME UNTIL THEY SAY IT: a terminal shows it and waits, and Enter publishes it. Where nobody can answer, no name travels.
    // House canon goes by one word for everybody, so it publishes none.
    const published = !isHouseCanonBag(shareEntryBag({ slug }));
    if (!published && args.options["handle"] !== undefined) { doors.err(`lares ${kind} share: handle= publishes a name for a ${kind} you made; "${slug}" takes none`); return 2; }
    const told = !published ? undefined : args.options["handle"] ?? prior?.handle ?? (await doors.askName?.(slug).then((said) => said.trim() || (spellsId(slug) ? "" : slug)));
    const handle = told?.trim() || undefined;
    const entry: ShareEntry = { slug, kind, read, write, ...(prior?.wiki ? { wiki: prior.wiki } : {}), ...(handle ? { handle } : {}), ...(workspace ? { workspace } : {}), ...(owner ?? prior?.owner ? { owner: (owner ?? prior?.owner)! } : {}), ...(note ? { note } : {}) };
    // The entry keeps its place in the file, so a line that changes nothing writes the very bytes it read.
    const next = (prior ? entries.map((r) => (r === prior ? entry : r)) : [...entries, entry]).filter((r) => !orphans.includes(r));
    try { serializeShareFile(next); } catch (e) { doors.err(`lares ${kind} share: ${e instanceof Error ? e.message : String(e)}`); return 2; }
    const unchanged = prior !== undefined && serializeShareFile([prior]) === serializeShareFile([entry]);
    // A NAME TAKEN OUT TAKES ITS GRANT BACK: each face the standing entry reads for (or writes for) that the narrowed entry leaves out
    // rides the landing as a retraction, and the owner's hive revokes its landed grant (a demoted writer's read lands again).
    // A name this line takes out ends there too where the file had lost it: its seat may stand yet.
    // With the card, a writer an earlier line took out may hold the pen yet by another device's word.
    const takenFrom = (option: "read-remove" | "write-remove", list: "read" | "write"): number[] => {
      const names = parseShareFilter(faceKeysOf(args.options[option] ?? "", faces, prior ? parseShareFilter(prior[list]).names : [], unread)).names, stand = resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces })[list];
      return faces.filter((f) => f.key !== null && f.key !== entry.owner && names.includes(f.key) && !stand.includes(f.handleIndex)).map((f) => f.handleIndex);
    };
    // A WIKI'S FIRST LINE NARROWS THE HOUSEHOLD DEFAULT (`householdShareEntries`): until somebody writes a line, every face of the house reads and
    // writes there, and any landing may have seated them. So the default counts as what stood before, and whom this line leaves out gives the seat back.
    const closed = prior === undefined && kind === "wiki" && published && entry.owner !== undefined ? retractedFaces({ ...entry, ...HOUSEHOLD_DEFAULT }, entry, faces) : [];
    const retract = closed.length > 0 ? closed : prior ? [...new Set([...retractedFaces(prior, entry, faces), ...takenFrom("read-remove", "read"), ...(byCardAsked ? takenFrom("write-remove", "write") : [])])] : [];
    // THE FILE FOLLOWS THE DOOR: the entry rests in the file only after the vessel took it (or none stands), so a refusal leaves the bytes as they were.
    if (published && (prior === undefined || (prior.handle ?? null) !== (entry.handle ?? null))) {
      const word = calledOf({ slug, ...(handle ? { handle } : {}) });
      doors.out(handle ? `  they will see it as "${handle}"` : "  they will see no name for it, only its id, until they name it themselves; to publish a name, add handle='<name>'");
      if (handle) doors.out(`  lar://${word}/ opens it for them, unless a wiki of their own already goes by ${word}; then its id opens it, until they give it a name of their own`);
    }
    const set = await layShareEntry(doors, entry, prior);
    doors.file.write(shareFileText(doors, next, faces));
    // THE ECHO READS THE RESOLVED ENTRY, each face once (the answer `list=true` gives). A narrowing echoes once its grants left.
    const resolved = resolvedOf(entry, faces);
    const echo = `share: ${kind} ${slug} reads for ${resolved.read}, writes for ${resolved.write}; ${unchanged ? "unchanged in" : "written to"} config/${SHARE_CONFIG_FILE}`;
    if (retract.length === 0) doors.out(echo);
    await leaveOrphans();
    // A SHARE OPENS THE WHOLE PAST: a document carries every word it ever held, so whoever joins reads what left before them.
    const joined = newReaders(prior, entry, faces).map((i) => shareWho(faces, i));
    if (joined.length > 0) doors.out(`  ${joined.join(", ")} can read everything this ${kind} ever held, deleted pages and older wordings too. To share only what stands now, copy the pages into a new ${kind} under a word never used before, and share that one.`);
    if (set === null) {
      if (retract.length > 0) doors.out(echo);
      doors.out("  no vessel stands: the next boot reconciles the file into the vessel state, the file winning");
      if (retract.length > 0) doors.err(`  a grant a taken-out name had landed stays until a landing revokes it: run this line again with the vessel standing`);
      return 0;
    }
    // THE OPERATOR'S HAND LANDS IT: each lit grantee takes the entry by reference and a delegation from the owner's hive.
    // EACH FACE THIS LINE NAMES takes its seat afresh, though another device ended it since.
    const typedNow = ["read", "write"].map((option) => parseShareFilter(faceKeysOf(args.options[option] ?? "", faces, parseShareFilter(option === "read" ? entry.read : entry.write).names, unread))), namesNow = (key: string | null): boolean => typedNow.some((t) => t.all || (key !== null && t.names.includes(key)));
    const pairs = (of: readonly number[]): Array<{ slug: string; grantee: number }> => of.map((grantee) => ({ slug: shareEntryKey(entry), grantee })), afresh = faces.filter((f) => namesNow(f.key)).map((f) => f.handleIndex);
    let applied = await landShares(doors, faces, { ...(retract.length > 0 ? { retract: pairs(retract) } : {}), ...(afresh.length > 0 ? { afresh: pairs(afresh) } : {}) });
    const byCard = heldSeats(applied, shareEntryKey(entry));
    // THE CARD ENDS THE WHOLE SEAT, so a writer this line turns reader takes the smaller one afresh. Without it this device's own word
    // ends all the same, and the file says so: a seat given back here would hold the guest against the device that let them in.
    const heldOn = retract.length > 0 && byCard.length > 0 && !await endHeldSeats(doors, faces, byCard, slug, lineTyped, byCardAsked, byCard.every((one) => one.grantee !== undefined && !resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces }).read.includes(one.grantee)));
    if (retract.length > 0 && byCard.length > 0 && !heldOn) applied = await landShares(doors, faces, { retract: pairs(retract), afresh: pairs([...new Set([...afresh, ...retract])]) });
    if (retract.length > 0 && applied !== null) {
      const still = (Array.isArray(applied["stillGranted"]) ? applied["stillGranted"] as Array<{ slug?: unknown; grantee?: unknown }> : [])
        .filter((g) => g.slug === shareEntryKey(entry) && typeof g.grantee === "number" && !(heldOn && byCard.some((one) => one.grantee === g.grantee))).map((g) => g.grantee as number);
      if (still.length > 0 && prior === undefined) {
        // Nobody wrote the default down, so the line stands, and whoever stands shut here hears their own line to finish it.
        for (const i of still) doors.err(`  ${shareWho(faces, i)} stands shut here and may still read ${slug}. Light the face (\`lares pulama light ${i}\`), then: lares ${kind} share ${slug} read-remove=h${i}`);
      } else if (still.length > 0) {
        // THE ENTRY STANDS AS IT STOOD: the file and the vessel state take the standing entry back, its grants land again, and
        // the same line retries once the faces stand lit.
        if (text !== null) doors.file.write(text);
        await layShareEntry(doors, prior!, entry);
        await landShares(doors, faces, { afresh: pairs(still) });
        const label = (i: number): string => shareWho(faces, i);
        for (const i of still) doors.err(`lares ${kind} share: ${label(i)} still reads ${slug}: the grant its entry landed stands, and this vessel cannot revoke it while the owner's face or that face stands shut here.`);
        doors.err(`  The entry stands as it stood in config/${SHARE_CONFIG_FILE} and the vessel state. Light the faces (\`lares pulama light N\`), then run the same line again.`);
        return 1;
      }
      doors.out(echo);
      const out = closed.filter((i) => !still.includes(i) && !resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces }).read.includes(i));
      if (prior !== undefined) doors.out(`  revoked: ${Number(applied["retracted"] ?? 0)} grant(s) the names this line took out had landed`);
      else if (out.length > 0) doors.out(`  closed to ${out.map((i) => shareWho(faces, i)).join(", ")}: a wiki opens to every face of this house until its first share line says whom it reads for`);
    } else if (retract.length > 0) doors.out(echo);
    let claimsRefused = false;
    let unhandedSeats = (heldOn ? 1 : 0) + (Array.isArray(applied?.["unsaid"]) ? applied["unsaid"].length : 0);
    // A FACE THAT LOST ITS PEN names itself: it reads the wiki on, and its writes refuse from this landing.
    const demoted = demotedLine(applied, faces);
    if (demoted !== null) doors.out(`  ${demoted}`);
    for (const line of seatsElsewhereLines(applied, faces)) doors.out(`  ${line}`);
    if (applied !== null) {
      const pending = Number(applied["pending"] ?? 0);
      doors.out(`  landed: ${Number(applied["granted"] ?? 0)} grant(s)`
        + (pending > 0 ? `; ${pending} wait for a shut face (\`lares pulama light N\`, then share again)` : ""));
      for (const w of Array.isArray(applied["workingLayers"]) ? applied["workingLayers"] as Array<Record<string, unknown>> : []) {
        doors.out(`  working layer: wiki ${String(w["slug"])} shares its owner's layer with ${Number(w["members"] ?? 0)} member face(s)`);
        // EVERY SHARED WIKI CARRIES A REALM LABEL: a wiki no label holds yet takes its own, so `lares realm list` reads it. A layer
        // has an address and no realm id, so the label records none.
        if (typeof w["slug"] === "string") {
          try {
            const e = ensureRealmLabel(doors.projections(), w["slug"]);
            if (e.line !== undefined) doors.out(`  ${e.line}`);
          } catch (err) {
            // THE GRANTS LANDED ALREADY: a label that cannot be written (a refusal, a filesystem fault) names itself and never
            // aborts the share, so the owner write-back below still runs.
            doors.err(`lares ${kind} share: ${w["slug"]} took no realm label: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
        // A SEAT THAT TOOK NO LOCKBOX names itself and its cure: its saves into the working layer wait until a landing hands one.
        for (const u of Array.isArray(w["unhanded"]) ? w["unhanded"] as Array<{ handleIndex?: unknown; cause?: unknown }> : []) {
          unhandedSeats++;
          const at = typeof u.handleIndex === "number" ? u.handleIndex : null;
          const who = at === null ? "a seated face" : shareWho(faces, at);
          doors.err(`lares ${kind} share: ${who} holds a seat in the working layer of ${String(w["slug"])} and took no lockbox: ${String(u.cause ?? "refused")}`);
        }
      }
      // THE ENTRY KEEPS ITS OWNER, by key, in the vessel-local file: after a re-founding the seed re-stands the wiki at that
      // face's wear.
      const landedOwners = new Map<string, string>();
      for (const w of Array.isArray(applied["workingLayers"]) ? applied["workingLayers"] as Array<Record<string, unknown>> : []) {
        const key = faces.find((f) => f.handleIndex === w["owner"])?.key;
        if (typeof w["slug"] === "string" && key) landedOwners.set(w["slug"], key);
      }
      // The landing may have rested each wiki's id in the file (`landShares`), so the owners join the entries it holds.
      const rested = parseShareFile(doors.file.read()!);
      const owned = rested.map((r) => (r.kind === "wiki" && !r.owner && landedOwners.has(r.slug) && !rested.some((o) => o.slug === r.slug && o.owner === landedOwners.get(r.slug)) ? { ...r, owner: landedOwners.get(r.slug)! } : r));
      if (owned.some((r, i) => r !== rested[i])) {
        doors.file.write(shareFileText(doors, owned, faces));
        // ...AND IN THE VESSEL STATE, which share-apply reads: the file reaches it only at the vessel's next boot.
        for (const [i, r] of owned.entries()) if (r !== rested[i]) await layShareEntry(doors, r, rested[i]);
      }
      for (const w of Array.isArray(applied["waiting"]) ? applied["waiting"] as string[] : []) doors.out(`  waits: "${said(w)}" names no face here`);
      for (const unownedKey of Array.isArray(applied["unowned"]) ? applied["unowned"] as string[] : []) {
        const waits = next.find((r) => shareEntryKey(r) === unownedKey), owner = waits?.owner, unownedSlug = waits?.slug ?? unownedKey;
        const owners = owner ? faces.filter((f) => f.key === owner) : [];
        if (owners.length === 1) {
          const at = owners[0]!.handleIndex;
          doors.out(`  waits: ${shareWho(faces, at)} owns ${unownedSlug}; run \`lares wear ${at}\`, then this share`);
        } else doors.out(`  waits: "${unownedSlug}" stands in no catalog the daemon mount reads: run the daemon mount under the face that owns it (\`lares wear N\`) and share again, or stand it first (\`lares put title=${unownedSlug}:lar:/// create=true\`)`);
      }
      // AN ID THEY ALREADY HOLD FOR SOMETHING ELSE takes nothing of this share, and the sharer hears so by the name of the person.
      const claimed = Array.isArray(applied["claimed"]) ? applied["claimed"] as Array<{ slug: string; grantee: number }> : [];
      claimsRefused = claimed.length > 0;
      for (const one of claimed) doors.err(`  nothing landed for ${shareWho(faces, one.grantee)}: they already hold another ${kind} under the id "${next.find((r) => shareEntryKey(r) === one.slug)?.slug ?? one.slug}" carries, so they got no seat and theirs stands as it was. Copy your pages into a new ${kind} and share that one`);
      // A RECIPE GRANTS NO SEAT: a wiki shared alone leaves its other bags at home, and the line says which and for whom.
      const home = Array.isArray(applied["stayHome"]) ? applied["stayHome"] as Array<{ slug: string; bag: string; grantee: number; lent?: true }> : [];
      for (const at of new Set(home.map((one) => `${one.slug}/${one.bag}`))) {
        const all = home.filter((one) => `${one.slug}/${one.bag}` === at), { slug: wiki, bag, lent } = all[0]!, who = all.map((one) => shareWho(faces, one.grantee)).join(" · ");
        doors.out(lent ? `  stays home: "${wiki}" also reads from a bag another face shared with its owner (${bag}); ${who} reads it once that face shares it too`
          : `  stays home: "${wiki}" also reads from the bag "${bag}", which ${who} cannot read; to share it too: lares ${next.find((one) => one.slug === bag && one.kind === "wiki") ? "wiki" : "bag"} share ${bag} read='${all.map((one) => `h${one.grantee}`).join(" ")}'`);
      }
      for (const lent of Array.isArray(applied["notTheOwner"]) ? applied["notTheOwner"] as string[] : [])
        doors.err(`  not-the-owner: the faces open here hold "${next.find((r) => shareEntryKey(r) === lent)?.slug ?? lent}" by a share, and only its owner gives or ends a seat on it; wear its owner (\`lares wear N\`) and share again`);
    }
    for (const w of resolveShare({ bag: shareEntryBag(entry), entries: [entry], faces }).waiting) doors.err(`  "${said(w)}" names no face here; the entry keeps it, and it lands when one carries that name`);
    return unhandedSeats > 0 || claimsRefused ? 1 : 0;
  };
}
