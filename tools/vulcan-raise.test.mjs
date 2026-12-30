// vulcan-raise: THE RAISE HAND (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise). It stands outside the vessel, reads the trunk and the
// house, lays them as Vulcan's facts where they moved, and answers the one raise proposal: raised <rev> or refused <why>, running
// `lares rite kukulu` once per head, never while a rite runs, never while a body breathes where the forge image moves.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { raiseAnswer, stoppingLines } from '../packages/lararium-tw5/src/raise/raise-answer.ts';
import { quietMoves, raiseGate } from '../packages/lararium-tw5/src/raise/raise-gate.ts';
import { abandonArgs, clearingOf, landArgs, owedOf, unranOf } from '../packages/lararium-tw5/src/raise/raise-halves.ts';
import { HOUSE_FACT, RAISE, raiseProposalOf } from '../packages/lararium-tw5/src/raise/raise-proposal.ts';
import { keptHeads, keptRun, raiseRunDir } from './kept-run.mjs';
import { houseOf, riteOf } from './rite-running.mjs';
import { RAISE_DIR, raiseKeeper, raiseMoved } from './vulcan-raise.mjs';
import { raiseWakes } from './porch-keeper.mjs';
import { containerOf } from './vulcan-hands.mjs';
import { memoryWiki, vulcanPass } from '../packages/lararium-tw5/src/vulcan-pass.ts';
import { HOUSE_REPO, NODE_FORGE, forgeRepoTitle, trunkFactTitle } from '../packages/lararium-mesh/src/config-defaults.ts';

// The seat the house checkout clones: the raise hand lays the house fact and its trunk fact under it.
const SEAT = { forge: NODE_FORGE, repo: HOUSE_REPO };
const TRUNK_FACT = trunkFactTitle(SEAT);

const short10 = (r) => String(r ?? '').slice(0, 10);
const HEAD = '1a2b3c4d5e6f708192a3b4c5d6e7f80912345678', OLD = '9f8e7d6c5b4a39281706f5e4d3c2b1a098765432';

test('a trial house standing beside this one never answers for it', async () => {
  const running = [{ id: 'trial', project: 'lares-scratch-pages', service: 'lares' }, { id: 'ours', project: 'house-x', service: 'lares' }];
  const sh = async (_cmd, args) => running.filter((c) => args.every((a) => !a.startsWith('label=com.docker.compose.') || a === `label=com.docker.compose.project=${c.project}` || a === `label=com.docker.compose.service=${c.service}`)).map((c) => `${c.id}\n`).join('');
  const env = { COMPOSE_PROJECT_NAME: 'house-x' };
  assert.equal(await containerOf('lares', '/nowhere', { env, sh }), 'ours');
  running.pop();
  assert.equal(await containerOf('lares', '/nowhere', { env, sh }), null, 'while our house rests, the trial house stays unread');
  assert.equal(await containerOf('lares', '/nowhere', { env: {}, sh }), null, 'a home that names no house reads none');
});

test('the gates read in order: the house on the head answers, a rite holds, and no body in the forge holds a raise', () => {
  assert.equal(raiseGate({ head: HEAD, house: HEAD.slice(0, 10), rite: 'pid 7' }).act, 'answer');
  assert.match(raiseGate({ head: HEAD, house: OLD, rite: 'pid 7: lares rite kukulu' }).why, /a rite already runs/);
  assert.equal(raiseGate({ head: HEAD, house: OLD, rite: null }).act, 'raise');
  assert.match(raiseGate({ head: HEAD, house: OLD, rite: null, pending: true }).fields.answer, /^refused the rite begun/, 'a begun rite never runs twice for one head');
});

test('the answer names raised <rev> or refused <why>', () => {
  assert.equal(raiseAnswer({ head: HEAD, ran: { ok: true }, house: HEAD }).answer, `raised ${HEAD.slice(0, 10)}`);
  assert.equal(raiseAnswer({ head: HEAD, ran: { ok: false, why: 'the pūlama awaits a hand' }, house: OLD }).answer, 'refused the pūlama awaits a hand');
});

test('RED THE RAISE ANSWERS ITS HEAD: a rite that ran yet left the house on another revision answers refused naming both, never raised', () => {
  const a = raiseAnswer({ head: HEAD, ran: { ok: true }, house: OLD });
  assert.match(a.answer, /^refused /);
  assert.match(a.answer, new RegExp(HEAD.slice(0, 10)));
  assert.match(a.answer, new RegExp(OLD.slice(0, 10)));
  const newer = raiseAnswer({ head: HEAD, ran: { ok: true }, house: OLD, carries: true });
  assert.equal(newer.answer, `raised ${HEAD.slice(0, 10)}`, 'a trunk that moved mid-rite leaves a newer house that carries the head');
  assert.match(newer.why, new RegExp(OLD.slice(0, 10)));
  assert.match(raiseAnswer({ head: HEAD, ran: { ok: true }, house: null }).answer, /^refused .*unread/);
  assert.equal(raiseAnswer({ head: HEAD.slice(0, 10), ran: { ok: true }, house: HEAD }).answer, `raised ${HEAD.slice(0, 10)}`, 'a prefix names the same head');
});

test('a running rite reads off the cmdlines, never the hand itself', () => {
  assert.match(riteOf([[11, 'node\0/x/lares.mjs\0rite\0kukulu\0']], 99), /pid 11/);
  assert.match(riteOf([[12, 'bash\0tools/lares-container.sh\0up\0']], 99), /pid 12/);
  assert.match(riteOf([[16, 'bash\0tools/lares-container.sh\0rite\0hoala\0']], 99), /pid 16/);
  assert.equal(riteOf([[17, 'bash\0tools/lares-container.sh\0rite\0down\0']], 99), null, 'the resting walk reads itself as no raise');
  assert.equal(riteOf([[13, 'node\0tools/vulcan-raise.mjs\0']], 99), null);
  assert.equal(riteOf([[99, 'node\0lares.mjs\0rite\0kukulu\0']], 99), null);
  // A shell that waits for a rite's log line, or a commit message that names one, carries the words inside one argument and runs none.
  assert.equal(riteOf([[14, 'zsh\0-c\0until grep -q "x: lares rite kukulu runs" keeper.log; do sleep 20; done\0']], 99), null);
  assert.equal(riteOf([[15, 'zsh\0-c\0grep "tools/lares-container.sh up now" log\0']], 99), null);
});

test('RED a forge test running the shim holds no raise: a process in another pid namespace stands inside a container, where no rite of this house runs', () => {
  const [host, forge] = ['pid:[1]', 'pid:[2]'];
  const shim = 'sh\0/forge/benches/bench-x/tools/lares-container.sh\0up\0';
  assert.equal(riteOf([[12, shim, forge]], 99, host), null);
  assert.equal(riteOf([[12, 'node\0/x/lares.mjs\0rite\0kukulu\0', forge]], 99, host), null);
  // The host's own rite still holds, standing behind a container's or alone.
  assert.match(riteOf([[12, shim, forge], [13, 'bash\0tools/lares-container.sh\0up\0', host]], 99, host), /pid 13/);
  // CONTROL: a namespace that reads nowhere proves nothing, so the process still holds the raise.
  assert.match(riteOf([[12, shim, null]], 99, host), /pid 12/);
  assert.match(riteOf([[12, shim, forge]], 99, null), /pid 12/);
});

