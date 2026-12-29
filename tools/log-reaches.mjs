// log-reaches.mjs — wait on a child process by its own words. Meme: lar:///ha.ka.ba/memory/rulings/small-tests-here-full-runs-in-the-cloud

/**
 * Resolve once the daemon's log carries `mark` (true) or the daemon leaves (false): each chunk it writes and its exit are
 * the only events read.
 */
export function logReaches(child, read, mark) {
  return new Promise((ok) => {
    const look = () => { if (read().includes(mark)) { done(true); } };
    const left = () => done(read().includes(mark));
    const done = (v) => { child.stdout?.off("data", look); child.stderr?.off("data", look); child.off("exit", left); child.off("error", left); ok(v); };
    child.stdout?.on("data", look); child.stderr?.on("data", look);
    child.once("exit", left); child.once("error", left);
    if (child.exitCode !== null || child.signalCode !== null) left(); else look();
  });
}
