// vitest-still-running — the vitest plugin that seats the stranded guard and the reporter that witnesses a run.
//
// `stillRunning()` goes in a config's `plugins`, once per project that inherits none. It adds tools/vitest-stranded-guard.mjs
// to every project that runs in Node and one reporter to the run, beside whatever `--reporter` names.
//
// NO LIMIT STANDS. It seats `testTimeout` and `hookTimeout` at 0 for every project, whatever the config says: a slow machine
// turns no sound test red. A stuck test ends by the guard, by a hand on its worker, or by the job that holds the whole run.
//
// THE REPORTER WITNESSES, IT ENDS NOTHING. Each look names every test and hook that already stood at the look before,
// when it began, and what its worker holds. A person or a peer reads that and may end the one worker; vitest then names the
// file, runs the rest and writes its reports.
//
// A RED SPEAKS AT ITS FALL. Vitest prints its errors once the whole run ends, so a later test that never ends would take every
// earlier reason with it. Each test and each file's setup that fails says its first words here, as it falls.
//
// THE RESULT FILE. With `LAR_TEST_RESULTS=<file>`, each start and each end appends one JSON line as it happens, so a run
// ended from outside leaves its results behind: a start with no end names the test that stood unfinished.
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const GUARD = fileURLToPath(new URL("./vitest-stranded-guard.mjs", import.meta.url));
const REPO = fileURLToPath(new URL("../", import.meta.url));
const LOOK_MS = 30_000;
const FALL_CHARS = 1200;

export class StillRunning {
  /** @param {{ results?: string, say?: (line: string) => void, lookMs?: number }} [opts] */
  constructor({ results = process.env.LAR_TEST_RESULTS, say = (line) => process.stderr.write(`${line}\n`), lookMs = Number(process.env.LAR_TEST_LOOK_MS) || LOOK_MS } = {}) {
    this.results = results ? resolve(results) : null;
    // The file belongs to this run: a vitest some test starts inherits no name to write over it.
    delete process.env.LAR_TEST_RESULTS;
    this.say = say;
    this.lookMs = lookMs;
    this.standing = new Map();
  }

  onInit() {
    if (this.results) mkdirSync(dirname(this.results), { recursive: true });
    // clockless: P — each look prints a witness line; it ends nothing
    this.pace = setInterval(() => this.look(), this.lookMs);
    this.pace.unref();
  }

  look() {
    for (const s of this.standing.values()) {
      if (s.looks++ > 0) this.say(`still running: ${s.file} > ${s.test}, since ${s.since.slice(11, 19)}Z, holds: ${s.holds ?? "no word from its worker (a busy loop or a synchronous child blocks it)"}`);
    }
  }

  begin(key, module, test) {
    const s = { file: this.fileOf(module), test, since: new Date().toISOString(), looks: 0 };
    this.standing.set(key, s);
    this.write({ at: "start", project: module.project.name, file: s.file, test });
  }

  end(key, module, test, state, errors = []) {
    this.standing.delete(key);
    this.falls(this.fileOf(module), test, state === "failed" ? errors : []);
    this.write({ at: "end", project: module.project.name, file: this.fileOf(module), test, state, ...(errors.length ? { errors: errors.map((e) => e.message) } : {}) });
  }

  falls(file, what, errors) { for (const e of errors) this.say(`fell: ${file} > ${what}: ${String(e.message ?? e).slice(0, FALL_CHARS)}`); }

  fileOf(module) { return relative(REPO, module.moduleId); }
  write(line) { if (this.results) appendFileSync(this.results, `${JSON.stringify(line)}\n`); }

  onTestModuleQueued(module) { this.write({ at: "file-start", project: module.project.name, file: this.fileOf(module) }); }
  onTestRunStart(specs) { this.write({ at: "run", files: specs.map((s) => relative(REPO, s.moduleId)) }); }
  onTestCaseReady(test) { this.begin(test.id, test.module, test.fullName); }
  onTestCaseArtifactRecord(test, artifact) { const s = this.standing.get(test.id); if (s && artifact.type === "lararium:holds") s.holds = artifact.held; }
  onTestCaseResult(test) { const r = test.result(); this.end(test.id, test.module, test.fullName, r.state, r.errors ?? []); }
  onHookStart({ name, entity }) { if (name.endsWith("All")) this.begin(`${entity.id}:${name}`, entity.module ?? entity, name); }
  onHookEnd({ name, entity }) { if (name.endsWith("All")) this.standing.delete(`${entity.id}:${name}`); }
  onTestModuleEnd(module) {
    for (const [key, s] of this.standing) if (s.file === this.fileOf(module)) this.standing.delete(key);
    this.write({ at: "file", project: module.project.name, file: this.fileOf(module), state: module.state(), errors: module.errors().map((e) => e.message) });
    this.falls(this.fileOf(module), "its loading", module.errors());
    for (const suite of module.children?.allSuites?.() ?? []) this.falls(this.fileOf(module), `${suite.fullName}, its setup`, suite.errors());
  }
  onTestRunEnd(_modules, unhandled, reason) { clearInterval(this.pace); this.write({ at: "run-end", reason, unhandled: unhandled.map((e) => e.message) }); }
}

/**
 * What a result file says of a run that may have ended from outside: `waits` counts the files no worker took yet,
 * `ended` says the run told its own end, and `unfinished` names each test begun and never ended, or the file where none was.
 */
export function readResults(text) {
  const lines = text.split("\n").filter(Boolean).flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } }); // a run cut mid-write leaves half a line
  const key = (l) => `${l.project ?? ""} ${l.file}`;
  const owed = lines.filter((l) => l.at === "run").reduce((n, l) => n + l.files.length, 0);
  const begun = new Map(), tests = new Map();
  let ended = false, passed = 0;
  const failed = [];
  for (const l of lines) {
    if (l.at === "file-start") begun.set(key(l), l.file);
    else if (l.at === "file") { begun.delete(key(l)); for (const [k, t] of tests) if (t.key === key(l)) tests.delete(k); }
    else if (l.at === "start") tests.set(`${key(l)} ${l.test}`, { key: key(l), name: `${l.file} > ${l.test}` });
    else if (l.at === "end") { tests.delete(`${key(l)} ${l.test}`); if (l.state === "passed") passed++; else if (l.state === "failed") failed.push(`${l.file} > ${l.test}`); }
    else if (l.at === "run-end") ended = true;
  }
  const standing = [...tests.values()];
  const unfinished = [...standing.map((t) => t.name), ...[...begun].filter(([k]) => !standing.some((t) => t.key === k)).map(([, file]) => file)];
  const taken = lines.filter((l) => l.at === "file-start").length;
  return { ran: owed > 0, ended, waits: owed - taken, unfinished, passed, failed };
}

const reported = new WeakSet();

/** The one plugin a vitest config names. */
export function stillRunning() {
  return {
    name: "lararium:still-running",
    configureVitest({ vitest, project }) {
      project.config.testTimeout = 0;
      project.config.hookTimeout = 0;
      if (!project.config.browser?.enabled && !project.config.setupFiles.includes(GUARD)) project.config.setupFiles.unshift(GUARD);
      if (reported.has(vitest)) return;
      reported.add(vitest);
      vitest.config.reporters.push(new StillRunning());
    },
  };
}