test('RED a raise of another house on this host holds none of ours, by its LARES_HOUSE or by its home\'s settings', async () => {
  const up = 'bash\0tools/lares-container.sh\0up\0', host = 'pid:[1]';
  assert.equal(riteOf([[12, up, host, '/b/house']], 99, host, '/a/house'), null);
  assert.match(riteOf([[12, up, host, '/b/house'], [13, up, host, '/a/house']], 99, host, '/a/house'), /pid 13/);
  // CONTROL: a house that reads nowhere proves nothing, on either side.
  assert.match(riteOf([[12, up, host, null]], 99, host, '/a/house'), /pid 12/);
  assert.match(riteOf([[12, up, host, '/b/house']], 99, host, null), /pid 12/);

  const at = mkdtempSync(join(tmpdir(), 'lar-two-houses-'));
  const raises = [];
  try {
    for (const name of ['a', 'b']) {
      mkdirSync(join(at, name, '.lares'), { recursive: true });
      mkdirSync(join(at, name, 'house'));
      writeFileSync(join(at, name, '.lares', 'lares-surface.env'), `LARES_HOUSE=/an/older/line\n  LARES_HOUSE=${join(at, name, 'house')}\n`);
    }
    symlinkSync(join(at, 'a', 'house'), join(at, 'also-a'));
    assert.equal(houseOf({ HOME: join(at, 'a') }), houseOf({ HOME: join(at, 'b'), LARES_HOUSE: join(at, 'also-a') }));
    assert.equal(houseOf({ HOME: at }), null);
    // Two real processes, read back through the kernel: only the raise of the house that asks holds it.
    writeFileSync(join(at, 'lares-container.sh'), 'echo up; read -r _\n');
    const raise = async (name) => {
      const child = spawn('sh', [join(at, 'lares-container.sh'), 'up'], { env: { PATH: process.env.PATH, HOME: join(at, name) }, stdio: ['pipe', 'pipe', 'ignore'] });
      raises.push(child);
      await once(child.stdout, 'data');
      return child.pid;
    };
    const asks = () => spawnSync(process.execPath, [fileURLToPath(new URL('./rite-running.mjs', import.meta.url))], { env: { PATH: process.env.PATH, HOME: join(at, 'a') }, encoding: 'utf8' }).stdout;
    await raise('b');
    assert.equal(asks(), '');
    const ours = await raise('a');
    assert.match(asks(), new RegExp(`pid ${ours}:`));
  } finally {
    for (const child of raises) child.stdin.end();
    rmSync(at, { recursive: true, force: true });
  }
});

test("the porch keeper wakes the raise on Vulcan's shrine and on the streams", () => {
  assert.ok(raiseMoved(`${RAISE_DIR}/raise.tid`));
  assert.ok(raiseWakes(`${RAISE_DIR}/raise.tid`));
  assert.ok(raiseWakes('ha.ka.ba/shrine/spirit/a/b.tid'));
  assert.ok(!raiseWakes('ha.ka.ba/shrine/sprite/talos/crest-1.tid'));
});

/** The forge wiki as the hand sees it: a Map whose puts merge, with kilo's vulcan pass hearing each put (the pointer names it). */
function house({ trunk = HEAD, stands = OLD, rite = null, forgeMoves = false, bodies = [], kukulu = { ok: true }, trunkName = 'develop', moves = [] } = {}) {
  const wiki = memoryWiki();
  const state = { stands, rites: 0, forgeUps: 0, bodies, lines: [] };
  const ports = {
    read: async (t) => wiki.get(t) ?? null,
    put: async (t, f) => { wiki.put({ ...(wiki.get(t) ?? {}), ...f, title: t }); vulcanPass(wiki); },
    trunk: async () => trunk, trunkName: async () => trunkName, seat: async () => SEAT, house: async () => state.stands, rite: async () => rite,
    forgeMoves: async () => forgeMoves, bodies: async () => state.bodies, forgeUp: async () => { state.forgeUps++; return { ok: true }; },
    kukulu: async () => { state.rites++; if (kukulu.ok) state.stands = trunk; return kukulu; }, moves: async () => moves,
    say: (line) => state.lines.push(line),
  };
  return { wiki, state, keeper: raiseKeeper(ports) };
}

test('RED a landing that moves tests and cloud checks alone leaves the house standing, and one path of running code raises it', async () => {
  const quiet = ['packages/lararium-mesh/tests/a.test.ts', 'tests/e2e/b.test.ts', '.github/workflows/ci.yml', 'tools/talos-land.test.mjs'];
  const still = house({ moves: quiet });
  await still.keeper.reconcile();
  await still.keeper.reconcile();
  assert.equal(still.state.rites, 0);
  assert.equal(still.wiki.get(RAISE).answer, `stands ${short10(OLD)}`);
  for (const loud of ['packages/lararium-mesh/src/a.ts', 'tools/talos-land.mjs', 'bags/lararium/a.mem', 'genesis/floor.json', 'pnpm-lock.yaml']) {
    const h = house({ moves: [...quiet, loud] });
    await h.keeper.reconcile();
    assert.equal(h.state.rites, 1, loud);
  }
  assert.equal(quietMoves([]), false, 'a diff that reads nothing raises');
});

test("THE TRUNK READS THE HOUSE REPO'S ENTRY: the trunk fact the hand lays names the trunk its (async) trunk port reads", async () => {
  const h = house({ trunkName: 'main' });
  await h.keeper.reconcile();
  assert.equal(h.wiki.get(TRUNK_FACT).branch, 'main');
  assert.equal(h.wiki.get(RAISE).branch, 'main', 'the raise proposal carries the trunk the fact names');
  const plain = house();
  await plain.keeper.reconcile();
  assert.equal(plain.wiki.get(TRUNK_FACT).branch, 'develop');
});

test("RED the hand lays the house fact naming the checkout's seat and the trunk fact that seat keys, so a second repo's landing never raises the house", async () => {
  const h = house();
  await h.keeper.reconcile();
  assert.deepEqual([h.wiki.get(HOUSE_FACT).forge, h.wiki.get(HOUSE_FACT).repo], [SEAT.forge, SEAT.repo]);
  assert.deepEqual([h.wiki.get(TRUNK_FACT).forge, h.wiki.get(TRUNK_FACT).repo], [SEAT.forge, SEAT.repo]);
  const other = { forge: NODE_FORGE, repo: 'amorphous-dreams-TiddlyWiki5' };
  const w = memoryWiki([{ title: trunkFactTitle(other), head: HEAD, branch: 'lares', ...other }, { title: HOUSE_FACT, revision: OLD, ...SEAT }, { title: forgeRepoTitle(SEAT), trunk: 'develop' }]);
  assert.equal(vulcanPass(w).raise, null, "another seat's landed head asks the house no raise");
});

test("RED a forge wiki whose kilo pass lacks the seat-keyed facts still hears the raise: the hand's own tree proposes it off the facts it laid", async () => {
  const wiki = memoryWiki();
  const state = { stands: OLD, rites: 0 };
  // the put writes and NO pass hears it: a live wiki whose kilo code lacks this tree's fact titles
  const keeper = raiseKeeper({
    read: async (t) => wiki.get(t) ?? null, put: async (t, f) => { wiki.put({ ...(wiki.get(t) ?? {}), ...f, title: t }); },
    trunk: async () => HEAD, trunkName: async () => 'develop', seat: async () => SEAT, house: async () => state.stands, rite: async () => null,
    forgeMoves: async () => false, bodies: async () => [],
    kukulu: async () => { state.rites++; state.stands = HEAD; return { ok: true }; }, say: () => {},
  });
  await keeper.reconcile();
  assert.equal(state.rites, 1, 'the raise ran though no pass wrote its proposal');
  assert.equal(wiki.get(RAISE)['caused-by'], HEAD);
});

