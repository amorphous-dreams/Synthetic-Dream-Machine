#!/usr/bin/env node
// Committed bin shim: exists at install time so pnpm's bin link never
// dangles on a cold clone (the dist target only exists after a build —
// the cold-start wart found on the 2026-06-11 blank-slate rebuild).
try {
  const argv = process.argv.slice(2);
  // A BENCH SEATED WITH A HOUSE CLI hands the call to it (./house-cli-route.mjs), so the bench speaks the served house's doors.
  const { houseCliRoute, HOUSE_CLI_ENV } = await import("./house-cli-route.mjs");
  const routed = houseCliRoute({ cwd: process.cwd(), self: new URL(import.meta.url).pathname, env: process.env });
  if (routed !== null) {
    const { spawnSync } = await import("node:child_process");
    const r = spawnSync(process.execPath, [routed, ...argv], { stdio: "inherit", env: { ...process.env, [HOUSE_CLI_ENV]: routed } });
    process.exit(r.status ?? (r.signal ? 128 : 1));
  }
  // A RECORD CALL TAKES ITS DOOR'S OWN ENTRY (../dist/src/door-entry.js): a call word at the head, inside a container (the bridge
  // reads "local", so the call rides the vessel's own socket under the image's house root) or on a host that names no house root
  // (the house door answers). The dispatcher's whole table never loads. A host shell that names its own root keeps runCli.
  const inContainer = (process.env.LARES_IN_CONTAINER ?? "").trim() !== "";
  const ownRoot = (process.env.LAR_ROOT ?? "").trim() !== "";
  const head = argv[0] ?? "";
  const recordHead = ["get", "put", "delete", "rename", "msg", "watch"].includes(head) || head.startsWith("lar:///")
    || /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(head);
  // A HOST DOOR NEEDS THE DISPATCHER: the fast road seats none, so an address the bin seats as a host door goes to runCli.
  // A bearing (`a.b.c`) spells the same address as `lar:///a.b.c`, so both read against the one list.
  const hostDoor = recordHead && head.includes(".")
    && (await import("../dist/src/host-door-addresses.js")).HOST_DOOR_ADDRESSES.includes(head.startsWith("lar:///") ? head : `lar:///${head}`);
  if ((inContainer || !ownRoot) && !hostDoor && recordHead
    && !argv.slice(1).some((t) => t === "help" || t.startsWith("help=") || t === "--help" || t === "-h")) {
    const { doorMain } = await import("../dist/src/door-entry.js");
    doorMain();
  } else if (argv[0] === "mcp" && argv[1] === "aho" && (argv.length === 2 || argv[2] === "--")) {
    // THE AHO RUNS BEFORE THE DISPATCHER LOADS. A harness spawns this line as its MCP seat, and the seat sees every
    // tool call, so it loads its own module and the core alone: no custody, no vessel, no house root.
    const { ahoMain } = await import("../dist/src/mcp-aho.js");
    // `lares mcp aho` alone takes the house's own surface; `-- <argv>` names another child.
    process.exitCode = await ahoMain(argv.length === 2 ? null : argv.slice(3));
  } else {
    const { runCli } = await import("../dist/src/bin/lares.js");
    runCli();
  }
} catch (err) {
  if (err?.code === "ERR_MODULE_NOT_FOUND") {
    // THREE BREAKS THROW ONE CODE. A missing dist entry means the tree never built. An entry that stands but imports a
    // PACKAGE the workspace no longer links (a bare specifier: Node says "Cannot find package") means `pnpm install` owes
    // this checkout a relink, and a rebuild never cures it. An entry that imports a missing FILE (a relative dist path)
    // means a stale or partial build, and a rebuild cures it.
    const { existsSync } = await import("node:fs");
    if (!existsSync(new URL("../dist/src/bin/lares.js", import.meta.url))) {
      console.error("lares: not built yet — run `pnpm -r build` first.");
    } else if (/Cannot find package /.test(String(err.message))) {
      console.error(`lares: ${err.message}`);
      console.error("lares: a workspace link broke: run `pnpm install` in this checkout.");
    } else {
      console.error(`lares: ${err.message}`);
      console.error("lares: the build stands stale or partial (a dist file is missing): run `pnpm -r build` in this checkout.");
    }
    process.exit(1);
  }
  throw err;
}
