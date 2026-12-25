import type { BrowserVesselOptions } from "../src/open-browser-vessel.js";

/** The boot options a test hands the vessel: it names no host and no wiki, and boots on the vessel's own ground. */
export const vesselOptions = (options: Omit<BrowserVesselOptions, "hostId" | "wikiId">): BrowserVesselOptions => options as BrowserVesselOptions;