test("RED THE FOLD HEARS THE LANDING: a trunk fact the familiar's hand laid wakes one fold per head, marked `folded` on the fact; a second wake folds nothing more, and a broken fold reads again", async () => {
  const wiki = memoryWiki([{ title: TRUNK_FACT, head: HEAD, branch: 'develop', place: 'forge-node', ...SEAT }]);
  const heard = [];
  let breaks = 1;
  const keeper = raiseKeeper({
    read: async (t) => wiki.get(t) ?? null, put: async (t, f) => { wiki.put({ ...(wiki.get(t) ?? {}), ...f, title: t }); },
    trunk: async () => HEAD, trunkName: async () => 'develop', seat: async () => SEAT, house: async () => HEAD, rite: async () => null,
    forgeMoves: async () => false, bodies: async () => [], kukulu: async () => ({ ok: true }), say: () => {},
    foldLanded: async (at, head) => { heard.push([at, head]); return breaks-- > 0 ? { folded: [], waits: [], broke: [{ stream: 's', why: 'door down' }] } : { folded: ['s'], waits: [], broke: [] }; },
  });
  await keeper.reconcile();
  assert.deepEqual(heard, [[SEAT, HEAD]], 'the hand-laid fact names a head the hand never folded, so it folds');
  assert.equal(wiki.get(TRUNK_FACT).folded, undefined, 'a broken fold leaves no mark');
  await keeper.reconcile();
  assert.equal(heard.length, 2, 'the next wake hears again');
  assert.equal(wiki.get(TRUNK_FACT).folded, HEAD);
  await keeper.reconcile();
  assert.equal(heard.length, 2, 'a head already folded folds nothing more');
});

test('a landed head raises with no hand typing kukulu: the trunk fact wakes the pass, the hand runs the rite once and answers raised', async () => {
  const h = house();
  const r = await h.keeper.reconcile();
  assert.equal(h.wiki.get(TRUNK_FACT).head, HEAD, 'the hand lays the trunk it read');
  assert.equal(h.wiki.get(HOUSE_FACT).revision, HEAD, 'and the house it raised');
  assert.equal(r.outcome, 'raised');
  assert.equal(h.state.rites, 1);
  assert.deepEqual([h.wiki.get(RAISE).breath, h.wiki.get(RAISE).answer], ['answered', `raised ${HEAD.slice(0, 10)}`]);
  assert.equal(h.wiki.get(RAISE)['caused-by'], HEAD);
  await h.keeper.reconcile();
  assert.equal(h.state.rites, 1, 'one rite per head, however many wakes follow');
});

test('a refused rite answers refused and never runs again for that head', async () => {
  const h = house({ kukulu: { ok: false, why: 'the fast-forward refused' } });
  assert.equal((await h.keeper.reconcile()).outcome, 'refused');
  assert.equal(h.wiki.get(RAISE).answer, 'refused the fast-forward refused');
  await h.keeper.reconcile();
  assert.equal(h.state.rites, 1);
});

test('RED THE RAISE WAITS FOR NO BODY: a moving forge with a breathing body raises the house, and the forge finishes alone once it rests', async () => {
  const h = house({ forgeMoves: true, bodies: ['/forge/benches/b'] });
  assert.equal((await h.keeper.reconcile()).outcome, 'raised');
  assert.equal(h.state.rites, 1);
  assert.equal(h.state.forgeUps, 0, 'a breathing body keeps its forge');
  h.state.bodies = null;
  await h.keeper.reconcile();
  assert.equal(h.state.forgeUps, 0, 'unread bodies keep their forge too');
  h.state.bodies = [];
  await h.keeper.reconcile(); await h.keeper.reconcile();
  assert.equal(h.state.forgeUps, 1, 'once per head');
  assert.equal(h.state.rites, 1, 'no rite again');
});

test('CONTROL: a forge whose image holds still, or reads unknown, takes no raise of its own', async () => {
  for (const forgeMoves of [false, null]) {
    const h = house({ forgeMoves });
    await h.keeper.reconcile(); await h.keeper.reconcile();
    assert.equal(h.state.forgeUps, 0);
  }
});

// live 2026-12-18: the hand ran kūkulu for d1995fa75a; c8b80a1b4b landed mid-rite and the pass re-asked; the hand's answer for
// d1995fa75a then landed on the c8b80a1b4b proposal (`asked: c8b80a1b4b`, `raised d1995fa75a`, answered), and no raise followed.
const NEWER = '2b3c4d5e6f708192a3b4c5d6e7f8091234567890';
function movingHouse(yields) {
  const h = house();
  let trunk = HEAD;
  h.keeper = raiseKeeper({
    read: async (t) => h.wiki.get(t) ?? null,
    put: async (t, f) => { h.wiki.put({ ...(h.wiki.get(t) ?? {}), ...f, title: t }); vulcanPass(h.wiki); },
    trunk: async () => trunk, trunkName: async () => 'develop', seat: async () => SEAT, house: async () => h.state.stands, rite: async () => null,
    forgeMoves: async () => false, bodies: async () => [],
    kukulu: async (head) => {
      h.state.rites++;
      if (h.state.rites === 1) { trunk = NEWER; h.wiki.put({ ...h.wiki.get(TRUNK_FACT), head: NEWER }); vulcanPass(h.wiki); }
      h.state.stands = head;
      return { ok: true };
    },
    ...(yields ? { yields: () => yields(h) } : {}),
    say: (line) => h.state.lines.push(line),
  });
  return h;
}

// live 2026-12-20: one keeper raised b7eb952a89, a92989e742 and ad9c11c63f one after another, each on the code it loaded before the first.
test('RED ONE RAISE PER HAND WHERE A SUCCESSOR STANDS OWED: a head landing mid-rite waits for the hand that follows, which raises it', async () => {
  let owed = true;
  const h = movingHouse((house) => owed && house.state.rites > 0);
  const [first, joined] = await Promise.all([h.keeper.reconcile(), h.keeper.reconcile()]);
  assert.equal(first.outcome, 'raised');
  assert.equal(joined.outcome, 'raised', 'a wake during the raise joins it and starts no second one');
  assert.equal(h.state.rites, 1, 'the old hand raises one head alone');
  assert.ok(h.state.lines.some((line) => line.includes(`the trunk moved to ${NEWER.slice(0, 10)}`) && line.includes('this hand ends here')), 'and says who reads the newer head');
  owed = false; // the successor stands, with nothing owed of its own
  await h.keeper.reconcile();
  assert.equal(h.state.rites, 2, 'the hand that follows raises the newer head');
});

test('RED THE RAISE ANSWERS ITS HEAD: a head landing mid-rite never takes the older head\'s answer; the newer head asks again and raises', async () => {
  const h = movingHouse();
  const seen = [];
  const put = h.wiki.put;
  h.wiki.put = (f) => { put(f); const r = h.wiki.get(RAISE); if (f.title === RAISE && r?.breath === 'answered') seen.push([r['caused-by'], r.asked, r.answer]); };
  await h.keeper.reconcile();
  for (const [cause, asked, answer] of seen) {
    const rev = /^raised (\S+)/.exec(answer)?.[1];
    if (rev) assert.ok(rev && cause.startsWith(rev) && asked.startsWith(rev), `an answer raised ${rev} stood on a proposal asking ${short10(asked)}`);
  }
  assert.equal(h.state.rites, 2, 'the newer head asks again and its own rite runs');
  assert.deepEqual([h.wiki.get(RAISE)['caused-by'], h.wiki.get(RAISE).breath, h.wiki.get(RAISE).answer], [NEWER, 'answered', `raised ${NEWER.slice(0, 10)}`]);
});

