/**
 * found-route — the ONE harness helper every CLI test founding passes through (a vitest setup file).
 *
 * A founding seals custody from birth and refuses without a human route; the CLI gathers that route from a TTY
 * in production, and no flag or env var carries one. A test has no TTY, so this installs a fixed test passphrase
 * as the founding route for every suite. The passphrase guards nothing: every founding runs under a scratch root.
 */
import { seatFaceCard, seatFaceRoute } from "@lararium/node";
import { houseFaceCard } from "./test-face-card.js";
import { setFoundingRoute, setFoundingHand, setFoundingResumeRoute } from "../../src/commands/found.js";

export const TEST_PASSPHRASE = "test-founding-passphrase";
setFoundingRoute(async () => [{ t: 1, pins: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }] }]);
// A standing tree (a place's lift, a stopped founding's resume, a late face) opens by the same route.
setFoundingResumeRoute(async () => [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);

// A new face asks its own route as well; the suites answer it with the same test passphrase.
seatFaceRoute(async () => [{ t: 1, pins: [{ kind: "passphrase", passphrase: TEST_PASSPHRASE }] }]);

// Every face a suite founds grows from its scratch house's own card.
seatFaceCard(houseFaceCard);

// A suite runs under whatever launched it (a harness on the operator's machine, a CI runner), so the re-seed's hand reads a
// person's; a case that proves the gate's refusal installs its own reading.
setFoundingHand(() => ({ admit: "hand" }));
