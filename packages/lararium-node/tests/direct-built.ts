/**
 * direct-built — `direct-store` over the BUILT package, for a suite that opens a whole vessel. A vessel's islands run built files, so
 * such a suite holds its commands from `dist`; the custody seat rests in a module, and a command asks the copy its opener seated.
 */
import { directOver } from "./direct-store.js";
import { ownedStore, vesselPlace } from "../dist/src/owned-store.js";
import { foundingPlace } from "../dist/src/commands/init.js";

export const direct = directOver({ ownedStore, vesselPlace, foundingPlace } as unknown as Parameters<typeof directOver>[0]);
