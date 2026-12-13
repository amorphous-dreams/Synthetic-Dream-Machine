/**
 * keep-trees-rig — owner trees under a scratch house root, each its own git history, and LOCAL bare remotes beside them: the keep's
 * pushes land in `file://` repos under the scratch root and never reach any host beyond this machine.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/** git in `dir`, clear of any hook's own git env, under a fixed neutral identity; throws on a non-zero exit. */
export function git(dir: string, ...args: string[]): string {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  const r = spawnSync("git", ["-c", "user.name=Rig", "-c", "user.email=rig@lares.invalid", "-c", "init.defaultBranch=main", "-c", "protocol.file.allow=always", ...args], { cwd: dir, env: { ...env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" }, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} in ${dir} answered ${String(r.status)}: ${r.stderr}`);
  return r.stdout.trim();
}

/** Write `text` at `rel` inside `dir` and commit it; answers the new commit. */
export function commitFile(dir: string, rel: string, text: string): string {
  const abs = join(dir, ...rel.split("/"));
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, text);
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", `rig: ${rel}`);
  return git(dir, "rev-parse", "HEAD");
}

/** A bare repo under `remotes/` in the scratch root; answers its `file://` url. */
export function bareRemote(root: string, name: string): { readonly dir: string; readonly url: string } {
  const dir = join(root, "remotes", `${name}.git`);
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "--bare");
  return { dir, url: `file://${dir}` };
}

/**
 * One owner tree `<root>/<rel>` with a wiki leaf committed (`wikis/<slug>/<slug>.tid`), and, where `origin` holds, a bare
 * remote named after it set as its `origin`. Answers the tree's dir and its remote's url (null with none).
 */
export function ownerTree(root: string, rel: string, opts: { readonly origin?: boolean; readonly slug?: string } = {}): { readonly dir: string; readonly url: string | null; readonly bare: string | null } {
  const dir = join(root, ...rel.split("/"));
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q");
  const slug = opts.slug ?? rel.split("/").pop()!.replace(/[^a-z0-9-]/g, "") + "-notes";
  commitFile(dir, `wikis/${slug}/${slug}.tid`, `title: ${slug}\n\nthe ${slug} leaf\n`);
  if (opts.origin !== true) return { dir, url: null, bare: null };
  const remote = bareRemote(root, rel.replace("/", "-"));
  git(dir, "remote", "add", "origin", remote.url);
  return { dir, url: remote.url, bare: remote.dir };
}
