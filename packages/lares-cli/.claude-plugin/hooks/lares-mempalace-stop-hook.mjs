#!/usr/bin/env node
/* Stop: the session's transcript reaches the guest MemPalace through upstream's hook (lares-mempalace-core.mjs). */
import { acquire } from "./lares-mempalace-core.mjs";

process.exitCode = acquire("stop");