test('RED a raising mark for another head never refuses the head the proposal now asks', async () => {
  const h = house();
  h.wiki.put({ ...raiseProposalOf({ head: HEAD, branch: 'develop' }, { revision: OLD, ...SEAT }), answer: `raising ${OLD.slice(0, 10)}` });
  assert.equal((await h.keeper.reconcile()).outcome, 'raised');
  assert.equal(h.state.rites, 1);
});

test('a house already on the trunk asks no raise and runs no rite', async () => {
  const h = house({ stands: HEAD });
  assert.equal((await h.keeper.reconcile()).outcome, 'none');
  assert.equal(h.wiki.get(RAISE), undefined);
  assert.equal(h.state.rites, 0);
});

test('the proposal the hand answers stands in the one msg shape the pass writes', () => {
  const p = raiseProposalOf({ head: HEAD, branch: 'develop' }, { revision: OLD, ...SEAT });
  assert.deepEqual([p['msg-to'], p.listenable, p.subscribable, p.place], ['lar:///ha.ka.ba/lararium/house', 'trunk-landed', 'raise', 'host-seat']);
});

// ── vulcan.lands.its-faces: phase 8 left the faces' tesserae begun and unlanded (live three times at a seat with no terminal; the
// raise hand at 417f2af7004c) and the house opened only after a hand landed each by the rite's words. The hand now lands them.
const T0 = '0'.repeat(63) + 'a', T1 = '1'.repeat(63) + 'b', IMG = 'sha256:' + 'c'.repeat(64);
const OWED = [{ face: 'h0', tessera: T0, head: HEAD, image: IMG, ordinal: 0 }, { face: 'h1', tessera: T1, head: HEAD, image: IMG, ordinal: 1 }];

test("the owed landing reads in the rite's own words", () => {
  assert.deepEqual(owedOf({ owed: [...OWED, { tessera: 'nope' }] }), OWED);
  assert.deepEqual(owedOf(null), []);
  assert.deepEqual(landArgs(OWED[1]), ['rite', 'land', `tessera=${T1}`, `head=${HEAD}`, `image=${IMG}`, 'face=1']);
});

function landingHouse({ kukulu, lands }) {
  const h = house({ kukulu: { ok: true } });
  const calls = [];
  let worn = 0;
  h.keeper = raiseKeeper({
    read: async (t) => h.wiki.get(t) ?? null,
    put: async (t, f) => { h.wiki.put({ ...(h.wiki.get(t) ?? {}), ...f, title: t }); vulcanPass(h.wiki); },
    trunk: async () => HEAD, trunkName: () => "develop", seat: async () => SEAT, house: async () => h.state.stands, rite: async () => null, forgeMoves: async () => false, bodies: async () => [],
    kukulu: async () => { h.state.rites++; h.state.stands = HEAD; return kukulu; },
    land: async (o) => { calls.push(landArgs(o).join(' ')); return lands(o, worn); },
    wear: async () => { worn++; return true; },
    say: (line) => h.state.lines.push(line),
  });
  return { ...h, calls, worn: () => worn };
}

