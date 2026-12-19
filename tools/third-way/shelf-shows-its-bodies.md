# The shelf shows its bodies

`lar:///iris.the-shelf.shows-its-bodies` · 2026-12-18 · stream iris/the-shelf.shows-its-bodies

The PRIVATE road from `shelf-reads-through-the-floor.md`: the library stays off the floor, since the operator has not declared the library bag public.

## The road

`packages/lararium-tw5/src/library-shelf-cap.ts` (`hasLibraryShelf`, stacked in `wiki-behavior.ts`) runs in the `library` wiki's island alone. It reads each index record (`lar:///ha.ka.ba/lares/library/<kind>`) in the wiki VM. For each pinned line (`library@<commit>:shelves/<kind>/<name>` plus its `ni:///sha-256;…` anchor), it asks the island's `resolveByCid`, which the vessel answers out of the library realm's git at the pinned commit (`libraryBlobReader`). It checks the digest and the byte count against the line, then splits each body that declares a carrier frame into its records. It lays those records as TiddlyWiki SHADOWS through one volatile plugin (`$:/temp/lares/library/shelf`, the island book's road). No store, bag or CRDT document takes a copy. The wiki keeps one index record per kind and nothing per body.

A line with no commit, a pin outside its shelf path, bytes the house cannot serve, a digest or size that misses, a body declaring a title outside the library or claiming an index title, and two bodies claiming one title each lay a REFUSED record (`shelf-refused`) at the line's address (`lar:///ha.ka.ba/lares/library/<kind>/<name>`) and at every library title the unverified bytes claim. No fallback answers in their place. Change events on an index title re-lay the shadows. No clock decides.

Proof: `packages/lararium-tw5/tests/library-shelf-cap.test.ts` (a booted wiki renders `{{…/hexagram-01#/reading}}` from the shelf with no tiddler under the title; tampered, unpinned and stray bodies render refused; a moved index re-lays). `packages/lararium-node/tests/library-shelf-shows.test.ts` covers the git road on a scratch realm with no bag twin. A read-only probe ran the cap's reader over the live realm (`~/.lares/realms/library` @ `a164919`): 260 records (130 roots, 130 `#/reading` slots) laid, 0 refused.

## What stands redundant (listed, NOT burned; waits for the operator's word)

A record in the CRDT shadows its shelf shadow as long as it stands, and a hand-authored tiddler overrides any shadow, so a twin still renders in place of the shelf until it burns. Each of these 130 files sits byte-identical to `shelves/<kind>/<name>`, and its kind's index pins it. Each file pours two records into `lar:///ha.ka.ba/bags/library`: the root title below and `<title>#/reading`. That makes 260 records in all.

Burn road on the word: a realm commit removing the 130 files under `~/.lares/realms/library/bags/library/ha.ka.ba/lares/library/oracles/{doa,e-jing}/hexagram-*.mem` (the two `oracles/<kind>/index.mem` method carriers stay, since no shelf holds them), and the tombstones of the 260 records in the library canon bag.

