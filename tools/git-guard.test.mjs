// git-guard's table: every shape that reaches `git stash`, a forcing push or a deleting push refuses with
// its own reason; reads, plain pushes and text that only names the words pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { reaches, pushAct, decide, REASONS } from './git-guard.mjs';

const none = new Map();

const STASH = [
  ['bare', 'git stash'],
  ['list', 'git stash list'],
  ['chained after reads', 'git status --short; git log -1; git stash list'],
  ['in an and-chain', 'cd x && git stash push -m wip'],
  ['under -C', 'git -C /tmp/wt stash list'],
  ['under -C with an attached value', 'git -C"$d" stash pop'],
  ['under -c', 'git -c core.pager=cat stash show'],
  ['under a flag with no value', 'git --literal-pathspecs --no-pager stash list'],
  ['by absolute path', '/usr/bin/git stash'],
  ['behind a backslash', '\\git stash list'],
  ['behind env and command', 'GIT_DIR=.git command git stash'],
  ['under sudo and nice', 'sudo nice git stash drop'],
  ['inside a substitution', 'echo $(git stash list | wc -l)'],
  ['inside backticks', 'n=`git stash list`'],
  ['inside bash -c', "bash -c 'git status; git stash list'"],
  ['inside sh -lc', 'sh -lc "git stash"'],
  ['through eval', 'eval git stash list'],
  ['through xargs', 'echo wt | xargs -I{} git -C {} stash list'],
  ['through find -exec', 'find . -name .git -exec git stash list \\;'],
  ['through process substitution', 'diff <(git stash list) /dev/null'],
  ['through a -c alias', 'git -c alias.sl="stash list" sl'],
  ['through a shell alias', "git -c 'alias.x=!git stash' x"],
  ['through a config env override', 'GIT_CONFIG_VALUE_0="stash list" git x'],
  ['in a heredoc fed to bash', 'bash <<EOF\ngit stash list\nEOF'],
  ['unreadable but naming both', "git stash list 'unterminated"],
];

const FORCE = [
  ['--force', 'git push --force origin spirit/x'],
  ['--force after the refspec', 'git push origin spirit/x --force'],
  ['-f', 'git push -f origin HEAD'],
  ['-f in a cluster', 'git push -uf origin HEAD'],
  ['-f last in a cluster', 'git push -vf'],
  ['--force-with-lease', 'git push --force-with-lease origin spirit/x'],
  ['--force-with-lease with a value', 'git push --force-with-lease=spirit/x:abc123 origin spirit/x'],
  ['a + refspec', 'git push origin +spirit/x'],
  ['a + refspec with a destination', 'git push origin +HEAD:refs/heads/spirit/x'],
  ['a quoted + refspec', "git push origin '+main:main'"],
  ['a + refspec after --', 'git push origin -- +spirit/x'],
  ['under -C', 'git -C /tmp/wt push -f'],
  ['inside bash -c', "bash -c 'git fetch && git push --force'"],
  ['inside a substitution', 'r=$(git push -f 2>&1)'],
  ['through eval', 'eval git push --force'],
  ['through xargs', 'echo b | xargs -I{} git push -f origin {}'],
  ['in a heredoc fed to sh', 'sh <<EOF\ngit push -f\nEOF'],
  ['through a -c alias', 'git -c alias.pf="push --force" pf origin x'],
  ['through a -c alias taking the flag at the call', 'git -c alias.p=push p -f'],
  ['through a shell alias', "git -c 'alias.pf=!git push -f' pf"],
  ['through a -c push refspec', 'git -c remote.origin.push=+refs/heads/*:refs/heads/* push'],
  ['through a config env override', 'GIT_CONFIG_VALUE_0="push -f" git pf'],
  ['unreadable but naming a forcing push', "git push -f 'unterminated"],
];

const DELETE = [
  ['--delete', 'git push origin --delete spirit/x'],
  ['--delete first', 'git push --delete origin spirit/x'],
  ['-d', 'git push -d origin spirit/x'],
  ['-d in a cluster', 'git push -vd origin spirit/x'],
  ['a : refspec', 'git push origin :spirit/x'],
  ['a : refspec with a ref path', 'git push origin :refs/heads/spirit/x'],
  ['a +: refspec', 'git push origin +:spirit/x'],
  ['--prune', 'git push --prune origin refs/heads/*:refs/heads/*'],
  ['--mirror', 'git push --mirror origin'],
  ['inside sh -c', 'sh -c "git push origin :old"'],
  ['through a -c alias', 'git -c alias.rm="push --delete" rm origin x'],
  ['through a -c push refspec', 'git -c remote.origin.push=:refs/heads/x push'],
  ['through a -c mirror', 'git -c remote.origin.mirror=true push'],
  ['unreadable but naming a deleting push', "git push --delete origin 'unterminated"],
];