test('RED: a rite stopped at phase 8 (rite-land-differs) with halves owed over the image the vessel runs: the hand lands each by its words and answers raised', async () => {
  const h = landingHouse({ kukulu: { ok: false, why: 'kūkulu: step-in · phase 8-rite-land', data: { begun: true, landed: false, refusal: 'rite-land-differs', ran: IMG, owed: OWED } }, lands: () => ({ ok: true, par: true }) });
  const r = await h.keeper.reconcile();
  assert.equal(r.outcome, 'raised', 'the faces landed, so the raise reads whole');
  assert.deepEqual(h.calls, [`rite land tessera=${T0} head=${HEAD} image=${IMG} face=0`, `rite land tessera=${T1} head=${HEAD} image=${IMG} face=1`]);
  assert.equal(h.wiki.get(RAISE).answer, `raised ${HEAD.slice(0, 10)}`);
  assert.match(h.wiki.get(RAISE).why, /the hand landed h0, h1 by the rite's words/);
});

test('RED: the fresh vessel answers vessel-locked: the hand wears once and lands; the rite that awaited the unlock answers raised only after the landing', async () => {
  const h = landingHouse({ kukulu: { ok: true, data: { begun: true, landed: false, awaits: 'unlock', owed: OWED } }, lands: (_o, worn) => (worn === 0 ? { ok: false, code: 'vessel-locked', message: 'shut' } : { ok: true, par: true }) });
  await h.keeper.reconcile();
  assert.equal(h.worn(), 1, 'one wear, never a loop');
  assert.equal(h.calls.length, 3, 'the first landing again after the wear, then the second');
  assert.equal(h.wiki.get(RAISE).answer, `raised ${HEAD.slice(0, 10)}`);
});

test('RED: a landing that still refuses answers refused, naming the face and its refusal; one off par refuses too', async () => {
  const h = landingHouse({ kukulu: { ok: false, why: 'x', data: { owed: OWED } }, lands: (o) => (o.face === 'h1' ? { ok: false, code: 'rite-land-differs', message: 'another image' } : { ok: true, par: true }) });
  await h.keeper.reconcile();
  assert.match(h.wiki.get(RAISE).answer, /^refused the landing of h1 \(tessera 111111111111\) refused rite-land-differs: another image/);
  const off = landingHouse({ kukulu: { ok: false, why: 'x', data: { owed: OWED } }, lands: () => ({ ok: true, par: false }) });
  await off.keeper.reconcile();
  assert.match(off.wiki.get(RAISE).answer, /read no par/);
});

test('CONTROL: a rite that names nothing owed lands nothing; its own answer stands', async () => {
  const h = landingHouse({ kukulu: { ok: false, why: 'the fast-forward refused', data: { begun: false } }, lands: () => assert.fail('nothing owed lands') });
  await h.keeper.reconcile();
  assert.equal(h.wiki.get(RAISE).answer, 'refused the fast-forward refused');
});

// THE RITE STAYS WHOLE (vulcan.keeps.the-rite-whole).
const RAN = `sha256:${'e'.repeat(64)}`;
test('RED: a begun half that binds an image no vessel ran lands nowhere: the hand answers refused naming both digests and runs no second rite', async () => {
  const h = landingHouse({ kukulu: { ok: false, why: 'kūkulu: step-in · phase 8-rite-land', data: { begun: true, landed: false, refusal: 'rite-land-differs', ran: RAN, owed: OWED } }, lands: () => assert.fail('no half lands over an image no vessel ran') });
  const r = await h.keeper.reconcile();
  assert.equal(r.outcome, 'refused');
  assert.deepEqual(h.calls, []);
  assert.match(h.wiki.get(RAISE).answer, new RegExp(`^refused the begun half h0 \\(tessera 000000000000\\) binds ${IMG}, an image no vessel ran \\(the vessel runs ${RAN}\\)`));
  assert.match(h.wiki.get(RAISE).answer, /begins no other rite for this head/);
  await h.keeper.reconcile();
  assert.equal(h.state.rites, 1, 'once per head: the hand never begins another rite for it');
  // A differs stop that names no image it ran reads unknown, and an unknown never licenses a landing.
  assert.match(unranOf({ refusal: 'rite-land-differs', owed: OWED }).why, /the vessel runs an image the rite never named/);
  // CONTROL: halves over the image the vessel runs, or a stop that is not differs, read none unran.
  assert.equal(unranOf({ refusal: 'rite-land-differs', ran: IMG, owed: OWED }), null);
  assert.equal(unranOf({ awaits: 'unlock', owed: OWED }), null);
});

test('RED: the stopping lines are the shim\'s and the rite\'s own last words, never the JSON answer', () => {
  const text = 'building...\nlares-container: rebuild: the down path (keep, census)\nlares-container: down refuses: the census could not answer, so what the vessel holds reads unknown\nkūkulu: the shim\'s restand answered 2; the lines above name where it stopped\n{"ok":false,"data":{}}\n';
  assert.deepEqual(stoppingLines(text, 2), ['lares-container: down refuses: the census could not answer, so what the vessel holds reads unknown', "kūkulu: the shim's restand answered 2; the lines above name where it stopped"]);
  assert.deepEqual(stoppingLines('a\nb\n{"ok":true}\n', 4), ['a', 'b'], 'where neither spoke, the last plain lines');
  assert.equal(raiseRunDir('/h'), '/h/run/porch');
  assert.equal(raiseRunDir(''), null);
});

test('RED: the hand keeps the rite\'s whole output in a file under its run dir, and its refused answer names the file and the stopping lines', async () => {
  const { mkdtemp, readFile, readdir } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'vulcan-kept-'));
  const script = "for (let i = 0; i < 40; i++) process.stderr.write('lares-container: chatter ' + i + '\\n'); process.stderr.write('lares-container: rebuild stops before anything moves: the cause\\n'); process.stderr.write('kūkulu: the shim\\'s restand answered 2\\n'); process.stdout.write(JSON.stringify({ ok: false, data: { begun: true, stopped: 'raise' } }) + '\\n'); process.exit(1);";
  const r = await keptRun([process.execPath, ['-e', script]], { runDir: join(dir, 'run', 'porch'), name: 'kukulu-1a2b3c4d5e', dataOf: (t) => JSON.parse(t.trim().split('\n').at(-1)).data });
  assert.equal(r.ok, false);
  assert.deepEqual(r.data, { begun: true, stopped: 'raise' });
  assert.match(r.log, /run\/porch\/kukulu-1a2b3c4d5e-.*\.log$/);
  const whole = await readFile(r.log, 'utf8');
  assert.match(whole, /chatter 0\n[\s\S]*chatter 39\n[\s\S]*the cause\n[\s\S]*\[exit 1\]/, 'every line rests, never a tail');
  assert.deepEqual(r.stops.slice(-2), ['lares-container: rebuild stops before anything moves: the cause', "kūkulu: the shim's restand answered 2"]);
  const answer = raiseAnswer({ head: HEAD, ran: r, house: OLD });
  assert.match(answer.why, /its stopping lines: .*rebuild stops before anything moves: the cause \| kūkulu: the shim's restand answered 2/);
  assert.equal(answer.log, r.log);
  assert.match(answer.why, new RegExp(`the whole output rests at ${r.log.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
  // CONTROL: no run dir names no file, and the stopping lines still ride.
  const crowded = await keptRun([process.execPath, ['-e', "console.error('floor: STOPPED run=1-2 wrote=0.00G · floor: stopped on memory (under its floor or past its pressure ceiling) · sh'); process.exit(2)"]], {});
  assert.equal(crowded.crowded, true, "the gate's own word marks the run");
  const bare = await keptRun([process.execPath, ['-e', "process.stderr.write('lares-container: x\\n'); process.exit(2)"]], {});
  assert.equal(bare.log, null);
  assert.equal(bare.why, 'lares-container: x');
  assert.equal((await readdir(join(dir, 'run', 'porch'))).length, 1);
});

// ── iris.run.holds-only-the-dark: the porch keeps the standing revision's raise log and one rollback, keyed on the heads the
// house names (the head asked, the revision the vessel stands on, the permanent mark's head), never by age.
test('RED: a kept run burns every earlier raise log no named head keys, and leaves the keeper\'s own files', async () => {
  const { mkdtemp, readdir, writeFile, mkdir } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const porch = join(await mkdtemp(join(tmpdir(), 'vulcan-porch-')), 'run', 'porch');
  await mkdir(porch, { recursive: true });
  const old = ['kukulu-aaaaaaaaaa-2026-12-17T01-00-00-000Z.log', 'kukulu-bbbbbbbbbb-2026-12-17T02-00-00-000Z.log', 'kukulu-bbbbbbbbbb-2026-12-17T03-00-00-000Z.log',
    'kukulu-cccccccccc-2026-12-17T04-00-00-000Z.log', 'kukulu-head-2026-12-17T05-00-00-000Z.log', 'keeper.log', 'keeper.owner', 'stand.owed'];
  for (const f of old) await writeFile(join(porch, f), 'x\n');
  // the vessel stands on bbbb… (the rollback once this raise lands), the mark names aaaa…, and the raise asks dddd….
  const keep = keptHeads({ asked: 'dddddddddd' + '1'.repeat(30), standing: 'bbbbbbbbbb' + '2'.repeat(30) + '-dirty', mark: 'aaaaaaaaaa' + '3'.repeat(30) });
  const r = await keptRun([process.execPath, ['-e', 'process.exit(0)']], { runDir: porch, name: 'kukulu-dddddddddd', keep });
  assert.equal(r.ok, true);
  const left = (await readdir(porch)).sort();
  assert.deepEqual(left.filter((f) => !f.startsWith('kukulu-dddddddddd-')), ['keeper.log', 'keeper.owner', 'kukulu-aaaaaaaaaa-2026-12-17T01-00-00-000Z.log',
    'kukulu-bbbbbbbbbb-2026-12-17T02-00-00-000Z.log', 'kukulu-bbbbbbbbbb-2026-12-17T03-00-00-000Z.log', 'stand.owed']);
  assert.equal(left.filter((f) => f.startsWith('kukulu-dddddddddd-')).length, 1, 'the raise\'s own log rests');
  // CONTROL: no `keep` named (a caller reading no heads) burns nothing.
  await writeFile(join(porch, 'kukulu-eeeeeeeeee-2026-12-17T06-00-00-000Z.log'), 'x\n');
  await keptRun([process.execPath, ['-e', 'process.exit(0)']], { runDir: porch, name: 'kukulu-ffffffffff' });
  assert.ok((await readdir(porch)).includes('kukulu-eeeeeeeeee-2026-12-17T06-00-00-000Z.log'));
  // keptHeads drops unread heads and shortens each to the log's key.
  assert.deepEqual(keptHeads({ asked: 'abcdef0123456789', standing: null, mark: '' }), ['abcdef0123']);
});

test("a refused raise keeps its log, beside the green ones it outlives, until a later raise ends green", async () => {
  const { mkdtemp, mkdir, readdir, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const porch = join(await mkdtemp(join(tmpdir(), 'vulcan-refused-')), 'run', 'porch');
  await mkdir(porch, { recursive: true });
  const green = 'kukulu-aaaaaaaaaa-2026-12-20T01-00-00-000Z.log', refused = 'kukulu-cccccccccc-2026-12-20T02-00-00-000Z.log';
  await writeFile(join(porch, green), 'built\n\n[exit 0]\n');
  await writeFile(join(porch, refused), 'the rite refused\n\n[exit 1]\n');
  const keep = keptHeads({ asked: 'dddddddddd' + '1'.repeat(30), standing: 'bbbbbbbbbb' + '2'.repeat(30) });
  const shut = await keptRun([process.execPath, ['-e', 'process.exit(1)']], { runDir: porch, name: 'kukulu-dddddddddd', keep });
  assert.equal(shut.ok, false);
  let left = await readdir(porch);
  assert.ok(!left.includes(green), 'a green log no kept head keys burns at the start');
  assert.ok(left.includes(refused), 'an earlier refusal keeps its cause through another refusal');
  const ok = await keptRun([process.execPath, ['-e', 'process.exit(0)']], { runDir: porch, name: 'kukulu-eeeeeeeeee', keep: keptHeads({ asked: 'eeeeeeeeee' + '1'.repeat(30) }) });
  assert.equal(ok.ok, true);
  left = await readdir(porch);
  assert.deepEqual(left.filter((f) => f.startsWith('kukulu-')).map((f) => f.slice(7, 17)), ['eeeeeeeeee'], 'a green raise burns every log no kept head keys');
});

// ── rite.abandons.by-the-lei: begun-stale never stalls a self-raise. The hand holds the kūkulu lei's grant as any seat does: a
// begun half the rite names it can neither land at its own head and the running image nor resume, it sets down by the rite's
// words, then raises once more. Live (4d4fe3430f, 2026-12-17): h0 h1 h2 begun at 417f2af rested, every re-run read
// begun-unmatched, and setting them down asked the operator's password.
const STALE = (extra = {}) => ({ begun: false, stopped: 'begun-stale', refusal: 'kukulu-begun-stale', stale: [{ face: 'h0', tessera: T0, head: OLD }, { face: 'h1', tessera: T1, head: OLD }], setDown: [{ face: 'h0', tessera: T0, head: OLD, image: IMG, ordinal: 0 }, { face: 'h1', tessera: T1, head: OLD, image: IMG, ordinal: 1 }], ...extra });

/** A house whose kukulu answers each run in turn from `runs`, with the set-down and the running digest seated. */
function clearingHouse({ runs, sets = () => ({ ok: true }), lands = () => ({ ok: true, par: true }), ran = RAN, stands = OLD }) {
  const h = house({ stands });
  const calls = [];
  h.keeper = raiseKeeper({
    read: async (t) => h.wiki.get(t) ?? null,
    put: async (t, f) => { h.wiki.put({ ...(h.wiki.get(t) ?? {}), ...f, title: t }); vulcanPass(h.wiki); },
    trunk: async () => HEAD, trunkName: () => "develop", seat: async () => SEAT, house: async () => h.state.stands, rite: async () => null, forgeMoves: async () => false, bodies: async () => [],
    kukulu: async () => { const r = runs[h.state.rites++] ?? assert.fail('no third rite runs for one head'); if (r.ok) h.state.stands = HEAD; calls.push('kukulu'); return r; },
    land: async (o) => { calls.push(landArgs(o).join(' ')); return lands(o); },
    abandon: async (o) => { calls.push(abandonArgs(o).join(' ')); return sets(o); },
    ranImage: async () => ran,
    say: (line) => h.state.lines.push(line),
  });
  return { ...h, calls };
}

test('RED: a begun-stale refusal: the hand sets each named half down by the rite\'s words under the lei, raises once more, and answers raised naming the clearing', async () => {
  const h = clearingHouse({ runs: [{ ok: false, why: 'kūkulu: begun-stale', data: STALE() }, { ok: true, data: { begun: true, landed: true, par: true } }] });
  const r = await h.keeper.reconcile();
  assert.equal(r.outcome, 'raised');
  assert.deepEqual(h.calls, ['kukulu', `rite land abandon=true tessera=${T0} face=0`, `rite land abandon=true tessera=${T1} face=1`, 'kukulu']);
  assert.equal(h.wiki.get(RAISE).answer, `raised ${HEAD.slice(0, 10)}`);
  assert.match(h.wiki.get(RAISE).why, /the hand cleared h0 set down, h1 set down under the lei and raised once more/);
  await h.keeper.reconcile();
  assert.equal(h.state.rites, 2, 'one clearing per head, never a loop');
});

test('RED: a raise the machine stopped on memory before it began runs again, says so, and gives up by name after three', async () => {
  const stop = { ok: false, crowded: true, why: 'kūkulu: step-in', data: { begun: false, stopped: 'image' } };
  const h = clearingHouse({ runs: [stop, { ok: true, data: {} }] });
  assert.equal((await h.keeper.reconcile()).outcome, 'raised');
  assert.equal(h.state.rites, 2);
  assert.ok(h.state.lines.some((l) => /waits for memory \(run 2 of 3\)/.test(l)));
  const full = clearingHouse({ runs: [stop, stop, stop] });
  assert.equal((await full.keeper.reconcile()).outcome, 'refused');
  assert.match(full.wiki.get(RAISE).answer, /ran short of memory in each of 3 runs/);
  const begun = clearingHouse({ runs: [{ ...stop, data: { begun: true, stopped: 'image' } }] });
  assert.equal((await begun.keeper.reconcile()).outcome, 'refused', 'a rite that began never runs twice');
});

test('RED: begun-unmatched clears the same way; a half the rite names at the head the house stands on and the image the vessel runs lands instead of setting down', async () => {
  const data = STALE({ stopped: 'begun-unmatched', refusal: 'kukulu-begun-unmatched', setDown: [{ face: 'h0', tessera: T0, head: OLD, image: RAN, ordinal: 0 }, { face: 'h1', tessera: T1, head: OLD, image: IMG, ordinal: 1 }] });
  const h = clearingHouse({ runs: [{ ok: false, why: 'x', data }, { ok: true, data: {} }] });
  await h.keeper.reconcile();
  assert.deepEqual(h.calls, ['kukulu', `rite land tessera=${T0} head=${OLD} image=${RAN} face=0`, `rite land abandon=true tessera=${T1} face=1`, 'kukulu']);
  assert.match(h.wiki.get(RAISE).why, /h0 landed, h1 set down/);
});

test('RED: halves a landing reads bound to an image no vessel ran set down under the lei, and the hand raises once more', async () => {
  const h = clearingHouse({ runs: [{ ok: false, why: 'phase 8', data: { begun: true, landed: false, refusal: 'rite-land-differs', ran: RAN, owed: OWED } }, { ok: true, data: { begun: true, landed: true, par: true } }] });
  const r = await h.keeper.reconcile();
  assert.equal(r.outcome, 'raised');
  assert.deepEqual(h.calls, ['kukulu', `rite land abandon=true tessera=${T0} face=0`, `rite land abandon=true tessera=${T1} face=1`, 'kukulu']);
});

test('RED: a set-down that refuses (no lei stands) answers refused naming it and the cure, and runs no second rite', async () => {
  const h = clearingHouse({ runs: [{ ok: false, why: 'x', data: STALE() }], sets: () => ({ ok: false, code: 'lei-absent', message: 'no kukulu lei stands on "main" (absent); the hand strings one: `lares lei kui rite=kukulu branch=main returns=<n> all=true`' }) });
  const r = await h.keeper.reconcile();
  assert.equal(r.outcome, 'refused');
  assert.deepEqual(h.calls, ['kukulu', `rite land abandon=true tessera=${T0} face=0`]);
  assert.match(h.wiki.get(RAISE).answer, /^refused the set-down of h0 \(tessera 000000000000\) refused lei-absent: .*lares lei kui rite=kukulu/);
  assert.equal(h.state.rites, 1);
});

test('RED: a second run that stops again answers its own refusal; the hand clears once per head', async () => {
  const h = clearingHouse({ runs: [{ ok: false, why: 'x', data: STALE() }, { ok: false, why: 'kūkulu: begun-stale again', data: STALE() }] });
  const r = await h.keeper.reconcile();
  assert.equal(r.outcome, 'refused');
  assert.equal(h.calls.filter((c) => c === 'kukulu').length, 2);
  assert.equal(h.calls.filter((c) => c.includes('abandon=true')).length, 2, 'the first clearing only');
  assert.match(h.wiki.get(RAISE).why, /stopped after the hand cleared h0 set down, h1 set down under the lei/);
});

test('CONTROL: a half no lit face holds waits for its face: the hand clears nothing and answers the rite\'s refusal; a rite with no debt reads no clearing', async () => {
  const data = STALE({ setDown: [{ face: 'h0', tessera: T0, head: OLD, ordinal: 0 }] });
  const h = clearingHouse({ runs: [{ ok: false, why: 'kūkulu: begun-stale', data }] });
  const r = await h.keeper.reconcile();
  assert.equal(r.outcome, 'refused');
  assert.deepEqual(h.calls, ['kukulu']);
  assert.match(h.state.lines.join('\n'), /h1 tessera 111111111111 waits for its face to stand again/);
  assert.equal(clearingOf({ begun: true, landed: true, par: true }), null);
  assert.equal(clearingOf({ refusal: 'rite-land-differs', ran: IMG, owed: OWED }), null, 'halves over the image the vessel runs land, never set down');
  assert.match(clearingOf({ refusal: 'kukulu-begun-stale', stale: [], setDown: [] }).why, /named no half/);
  assert.deepEqual(abandonArgs(OWED[1]), ['rite', 'land', 'abandon=true', `tessera=${T1}`, 'face=1']);
});

// ── raise-leaves-halves-begun (live at 34d52c2fd81f): the raise's tail ended the keeper that held the hand, the fresh keeper met the
// house on the head and answered raised off its revision alone, and three halves rested begun with no landing and no mark.
/** A keeper that meets a raise another hand began: the house on `stands`, the halves resting on the lei, a rite that may still run. */
function metHouse({ stands = HEAD, answer = `raising ${HEAD.slice(0, 10)}`, rests = { standing: OWED, pending: OWED }, ran = IMG, running = 0, lands = () => ({ ok: true, par: true }), kukulu = null, boot = 'b0070002' } = {}) {
  const h = house({ stands });
  h.wiki.put({ ...raiseProposalOf({ head: HEAD, branch: 'develop' }, { revision: OLD, ...SEAT }), answer });
  const calls = [], marks = [];
  let left = running, read = 0;
  h.keeper = raiseKeeper({
    read: async (t) => h.wiki.get(t) ?? null,
    put: async (t, f) => { h.wiki.put({ ...(h.wiki.get(t) ?? {}), ...f, title: t }); },
    trunk: async () => HEAD, trunkName: () => 'develop', seat: async () => SEAT, house: async () => h.state.stands, forgeMoves: async () => false, bodies: async () => [],
    rite: async () => (left > 0 ? 'pid 7: lares rite kukulu' : null),
    riteEnds: async () => { calls.push('rite ends'); left = 0; h.state.stands = HEAD; },
    kukulu: async () => { h.state.rites++; h.state.stands = HEAD; return kukulu ?? assert.fail('no second rite runs for one head'); },
    halves: async () => { calls.push('halves'); read++; return typeof rests === 'function' ? rests(read) : rests; },
    land: async (o) => { calls.push(landArgs(o).join(' ')); return lands(o); },
    wear: async () => { calls.push('wear'); return true; },
    mark: async (m) => { marks.push(m); },
    ranImage: async () => ran, boot,
    say: (line) => h.state.lines.push(line),
  });
  return { ...h, calls, marks };
}
const LANDS = OWED.map((o) => landArgs(o).join(' '));

test('RED: a house met on the head with its halves begun: the hand lands each, writes the permanent mark, and only then answers raised', async () => {
  const h = metHouse();
  assert.equal((await h.keeper.reconcile()).outcome, 'answered');
  assert.deepEqual(h.calls, ['halves', ...LANDS]);
  assert.deepEqual(h.marks, [{ head: HEAD, image: IMG, branch: 'develop' }]);
  assert.equal(h.wiki.get(RAISE).answer, `raised ${HEAD.slice(0, 10)}`);
  assert.match(h.wiki.get(RAISE).why, /the hand landed h0, h1/);
});

test('RED: a rite still running for the head ends before the hand reads anything: no raised answer stands ahead of its landing', async () => {
  const h = metHouse({ stands: OLD, running: 1, rests: { standing: [], pending: [] } });
  await h.keeper.reconcile();
  assert.deepEqual(h.calls, ['rite ends', 'halves']);
  assert.equal(h.state.rites, 0);
  assert.equal(h.wiki.get(RAISE).answer, `raised ${HEAD.slice(0, 10)}`);
  assert.deepEqual(h.marks, [], 'the rite that landed wrote its own mark');
});

test('RED: halves the hand cannot land answer refused by name: unread, bound to an image no vessel ran, held by no lit face, or refused at the landing', async () => {
  const answerOf = async (over) => { const h = metHouse(over); await h.keeper.reconcile(); assert.deepEqual(h.marks, []); return h; };
  const unread = await answerOf({ rests: null });
  assert.match(unread.wiki.get(RAISE).answer, /^refused .*begun halves read unknown/);
  assert.deepEqual(unread.calls, ['halves', 'wear', 'halves'], 'one wear, one more read, never a loop');
  assert.match((await answerOf({ ran: RAN })).wiki.get(RAISE).answer, /^refused .*h0.*binds .*no vessel ran/);
  assert.match((await answerOf({ rests: { standing: [OWED[0]], pending: OWED } })).wiki.get(RAISE).answer, /^refused h1 .*waits for its face/);
  assert.match((await answerOf({ lands: () => ({ ok: false, code: 'rite-abandoned', message: 'set down' }) })).wiki.get(RAISE).answer, /^refused the landing of h0/);
});

test('RED: a rite that stopped at its raise though the vessel stands on the head leaves halves it names nowhere: the hand reads them, lands and marks them', async () => {
  const h = metHouse({ stands: OLD, answer: '', kukulu: { ok: false, why: "the shim's restand answered 1", data: { begun: true, landed: false, stopped: 'raise' } } });
  const r = await h.keeper.reconcile();
  assert.equal(r.outcome, 'raised');
  assert.deepEqual(h.calls, ['halves', ...LANDS]);
  assert.equal(h.marks.length, 1);
  // CONTROL: nothing resting there leaves the rite's own refusal standing.
  const none = metHouse({ stands: OLD, answer: '', rests: { standing: [], pending: [] }, kukulu: { ok: false, why: 'the keep refused', data: { begun: false, stopped: 'raise' } } });
  assert.equal((await none.keeper.reconcile()).outcome, 'refused');
  assert.equal(none.wiki.get(RAISE).answer, 'refused the keep refused');
});

test('CONTROL: a half begun at another head is no debt of this raise: the hand leaves it to the next rite and answers raised', async () => {
  const other = OWED.map((o) => ({ ...o, head: OLD }));
  const h = metHouse({ rests: { standing: other, pending: other } });
  await h.keeper.reconcile();
  assert.deepEqual(h.calls, ['halves']);
  assert.equal(h.wiki.get(RAISE).answer, `raised ${HEAD.slice(0, 10)}`);
});

// ── THE RAISE NAMES THE LIGHT IT NEEDS (vulcan.the-raise.names-the-light-it-needs) ─────────────────────────────────────────
// Live 2026-12-18 23:41Z: the rite for b7bc67f2f4 stopped at the pūlama's gate (exit 0, `awaits: hand`), the answer buried the
// light at char ~230 under breath `answered`, and every later trunk head piled up unraised with nothing telling the operator.
const LIGHT_WHY = "the pūlama stands unlit, and its light reads your route on a terminal, which this seat holds none of";
const awaitsLight = { ok: true, data: { rite: 'kukulu', branch: 'develop', head: HEAD, begun: false, awaits: 'hand', hand: 'lares rite kukulu', why: LIGHT_WHY }, stops: [`kūkulu: ${LIGHT_WHY}; the house stands as it stood, the image waits built, and nothing spent; your hand: lares rite kukulu on a terminal`, 'kūkulu: step-in · phase 4-gate · hand: a seat with no terminal (the familiar, the wave)'] };

/** The forge wiki whose puts patch (fields merge, `unset` names leave) and whose kilo pass hears each put. */
function lightHouse({ trunk = HEAD, kukulu = awaitsLight } = {}) {
  const wiki = memoryWiki();
  const state = { trunk, stands: OLD, rites: 0, lines: [] };
  const keeper = raiseKeeper({
    read: async (t) => wiki.get(t) ?? null,
    put: async (t, f, unset = []) => { const next = { ...(wiki.get(t) ?? {}), ...f, title: t }; for (const u of unset) delete next[u]; wiki.put(next); vulcanPass(wiki); },
    trunk: async () => state.trunk, trunkName: async () => 'develop', seat: async () => SEAT, house: async () => state.stands, rite: async () => null,
    forgeMoves: async () => false, bodies: async () => [],
    kukulu: async () => { state.rites++; return kukulu; }, say: (line) => state.lines.push(line),
  });
  return { wiki, state, keeper };
}

test('RED THE RAISE NAMES THE LIGHT: a rite that stops at the gate on the operator\'s light leaves the raise owed, naming the light and the hand at its head', async () => {
  const h = lightHouse();
  const r = await h.keeper.reconcile();
  const raise = h.wiki.get(RAISE);
  assert.equal(r.outcome, 'owed');
  assert.equal(raise.breath, 'owed', 'never `answered`: the raise waits on the light');
  assert.equal(raise.owes, 'operator-light');
  assert.equal(raise.hand, 'lares rite kukulu on a terminal');
  assert.match(raise.answer, /^owes operator-light: lares rite kukulu on a terminal/, 'the answer leads with the light');
  assert.ok(raise.why.startsWith(LIGHT_WHY), "the why leads with the rite's own words");
  assert.equal(raise['caused-by'], HEAD);
});

test('RED AN OWED LIGHT HOLDS EVERY LATER HEAD: a newer trunk head runs no rite and asks no raise until the house moves', async () => {
  const h = lightHouse();
  await h.keeper.reconcile();
  h.state.trunk = '2b3c4d5e6f708192a3b4c5d6e7f8091234567890';
  const again = await h.keeper.reconcile();
  assert.equal(h.state.rites, 1, 'the second head piles up no rite behind the light');
  assert.equal(again.outcome, 'none');
  assert.equal(h.wiki.get(RAISE).breath, 'owed');
  assert.equal(h.wiki.get(RAISE)['caused-by'], HEAD, 'the owed record keeps its own head; no proposal lands over it');
});

test('RED THE LIGHT LANDS: once the operator\'s terminal moves the house, the owed light clears and the next head asks again', async () => {
  const h = lightHouse();
  await h.keeper.reconcile();
  // The operator strikes the light on a terminal: their rite stands the house on the owed head.
  h.state.stands = HEAD;
  await h.keeper.reconcile();
  const raise = h.wiki.get(RAISE);
  assert.equal(raise.breath, 'answered');
  assert.equal(raise.answer, `raised ${short10(HEAD)}`);
  assert.equal(raise.owes, undefined, 'the light leaves the record once it lands');
  assert.equal(raise.hand, undefined);
  // A later head asks and raises on its own again.
  const NEXT = '2b3c4d5e6f708192a3b4c5d6e7f8091234567890';
  h.state.trunk = NEXT;
  await h.keeper.reconcile();
  assert.equal(h.state.rites, 2, 'the next head runs its rite once the light landed');
});

test('CONTROL: a rite that refused for another cause answers refused, never owed', async () => {
  const h = lightHouse({ kukulu: { ok: false, why: 'kūkulu: the image step answered 1', data: { stopped: 'image' } } });
  await h.keeper.reconcile();
  assert.equal(h.wiki.get(RAISE).breath, 'answered');
  assert.match(h.wiki.get(RAISE).answer, /^refused /);
  assert.equal(h.wiki.get(RAISE).owes, undefined);
});

test('RED a refused read says so once: the hand goes on as over an unread record, and an absent record stays silent', async () => {
  const said = [];
  const refuse = async (title) => { throw new Error(`the forge wiki refused ${title}: \`recipe=\` retired here`); };
  const keeperOver = (read) => raiseKeeper({ read, put: async () => {}, trunk: async () => null, trunkName: async () => 'develop', seat: async () => ({ forge: 'gh', repo: 'x' }), house: async () => null, rite: async () => null, forgeMoves: async () => false, bodies: async () => 0, kukulu: async () => ({ ok: true }), say: (line) => said.push(line) });
  const hand = keeperOver(refuse);
  await hand.reconcile();
  const first = said.filter((line) => /retired here/.test(line)).length;
  assert.ok(first >= 1, 'the refusal fell silent');
  await hand.reconcile();
  assert.equal(said.filter((line) => /retired here/.test(line)).length, first, 'the same refusal spoke again on the next wake');
  said.length = 0;
  await keeperOver(async () => null).reconcile();
  assert.deepEqual(said, []);
});

test('a raise the machine restarted under runs again; one that ended inside this same boot answers refused', async () => {
  const met = (began) => metHouse({ stands: OLD, answer: `raising ${HEAD.slice(0, 10)} · boot ${began}`, rests: { standing: [], pending: [] }, kukulu: { ok: true } });
  const cut = met('b0070001');
  await cut.keeper.reconcile();
  assert.equal(cut.state.rites, 1);
  assert.equal(cut.wiki.get(RAISE).answer, `raised ${HEAD.slice(0, 10)}`);
  assert.ok(cut.state.lines.some((line) => /the machine restarted under its raise; the rite runs again/.test(line)));
  const ended = met('b0070002');
  await ended.keeper.reconcile();
  assert.equal(ended.state.rites, 0);
  assert.match(ended.wiki.get(RAISE).answer, /^refused the rite begun/);
});
