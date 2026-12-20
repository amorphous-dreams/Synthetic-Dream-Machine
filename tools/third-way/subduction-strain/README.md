# Subduction under strain

Trial scripts for `lar:///ha.ka.ba/memory/forge/research/subduction-under-strain-2026-12-20`. They run the published packages from a scratch folder and touch nothing of the house's own code, `package.json` or lockfile.

    ./run.sh /tmp/subduction-trial                     # install the pinned packages, copy the scripts
    ./run.sh /tmp/subduction-trial q2-clock.mjs        # run one

| script | question |
| --- | --- |
| `q1-reconnect.mjs main <drop\|overlap\|control> <cycles per client>` | a long-lived server, four clients, reconnects while edits flow |
| `q1b-twice.mjs` | one key on two links; a half-open link |
| `q1c-burst.mjs` | a burst of edits on one link nobody cuts |
| `q1d-residue.mjs` | what reconnects alone leave in memory |
| `q2-clock.mjs` | a client's clock running wrong |
| `q3-stranger.mjs` · `q3b-junk.mjs` | what a stranger gets; what junk bytes do |
| `q4-turn.mjs` | a rule that turns while the peer stays connected |
| `q5-keys.mjs` | two backends, two signers, one document: what crosses |
| `q6-memory.mjs` | memory at 1, 5 and 20 backends |

Debug build of the engine: `NODE_OPTIONS="--import=$PWD/debug-wasm.mjs" DEBUG_WASM=1` ahead of `node`, run from the scratch folder.
