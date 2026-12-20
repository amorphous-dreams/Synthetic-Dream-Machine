/**
 * ci-annotations — a CI run prints one GitHub annotation per failing test, so the check-run names the red where the job log
 * went unread: the forge holds no token for job logs, yet it reads a job's check-run annotations on the public REST door
 * (`tools/gh-rest.mjs`, `tools/ci-verdict.mjs`). Without these lines the annotation says only "Process completed with exit code 1."
 *
 *   ::error file=<repo path>,title=<failing test>::<test file> > <full test name>
 *
 * GitHub shows ten annotations per step, so a cell prints ten at most; when more failed, the tenth carries the total.
 * The printing only follows a report the run already holds, and only where GITHUB_ACTIONS stands. Its exit code and every
 * gate stay with the caller. Pure over the report; the print takes its sink as a port.
 */
import { isAbsolute, relative, sep } from "node:path";

/** GitHub shows this many annotations per step. */
export const ANNOTATION_CAP = 10;
/** The title of the tenth annotation when more tests failed than the cap names. The reader (ci-verdict) knows it by this title. */
export const MORE_TITLE = "more failing tests";

/** Escape a workflow-command message by GitHub's rules. */
export const escapeData = (s) => String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
/** Escape a workflow-command property value by GitHub's rules. */
export const escapeProperty = (s) => escapeData(s).replace(/:/g, "%3A").replace(/,/g, "%2C");

/** A report's file name as a repo-relative posix path where it sits under `root`; a relative or foreign path stays as it stands. */
export function repoPath(name, root) {
  const raw = String(name ?? "?");
  if (!root || !isAbsolute(raw)) return raw.replaceAll("\\", "/");
  const rel = relative(root, raw);
  return (rel.startsWith("..") || isAbsolute(rel) ? raw : rel).split(sep).join("/");
}

/**
 * The failing tests of one vitest JSON report: `{ file, name }` each. A file that failed outside any case (a hook that threw, a
 * load error) names itself, since vitest exits 1 for it and counts no failing test.
 */
export function failingTests(report, root) {
  const out = [];
  for (const tr of report?.testResults ?? []) {
    const file = repoPath(tr.name, root);
    const cases = (tr.assertionResults ?? []).filter((t) => t?.status === "failed");
    for (const t of cases) out.push({ file, name: String(t.fullName ?? t.title ?? "?") });
    if (cases.length === 0 && tr.status === "failed") out.push({ file, name: "failed outside any test" });
  }
  return out;
}

/** The annotation lines for `failures`: each failing test, or nine and one that names the total when more than `cap` failed. */
export function annotationLines(failures, cap = ANNOTATION_CAP) {
  const line = ({ file, name }) => `::error file=${escapeProperty(file)},title=${escapeProperty(name.slice(0, 200))}::${escapeData(`${file} > ${name}`)}`;
  if (failures.length <= cap) return failures.map(line);
  const rest = failures.length - (cap - 1);
  return [...failures.slice(0, cap - 1).map(line),
    `::error title=${escapeProperty(MORE_TITLE)}::${escapeData(`${rest} more failing tests beyond the ${cap - 1} named (${failures.length} failing in all)`)}`];
}

/** Print the annotations for `failures` where GITHUB_ACTIONS stands; returns the count of lines printed. */
export function annotateFailures(failures, { env = process.env, write = (l) => console.log(l), cap = ANNOTATION_CAP } = {}) {
  if (env.GITHUB_ACTIONS !== "true" || failures.length === 0) return 0;
  const lines = annotationLines(failures, cap);
  for (const l of lines) write(l);
  return lines.length;
}