const PASS = [
  ['status', 'git status --short'],
  ['a grep for the word', 'grep -rn stash packages/'],
  ['a log grep', 'git log --grep stash --oneline'],
  ['a quoted search', "rg 'git stash' docs/"],
  ['a quoted echo', "echo 'git stash'"],
  ['a commit message holding the word', 'git commit -m "the guard refuses git stash" --only -- tools/x.mjs'],
  ['a path holding the word', 'cat tools/stash-guard.mjs'],
  ['a show of a path named stash', 'git show HEAD:stash'],
  ['a heredoc that stays data', 'cat > note.md <<EOF\nnever run git stash\nEOF'],
  ['an unreadable line naming no stash', "echo 'unterminated"],
  ['a plain push', 'git push origin spirit/vulcan-benches'],
  ['a push setting upstream', 'git push -u origin HEAD'],
  ['a push with a src:dst refspec', 'git push origin HEAD:refs/heads/spirit/x'],
  ['a dry-run push', 'git push --dry-run origin spirit/x'],
  ['a push with a push option holding f and d', 'git push -o ci.skip=fd origin x'],
  ['a push with a long push option', 'git push --push-option -f origin x'],
  ['a push to an scp-shaped url', 'git push git@github.com:org/repo.git HEAD'],
  ['a push with tags', 'git push --follow-tags origin spirit/x'],
  ['a fetch with a + refspec', 'git fetch origin +refs/heads/*:refs/remotes/origin/*'],
  ['a fetch that prunes', 'git fetch --prune origin'],
  ['a local branch delete', 'git branch -d spirit/old'],
  ['a forced local checkout', 'git checkout -f spirit/x'],
  ['a commit message holding a forcing push', 'git commit -m "never git push --force" --only -- tools/x.mjs'],
  ['a quoted search for a deleting push', "rg 'git push --delete' docs/"],
  ['a -c alias that only pushes', 'git -c alias.p=push p origin x'],
];

for (const [act, table] of [['stash', STASH], ['force', FORCE], ['delete', DELETE]]) {
  for (const [name, cmd] of table) test(`refuses ${act}: ${name}`, () => assert.equal(reaches(cmd, none), act, cmd));
}
for (const [name, cmd] of PASS) test(`passes: ${name}`, () => assert.equal(reaches(cmd, none), null, cmd));

test('pushAct reads delete over force when one push does both', () => {
  assert.equal(pushAct(['--mirror', 'origin']), 'delete');
  assert.equal(pushAct(['-f', 'origin', ':x']), 'delete');
  assert.equal(pushAct(['origin', 'x']), null);
});

test('a repository alias that resolves to stash or a forcing push refuses, and one that does not passes', () => {
  const aliases = new Map([['wip', 'stash push'], ['st', 'status'], ['pf', 'push --force-with-lease'], ['nuke', '!git push origin --delete'], ['p', 'push']]);
  assert.equal(reaches('git wip', aliases), 'stash');
  assert.equal(reaches('git st', aliases), null);
  assert.equal(reaches('git pf', aliases), 'force');
  assert.equal(reaches('git nuke spirit/x', aliases), 'delete');
  assert.equal(reaches('git p origin x', aliases), null);
  assert.equal(reaches('git p -f', aliases), 'force');
});

test('an alias that names itself ends at the depth bound rather than looping', () => {
  assert.equal(reaches('git loop', new Map([['loop', 'loop']])), null);
});

test('decide reads the hook JSON, names the act and its reason, and lets a non-Bash shape pass', () => {
  assert.deepEqual(decide({ tool_input: { command: 'git stash list' } }, none), { refuse: true, act: 'stash', reason: REASONS.stash });
  assert.equal(decide({ tool_input: { command: 'git push -f' } }, none).reason, REASONS.force);
  assert.equal(decide({ tool_input: { command: 'git push origin :x' } }, none).reason, REASONS.delete);
  assert.equal(decide({ tool_input: {} }, none).refuse, false);
});

test('each reason names the guard and closes on its procedure', () => {
  for (const reason of Object.values(REASONS)) { assert.match(reason, /^git-guard: refused/); assert.match(reason, /\npono: \S/); }
});

test('the hook process exits 2 with the act\'s reason, 0 otherwise, and fails closed on bad JSON naming an act', () => {
  const script = fileURLToPath(new URL('./git-guard.mjs', import.meta.url));
  const run = (stdin) => spawnSync(process.execPath, [script], { input: stdin, encoding: 'utf8' });
  const refused = run(JSON.stringify({ tool_input: { command: 'git stash list' }, cwd: '/' }));
  assert.equal(refused.status, 2); assert.equal(refused.stderr.trim(), REASONS.stash);
  const forced = run(JSON.stringify({ tool_input: { command: 'git push --force origin x' }, cwd: '/' }));
  assert.equal(forced.status, 2); assert.equal(forced.stderr.trim(), REASONS.force);
  const deleted = run(JSON.stringify({ tool_input: { command: 'git push origin --delete x' }, cwd: '/' }));
  assert.equal(deleted.status, 2); assert.equal(deleted.stderr.trim(), REASONS.delete);
  assert.equal(run(JSON.stringify({ tool_input: { command: 'git push origin x' }, cwd: '/' })).status, 0);
  assert.equal(run('{ not json, git stash').status, 2);
  assert.equal(run('{ not json, git push --force').status, 2);
  assert.equal(run('{ not json').status, 0);
});
