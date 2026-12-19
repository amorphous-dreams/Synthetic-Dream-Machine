# Burn rolls

`lar:///house.sheds.what-it-made/the-burn-rolls-stand-ready` · stream house-sheds-what-it-made/the-burn-rolls.stand-ready

Three burns wait on the operator's word. Each rolls as a one-line hand act: a script that reads the live house through `lares` doors, lists exact titles and recipes, and walks every delete's law dry (`mu=overview` lands nothing). `--dry`, the default, writes nothing. `--burn` prints the git heads that hold each record's restore before it moves anything, writes every record whole into an ash file (`$LARES_BURN_ASH`, else `~/.local/state/lares/burn-rolls/<roll>.<heads>.jsonl`), deletes each record under its own base (a record that moved since the read answers `conflict` and stays), and reads every rolled title back until each answers absent. No clock decides: base hashes and git heads gate each act.

## The three hand lines

```sh
node tools/burn-rolls/f2-sprite-era.mjs --burn
node tools/burn-rolls/library-bag-twins.mjs --burn
node tools/burn-rolls/library-working-copies.mjs --burn
```

Each runs from the checkout against the host house (`LARES_HOUSE`, else `~/.lares`). Run the same line without `--burn` first and read its list.

## (1) F2 sprite era · `f2-sprite-era.mjs`

Source: `lar:///ha.ka.ba/memory/forge/plans/percussive-maintenance` family F2. The roll takes the four filters F2 names, each in its recipe, and walks two roads, by the familiar's ruling (the house manages its tools):

- the daemon's memory traces burn through the house's own road, `lares spirit otakiage <pet>`, one hand act per sprite pet, never by a direct delete. Otakiage pins each record in the face's projection git first, holds whatever a link still reaches, and asks the person at the terminal; it refuses a seat (`hand-act-only`), so the dry lists each act with the traces its pet owns and leaves otakiage's own dry to the terminal;
- the shrine streams and the ear cursors leave by direct delete, each root with `family=true` (its slots leave inside the root's act), each walked dry under its base.

The burn runs otakiage first, reads every trace back (a trace otakiage holds stays and gets named, never deleted by hand), then runs the deletes against a fresh read (a record otakiage already took counts as gone), and reads each back at 0.

Off the roll, each named in the dry output with its reason:

- a title the checkout cites (`git grep` over every tracked file, exact token: the `ha.ka.ba/…` path, or the `<pet>-sprite-awakens/<tail>` form);
- a home a lifted open names (`…/percussive-maintenance/sprite-era-opens`, its `Home:` lines);
- the lane's lift homes, `memory/gems/*-sprite-awakens` and `memory/finding/*-sprite-awakens#/findings`: hum lifted the lane's gems and the operator's words into them;
- a slot whose root stays off.

Restore: the daemon face's git (`faces/<worn face>`, which tracks the daemon wiki's mirror) and the forge realm's git (`realms/forge`), both heads printed first, plus the ash file.

Dry against the live house:

| group | recipe | road | answer | roll | off |
|---|---|---|---|---|---|
| memory traces | default | `lares spirit otakiage <pet>` | 106 | 102 | 4 |
| shrine streams | default | direct delete | 90 | 82 | 8 |
| shrine streams | forge | direct delete | 140 | 132 | 8 |
| ear cursors (`memory/seat/*/ear-*`) | forge | direct delete | 48 | 48 | 0 |
| total | | | 384 | 364 | 20 |

The otakiage acts, one per sprite pet: `vulcan-sprite-awakens` (43 traces), `iris-sprite-awakens` (35), `agathodaemon-sprite-awakens` (20), `pulama-sprite-awakens` (3), `talos-sprite-awakens` (1). The 262 direct deletes run after them.

The 20 off the roll:

- 4 daemon shrine roots and the 4 slots they carry (`agathodaemon-sprite-awakens` with `#/intent`, `#/kulana`, `#/streams`; `iris-sprite-awakens`; `vulcan-sprite-awakens` with `#/kulana`; `iris-sprite-awakens/msg/fold/19858073a87123`): test fixtures cite them;
- 8 forge streams that test fixtures cite by full address: `agathodaemon-sprite-awakens/breath.burns.its-own-residue`, `iris-sprite-awakens/{codex.om-hook.seats, ewer.pours.by-aperture, ewer.pours.every-breath, msg.names.another-island, msg/fold/19858073a87123, papalohe.flows.live}`, `talos-sprite-awakens/talos.crest.hears-ci`;
- 4 lift homes: `memory/gems/{agathodaemon,vulcan}-sprite-awakens`, `memory/finding/{agathodaemon,vulcan}-sprite-awakens#/findings`.

A fixture cites an address as test data and reads no live record, so the operator may rule those 16 free; the roll holds them off until a ruling or a fixture rename frees them.

## (2) Library bag twins · `library-bag-twins.mjs`

Source: `tools/third-way/shelf-shows-its-bodies.md`. A twin rides the roll only where its bytes equal the shelf body its kind's index pins (the blob `library@<commit>:shelves/<kind>/<name>` in the realm git), the pin's anchor and byte count agree, the file declares the title it pours, both records rest in `lar:///ha.ka.ba/bags/library`, the realm git tracks the file clean, and the bag delete would move exactly the root and its `#/reading`.

The burn prints the library realm's head, writes the ash, removes the files and commits that removal in the realm git by pathspec (so no founding ingests them back), then retracts each root with its `#/reading` from the bag (`bag=lar:///ha.ka.ba/bags/library because=realm-book family=true base=<hash>`), and reads each back absent from the bag. The shelf's shadows answer the titles afterward. The `oracles/<kind>/index.mem` method carriers stay: no shelf holds them.

Dry against the live house (realm `a164919`): doa 65 files, 130 records; e-jing 65 files, 130 records; 130 files and 260 records roll; 0 held. Every twin matched its pinned shelf blob byte for byte.

## (3) Hiding working copies · `library-working-copies.mjs`

`lar:///ha.ka.ba/lares/library/{discordia,kumulipo,mark-twain}` each stand in `lar:///ha.ka.ba/wikis/library/working` over the index the bag holds. The dry prints, per index, each field that differs and the text line by line (`-` the bag, `+` the working copy). The burn retracts each working copy (`way=reveal family=true base=<hash>`), the bag's index surfaces, and the read-back checks the working layer absent and the wiki answering the bag.

What each copy hides, in brief: the working copy carries `collection`, `namespace` and `uri-path` and drops `kind`; its table loses the `Rests` and `Licence` columns, so no line pins a body to a commit; its anchors and byte counts differ from the bag's pinned ones (discordia 5 bodies, kumulipo 2, mark-twain 6; one discordia anchor, `prometheus-rising.djvu.txt`, matches); its `bytes` total runs higher (discordia 694457 against 693895, kumulipo 505433 against 505255, mark-twain 16715743 against 16389735). The shelf cap reads the index the wiki answers, so these copies leave the shelf without a pin.

Dry against the live house: 3 working copies roll, 0 held.
