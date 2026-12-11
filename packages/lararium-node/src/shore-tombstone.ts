/**
 * THE SHORE'S TOMBSTONE — a pending removal an AI seat may carry out, once canon's own history deleted its file.
 *
 * `lares shore remove` answers any pending removal and runs on a person's hand alone. A removal the checkout's history
 * already settled needs no person: develop deleted the carrier's source file, so the removal follows canon and guesses
 * nothing. `tombstone` carries exactly those entries and refuses the rest by name, `tombstone-needs-hand`, with the
 * `lares shore remove` line a hand runs for them.
 *
 * THE VESSEL READS THE GIT HALF ITSELF. An entry stands licensed where its file rests inside a git checkout the house names
 * (`LAR_BAGS`' parent, `/workspace`), the file stands absent from develop's tree, and a commit on develop's history deleted
 * it. The caller names the lei half (`lei`: the branch whose standing kukulu lei, with a return left, licensed the act);
 * the CLI reads that lei the way the rite reads it, and the shim's gate reads it at rest (`pulama-lei-read.mjs`). This
 * door asks for the claim and weighs nothing a lei signs.
 *
 * WALLED: each git run sets every key that can name a program to a value that runs none, drops the caller's `GIT_*`, reads
 * no global or system config, and bounds its wait.
 */
import { spawnSync } from "node:child_process";
import { existsSync, realpathSync, statSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

/** The branch whose history licenses a removal: canon follows develop, the remote ref first. */
export const CANON_REFS: readonly string[] = ["origin/develop", "develop"];

/** The refusal an entry with no deleting commit on develop answers with. */
export const TOMBSTONE_NEEDS_HAND = "tombstone-needs-hand";

const WALLED = [
  "log.showSignature=false", "gpg.program=/bin/false", "gpg.ssh.program=/bin/false", "gpg.x509.program=/bin/false",
  "core.fsmonitor=false", "core.pager=cat", "core.hooksPath=/dev/null", "diff.external=", "core.quotepath=off",
];

type Git = (args: readonly string[]) => { readonly ok: boolean; readonly stdout: string };

function gitIn(top: string): Git {
  return (args) => {
    const env: Record<string, string> = {};
    for (const [k, v] of Object.entries(process.env)) if (v !== undefined && !k.startsWith("GIT_")) env[k] = v;
    env["GIT_CONFIG_GLOBAL"] = "/dev/null";
    env["GIT_CONFIG_NOSYSTEM"] = "1";
    const walls = [...WALLED, `safe.directory=${top}`].flatMap((kv) => ["-c", kv]);
    const r = spawnSync("git", ["--no-pager", ...walls, ...args], { cwd: top, env, encoding: "utf8", timeout: 5000, maxBuffer: 1 << 24, stdio: ["ignore", "pipe", "ignore"] });
    return { ok: r.status === 0 && r.error === undefined, stdout: r.stdout ?? "" };
  };
}

const real = (p: string): string | null => { try { return realpathSync(p); } catch { return null; } };
const isDir = (p: string): boolean => { try { return statSync(p).isDirectory(); } catch { return false; } };
const under = (root: string, at: string): boolean => {
  const rel = relative(root, at);
  return rel === "" || (rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel));
};

/** The roots the house names for a checkout: the canon source's parent and `/workspace`. */
export function houseCheckoutRoots(): string[] {
  const bags = process.env["LAR_BAGS"];
  return [...(bags ? [dirname(resolve(bags))] : []), "/workspace"];
}

/** The canon roots a carrier lives under in a checkout: the bags and the wikis. */
const CANON_ROOTS: readonly string[] = ["bags", "wikis"];

/** One pending carrier: the address it names and the file whose absence made it pending. */
export interface TombstoneEntry { readonly uri: string; readonly path: string }

/**
 * The deleting commit for each entry that develop's history settled, keyed by path. An entry stands settled only where EVERY develop
 * ref (`origin/develop` and `develop`) agrees: the file stands absent from the tree, a commit in
 * that ref's history deleted it, and no file under the canon roots (`bags`, `wikis`) of that tree names the carrier's address anywhere (a rename, a JSON title or a
 * lingering reference keeps the removal for the hand). Both refs must resolve.
 * A shallow checkout reads nothing (its history cannot show a deletion), and a path outside every named checkout rides absent.
 * Never throws.
 */
export function deletedOnDevelop(entries: readonly TombstoneEntry[], roots: readonly string[] = houseCheckoutRoots()): Map<string, string> {
  const found = new Map<string, string>();
  try {
    const trusted = [...new Set(roots.map(real).filter((r): r is string => r !== null))];
    for (const { path: given, uri } of entries) {
      let standing = dirname(resolve(given));
      while (!isDir(standing) && dirname(standing) !== standing) standing = dirname(standing);
      const dir = real(standing);
      if (dir === null) continue;
      const root = trusted.filter((r) => under(r, dir)).sort((a, b) => a.length - b.length)[0];
      if (root === undefined) continue;
      let top: string | null = null;
      for (let d = dir; under(root, d); d = dirname(d)) {
        if (existsSync(join(d, ".git"))) { top = d; break; }
        if (d === root || dirname(d) === d) break;
      }
      if (top === null) continue;
      const git = gitIn(top);
      if (git(["rev-parse", "--is-shallow-repository"]).stdout.trim() !== "false") continue;
      const rel = relative(top, join(dir, relative(standing, resolve(given)))).split(sep).join("/");
      // BOTH develop refs must resolve: a checkout holding one reads a stale or local-only view, and it refuses.
      const refs = CANON_REFS.filter((r) => git(["rev-parse", "--verify", "-q", `${r}^{commit}`]).ok);
      if (refs.length !== CANON_REFS.length) continue;
      let sha = "";
      const settled = refs.every((ref) => {
        if (git(["--literal-pathspecs", "cat-file", "-e", `${ref}:${rel}`]).ok) return false;
        // ANY OCCURRENCE OF THE CARRIER'S ADDRESS in develop's canon roots keeps the removal for the hand (a rename, a JSON title,
        // a lingering reference alike): git grep answers ok on a match.
        if (git(["grep", "-F", "-q", "-e", uri, ref, "--", ...CANON_ROOTS]).ok) return false;
        const deleted = git(["--literal-pathspecs", "log", ref, "--no-show-signature", "--no-ext-diff", "--diff-filter=D", "--format=%h", "-1", "--", rel]);
        if (!deleted.ok || deleted.stdout.trim() === "") return false;
        sha ||= deleted.stdout.trim();
        return true;
      });
      if (settled) found.set(given, sha);
    }
  } catch { /* a read that fails licenses nothing */ }
  return found;
}
