// vitest-still-running — the vitest plugin that seats the stranded guard and the reporter that witnesses a run.
//
// `stillRunning()` goes in a config's `plugins`, once per project that inherits none. It adds tools/vitest-stranded-guard.mjs
// to every project that runs in Node and one reporter to the run, beside whatever `--reporter` names.
//
// THE REPORTER WITNESSES, IT ENDS NOTHING. Each look names every test and hook that already stood at the look before,
// when it began, and what its worker holds. A person or a peer reads that and may end the one worker; vitest then names the
// file, runs the rest and writes its reports.
//
// THE RESULT FILE. With `LAR_TEST_RESULTS=<file>`, each start and each end appends one JSON line as it happens, so a run
// ended from outside leaves its results behind: a start with no end names the test that stood unfinished.
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const GUARD = fileURLToPath(new URL("./vitest-stranded-guard.mjs", import.meta.url));
const REPO = fileURLToPath(new URL("../", import.meta.url));
const LOOK_MS = 30_000;

export class StillRunning {
  /** @param {{ results?: string, say?: (line: string) => void, lookMs?: number }} [opts] */
  constructor({ results = process.env.LAR_TEST_RESULTS, say = (line) => process.stderr.write(`${line}\n`), lookMs = Number(process.env.LAR_TEST_LOOK_MS) || LOOK_MS } = {}) {
    this.results = results ? resolve(results) : null;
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
    this.write({ at: "end", project: module.project.name, file: this.fileOf(module), test, state, ...(errors.length ? { errors: errors.map((e) => e.message) } : {}) });
  }

  fileOf(module) { return relative(REPO, module.moduleId); }
  write(line) { if (this.results) appendFileSync(this.results, `${JSON.stringify(line)}\n`); }

  onTestRunStart(specs) { this.write({ at: "run", files: specs.map((s) => relative(REPO, s.moduleId)) }); }
  onTestCaseReady(test) { this.begin(test.id, test.module, test.fullName); }
  onTestCaseAnnotate(test, note) { const s = this.standing.get(test.id); if (s && note.type === "holds") s.holds = note.message; }
  onTestCaseResult(test) { const r = test.result(); this.end(test.id, test.module, test.fullName, r.state, r.errors ?? []); }
  onHookStart({ name, entity }) { if (name.endsWith("All")) this.begin(`${entity.id}:${name}`, entity.module ?? entity, name); }
  onHookEnd({ name, entity }) { if (name.endsWith("All")) this.standing.delete(`${entity.id}:${name}`); }
  onTestModuleEnd(module) {
    for (const [key, s] of this.standing) if (s.file === this.fileOf(module)) this.standing.delete(key);
    this.write({ at: "file", project: module.project.name, file: this.fileOf(module), state: module.state(), errors: module.errors().map((e) => e.message) });
  }
  onTestRunEnd(_modules, unhandled, reason) { clearInterval(this.pace); this.write({ at: "run-end", reason, unhandled: unhandled.map((e) => e.message) }); }
}

const reported = new WeakSet();

/** The one plugin a vitest config names. */
export function stillRunning() {
  return {
    name: "lararium:still-running",
    configureVitest({ vitest, project }) {
      if (!project.config.browser?.enabled && !project.config.setupFiles.includes(GUARD)) project.config.setupFiles.unshift(GUARD);
      if (reported.has(vitest)) return;
      reported.add(vitest);
      vitest.config.reporters.push(new StillRunning());
    },
  };
}