| kind | file (under `bags/library/ha.ka.ba/lares/library/oracles/<kind>/`) | root title (plus `#/reading`) |
|---|---|---|
| doa | hexagram-01.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-01` |
| doa | hexagram-02.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-02` |
| doa | hexagram-03.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-03` |
| doa | hexagram-04.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-04` |
| doa | hexagram-05.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-05` |
| doa | hexagram-06.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-06` |
| doa | hexagram-07.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-07` |
| doa | hexagram-08.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-08` |
| doa | hexagram-09.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-09` |
| doa | hexagram-10.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-10` |
| doa | hexagram-11.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-11` |
| doa | hexagram-12.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-12` |
| doa | hexagram-13.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-13` |
| doa | hexagram-14.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-14` |
| doa | hexagram-15.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-15` |
| doa | hexagram-16.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-16` |
| doa | hexagram-17.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-17` |
| doa | hexagram-18.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-18` |
| doa | hexagram-19.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-19` |
| doa | hexagram-20.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-20` |
| doa | hexagram-21.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-21` |
| doa | hexagram-22.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-22` |
| doa | hexagram-23.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-23` |
| doa | hexagram-24.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-24` |
| doa | hexagram-25.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-25` |
| doa | hexagram-26.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-26` |
| doa | hexagram-27.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-27` |
| doa | hexagram-28.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-28` |
| doa | hexagram-29.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-29` |
| doa | hexagram-30.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-30` |
| doa | hexagram-31.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-31` |
| doa | hexagram-32.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-32` |
| doa | hexagram-33.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-33` |
| doa | hexagram-34.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-34` |
| doa | hexagram-35.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-35` |
| doa | hexagram-36.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-36` |
| doa | hexagram-37.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-37` |
| doa | hexagram-38.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-38` |
| doa | hexagram-39.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-39` |
| doa | hexagram-40.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-40` |
| doa | hexagram-41.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-41` |
| doa | hexagram-42.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-42` |
| doa | hexagram-43.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-43` |
| doa | hexagram-44.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-44` |
| doa | hexagram-45.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-45` |
| doa | hexagram-46.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-46` |
| doa | hexagram-47.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-47` |
| doa | hexagram-48.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-48` |
| doa | hexagram-49.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-49` |
| doa | hexagram-50.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-50` |
| doa | hexagram-51.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-51` |
| doa | hexagram-52.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-52` |
| doa | hexagram-53.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-53` |
| doa | hexagram-54.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-54` |
| doa | hexagram-55.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-55` |
| doa | hexagram-56.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-56` |
| doa | hexagram-57.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-57` |
| doa | hexagram-58.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-58` |
| doa | hexagram-59.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-59` |
| doa | hexagram-60.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-60` |
| doa | hexagram-61.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-61` |
| doa | hexagram-62.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-62` |
| doa | hexagram-63.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-63` |
| doa | hexagram-64.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-64` |
| doa | hexagram-pi.mem | `lar:///ha.ka.ba/lares/library/oracles/doa/hexagram-pi` |
| e-jing | hexagram-01.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-01` |
| e-jing | hexagram-02.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-02` |
| e-jing | hexagram-03.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-03` |
| e-jing | hexagram-04.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-04` |
| e-jing | hexagram-05.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-05` |
| e-jing | hexagram-06.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-06` |
| e-jing | hexagram-07.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-07` |
| e-jing | hexagram-08.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-08` |
| e-jing | hexagram-09.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-09` |
| e-jing | hexagram-10.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-10` |
| e-jing | hexagram-11.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-11` |
| e-jing | hexagram-12.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-12` |
| e-jing | hexagram-13.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-13` |
| e-jing | hexagram-14.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-14` |
| e-jing | hexagram-15.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-15` |
| e-jing | hexagram-16.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-16` |
| e-jing | hexagram-17.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-17` |
| e-jing | hexagram-18.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-18` |
| e-jing | hexagram-19.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-19` |
| e-jing | hexagram-20.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-20` |
| e-jing | hexagram-21.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-21` |
| e-jing | hexagram-22.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-22` |
| e-jing | hexagram-23.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-23` |
| e-jing | hexagram-24.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-24` |
| e-jing | hexagram-25.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-25` |
| e-jing | hexagram-26.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-26` |
| e-jing | hexagram-27.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-27` |
| e-jing | hexagram-28.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-28` |
| e-jing | hexagram-29.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-29` |
| e-jing | hexagram-30.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-30` |
| e-jing | hexagram-31.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-31` |
| e-jing | hexagram-32.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-32` |
| e-jing | hexagram-33.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-33` |
| e-jing | hexagram-34.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-34` |
| e-jing | hexagram-35.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-35` |
| e-jing | hexagram-36.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-36` |
| e-jing | hexagram-37.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-37` |
| e-jing | hexagram-38.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-38` |
| e-jing | hexagram-39.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-39` |
| e-jing | hexagram-40.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-40` |
| e-jing | hexagram-41.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-41` |
| e-jing | hexagram-42.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-42` |
| e-jing | hexagram-43.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-43` |
| e-jing | hexagram-44.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-44` |
| e-jing | hexagram-45.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-45` |
| e-jing | hexagram-46.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-46` |
| e-jing | hexagram-47.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-47` |
| e-jing | hexagram-48.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-48` |
| e-jing | hexagram-49.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-49` |
| e-jing | hexagram-50.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-50` |
| e-jing | hexagram-51.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-51` |
| e-jing | hexagram-52.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-52` |
| e-jing | hexagram-53.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-53` |
| e-jing | hexagram-54.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-54` |
| e-jing | hexagram-55.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-55` |
| e-jing | hexagram-56.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-56` |
| e-jing | hexagram-57.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-57` |
| e-jing | hexagram-58.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-58` |
| e-jing | hexagram-59.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-59` |
| e-jing | hexagram-60.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-60` |
| e-jing | hexagram-61.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-61` |
| e-jing | hexagram-62.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-62` |
| e-jing | hexagram-63.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-63` |
| e-jing | hexagram-64.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-64` |
| e-jing | hexagram-pi.mem | `lar:///ha.ka.ba/lares/library/oracles/e-jing/hexagram-pi` |
