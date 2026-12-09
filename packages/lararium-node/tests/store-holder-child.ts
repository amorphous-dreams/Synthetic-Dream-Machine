// A process that holds the store at argv[2] as argv[3] ("vessel" | "direct") through the house's own claim, and says
// `held` once it holds. It never releases: the test kills it, and the kernel's close of its sockets announces the death.
// The claim's own listening sockets keep this process standing; no timer does.
import { claimStore } from "../src/owned-store.js";

const holder = process.argv[3] === "vessel" ? "vessel" : "direct";
await claimStore(process.argv[2]!, { holder });
process.stdout.write("held\n");
