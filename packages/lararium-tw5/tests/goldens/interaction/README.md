# Interaction goldens — scripts of acts over a frozen world

One file per script, `NN-<family>-<name>.json`, each pinning one loss a surface could make of a person's act. A script names controls and
acts, never a DOM API. `blocks-runner.ts` walks them (`tests/interaction-goldens.blocks.test.ts`): it renders the world's root template
into a recording document and fires each act on the node the script names, the road the record port takes for a label's click.

```
{
  "golden":  "lar:///ha.ka.ba/lares/docs/pono/dreamdom#/conformance/interaction/<n>",
  "pins":    "the loss this script pins",
  "world":   { "tiddlers": [...], "story": [...], "root": "<wikitext of the root template>" },
  "steps":   [ step, ... ]
}
```

| verb | carries | meaning |
|---|---|---|
| `frame` | `"first"` or `"next"` | the rendering as it stands |
| `act` | `control`, `action`, `wholeValue?`, `modifiers?`, `key?`, `geometry?` | one act on the named control |
| `write` | `records` | a whole-record write landing in the store from a peer |
| `expect` | `writes?`, `messages?`, `frame?`, `answers?`, `page?` | the records written (`tombstone: true` for a deletion), the `tm-*` messages dispatched, and what the rendering holds |

A control names itself by a CSS class the script's root template sets, or by `tag.class`. A step this host has no road for (a page's own
state, a revision) records a named refusal, and the test names each one it expects.
