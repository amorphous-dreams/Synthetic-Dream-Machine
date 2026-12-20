// ci-annotations.test — one GitHub annotation per failing test: the line's shape, GitHub's escaping, the cap of ten with its total, the gate on GITHUB_ACTIONS.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ANNOTATION_CAP, MORE_TITLE, annotateFailures, annotationLines, escapeData, escapeProperty, failingTests, repoPath } from "./ci-annotations.mjs";

const report = {
  testResults: [
    { name: "/w/packages/a/tests/x.test.ts", status: "failed", assertionResults: [
      { status: "passed", fullName: "x ok" }, { status: "failed", fullName: "x > breaks: the, edge" }] },
    { name: "/w/packages/a/tests/hook.test.ts", status: "failed", assertionResults: [] },
    { name: "/w/packages/a/tests/fine.test.ts", status: "passed", assertionResults: [{ status: "passed", fullName: "fine" }] },
  ],
};

test("a report's failing tests read as file and full name, the file repo-relative; a hook failure names its file", () => {
  assert.deepEqual(failingTests(report, "/w"), [
    { file: "packages/a/tests/x.test.ts", name: "x > breaks: the, edge" },
    { file: "packages/a/tests/hook.test.ts", name: "failed outside any test" },
  ]);
  assert.equal(repoPath("/elsewhere/y.ts", "/w"), "/elsewhere/y.ts", "a path outside the root stays as it stands");
  assert.deepEqual(failingTests({}, "/w"), []);
});

test("GitHub's escaping: data takes % CR LF, a property also takes : and ,", () => {
  assert.equal(escapeData("a%b\r\nc:d,e"), "a%25b%0D%0Ac:d,e");
  assert.equal(escapeProperty("a%b\nc:d,e"), "a%25b%0Ac%3Ad%2Ce");
  const [line] = annotationLines(failingTests(report, "/w").slice(0, 1));
  assert.equal(line, "::error file=packages/a/tests/x.test.ts,title=x > breaks%3A the%2C edge::packages/a/tests/x.test.ts > x > breaks: the, edge");
});

test("the cap: ten annotations at most, and the tenth names the total when more failed", () => {
  const many = Array.from({ length: 23 }, (_, i) => ({ file: "t.test.ts", name: `case ${i}` }));
  const lines = annotationLines(many);
  assert.equal(lines.length, ANNOTATION_CAP);
  assert.match(lines[8], /title=case 8::/);
  assert.match(lines[9], new RegExp(`^::error title=${MORE_TITLE.replaceAll(" ", " ")}::14 more failing tests beyond the 9 named \\(23 failing in all\\)$`));
  assert.equal(annotationLines(many.slice(0, 10)).length, 10, "exactly ten all print by name");
  assert.doesNotMatch(annotationLines(many.slice(0, 10)).join("\n"), /more failing/);
});

test("annotations print only where GITHUB_ACTIONS stands", () => {
  const out = [];
  const failures = failingTests(report, "/w");
  assert.equal(annotateFailures(failures, { env: {}, write: (l) => out.push(l) }), 0);
  assert.equal(annotateFailures(failures, { env: { GITHUB_ACTIONS: "true" }, write: (l) => out.push(l) }), 2);
  assert.equal(out.length, 2);
  assert.equal(annotateFailures([], { env: { GITHUB_ACTIONS: "true" }, write: (l) => out.push(l) }), 0);
});
