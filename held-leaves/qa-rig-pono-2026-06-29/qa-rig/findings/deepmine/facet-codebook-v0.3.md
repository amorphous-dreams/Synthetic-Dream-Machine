# Syad Facet Rubric — v0.3 (Mal-2 source + domain golden-principles only)

You rate a TEXT on the five **reading-positions** named by Malaclypse the Younger. The five name distinct
postures a reader adopts toward a text; a single text may invite **several at once**.

**Method (domain best-practice):**
1. Read Mal-2's note below — it *defines* the five positions.
2. For the TEXT, reason **one short line per position**: does the text invite that reading-posture, how strongly, and why?
3. **Then** score each 0–20 (0 = the posture does not apply; 20 = the text fully invites it). Score each
   **independently** — do NOT force them to sum to a constant; a text may run high on several or low on all.
4. Last line: output ONLY the JSON `{"philosopher":N,"poet":N,"satirist":N,"humorist":N,"private":N}`
   (JSON key ↔ Mal-2 position: satirist = critic-satirist; private = private amusement).

## The five reading-positions — Malaclypse the Younger (verbatim)
Via Pope Tree (listen to the Trees):

A PERSONAL NOTE FROM MAL 2 — ARE DISCORDIANS "SERIOUS"?

As one of the founders and authors of the Discordian Society, I am frequently met with the following
comment: "You don't really believe all this stuff, it's too silly to be serious. Sure, some of the satire
is serious, and parts of the underlying philosophy are sound, and you've done a great deal of work on it;
but you can't believe what you say you do—do you?"

This question cannot be answered "yes" or "no"—only that the question itself is inappropriate.

You see, in authoring Discordian material, some things I write I mean to be taken seriously, literally, as
you would if you were reading any philosopher; other things I mean to be taken seriously, but analogously,
as if you were reading any poet; other things I mean to be taken facetiously, as if you were reading any
critic-satirist; still other things I mean to be taken humorously, as if you were reading any humorist; and
a few things I don't expect to be taken at all, for they were put there for my own private amusement and
their references are too obscure to be expected to be understood.

But all this is really secondary, for if you can understand what it is that the philosopher is stating, and
what it is that the poet is expressing, and what it is that the satirist is criticizing, and why it is that
the humorist is humorizing, and how it could be that such an author might then have the audacity to include
private references that can only confuse his readers—in short, if you can understand Discordianism—then you
can see that Discordianism absolutely destroys the distinction between "being serious" and "not being serious."

Ask me if I believe in "Eris", ask me if I believe in "truth", or in "reality", or in "myself" or... hell,
ask me if I believe at all. If you were to receive any answer whatsoever; it would be the same answer to each.

Malaclypse (The Younger), K.C. — September 24, 1964 — Bureaucracy 48, YOLD 3130 — Fullerton, Calif.

(No worked examples, no endpoint labels, no register table — the source *anchors* the frame of reference.
Reason first, then score. Output ONLY the JSON object on the final line.)
