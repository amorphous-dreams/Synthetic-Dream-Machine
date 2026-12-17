// vulcan-raise: THE RAISE HAND (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise). It stands outside the vessel, reads the trunk and the
// house, lays them as Vulcan's facts where they moved, and answers the one raise proposal: raised <rev> or refused <why>, running
// `lares rite kukulu` once per head, never while a rite runs, never while a body breathes where the forge image moves.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { landArgs, owedOf, raiseAnswer, raiseGate, raiseKeeper, raiseMoved, riteOf, RAISE_DIR } from './vulcan-raise.mjs';
import { raiseWakes } from './porch-keeper.mjs';
import { HOUSE_FACT, RAISE, TRUNK_FACT, memoryWiki, raiseProposalOf, vulcanPass } from '../packages/lararium-tw5/src/vulcan-pass.ts';

const HEAD = '1a2b3c4d5e6f708192a3b4c5d6e7f80912345678', OLD = '9f8e7d6c5b4a39281706f5e4d3c2b1a098765432';

test('the gates read in order: the house on the head answers, a rite holds, a moving forge holds while bodies breathe', () => {
  assert.equal(raiseGate({ head: HEAD, house: HEAD.slice(0, 10), rite: 'pid 7', forgeMoves: true, bodies: ['/b'] }).act, 'answer');
  assert.match(raiseGate({ head: HEAD, house: OLD, rite: 'pid 7: lares rite kukulu', forgeMoves: false, bodies: [] }).why, /a rite already runs/);
  assert.match(raiseGate({ head: HEAD, house: OLD, rite: null, forgeMoves: true, bodies: ['/forge/benches/a'] }).why, /forge image moves while bodies breathe there \(\/forge\/benches\/a\)/);
  assert.match(raiseGate({ head: HEAD, house: OLD, rite: null, forgeMoves: null, bodies: ['/b'] }).why, /reads unknown/, 'an unread forge never licenses ending a body');
  assert.match(raiseGate({ head: HEAD, house: OLD, rite: null, forgeMoves: true, bodies: null }).why, /bodies read unknown/);
  assert.equal(raiseGate({ head: HEAD, house: OLD, rite: null, forgeMoves: false, bodies: ['/b'] }).act, 'raise', 'the forge stands through a raise whose forge image holds still');
  assert.equal(raiseGate({ head: HEAD, house: OLD, rite: null, forgeMoves: true, bodies: [] }).act, 'raise');
  assert.match(raiseGate({ head: HEAD, house: OLD, rite: null, forgeMoves: false, bodies: [], pending: true }).fields.answer, /^refused the rite begun/, 'a begun rite never runs twice for one head');
});

test('the answer names raised <rev> or refused <why>', () => {
  assert.equal(raiseAnswer({ head: HEAD, ran: { ok: true }, house: HEAD }).answer, `raised ${HEAD.slice(0, 10)}`);
  assert.equal(raiseAnswer({ head: HEAD, ran: { ok: false, why: 'the pūlama awaits a hand' }, house: OLD }).answer, 'refused the pūlama awaits a hand');
});

test('a running rite reads off the cmdlines, never the hand itself', () => {
  assert.match(riteOf([[11, 'node\0/x/lares.mjs\0rite\0kukulu\0']], 99), /pid 11/);
  assert.match(riteOf([[12, 'bash\0tools/lares-container.sh\0up\0']], 99), /pid 12/);
  assert.equal(riteOf([[13, 'node\0tools/vulcan-raise.mjs\0']], 99), null);
  assert.equal(riteOf([[99, 'node\0lares.mjs\0rite\0kukulu\0']], 99), null);
});

test("the porch keeper wakes the raise on Vulcan's shrine and on the streams", () => {
  assert.ok(raiseMoved(`${RAISE_DIR}/raise.tid`));
  assert.ok(raiseWakes(`${RAISE_DIR}/raise.tid`));
  assert.ok(raiseWakes('ha.ka.ba/shrine/spirit/a/b.tid'));
  assert.ok(!raiseWakes('ha.ka.ba/shrine/sprite/talos/crest-1.tid'));
});

/** The forge wiki as the hand sees it: a Map whose puts merge, with kilo's vulcan pass hearing each put (the pointer names it). */
function house({ trunk = HEAD, stands = OLD, rite = null, forgeMoves = false, bodies = [], kukulu = { ok: true } } = {}) {
  const wiki = memoryWiki();
  const state = { stands, rites: 0, lines: [] };
  const ports = {
    read: async (t) => wiki.get(t) ?? null,
    put: async (t, f) => { wiki.put({ ...(wiki.get(t) ?? {}), ...f, title: t }); vulcanPass(wiki); },
    trunk: async () => trunk, house: async () => state.stands, rite: async () => rite,
    forgeMoves: async () => forgeMoves, bodies: async () => bodies,
    kukulu: async () => { state.rites++; if (kukulu.ok) state.stands = trunk; return kukulu; },
    say: (line) => state.lines.push(line),
  };
  return { wiki, state, keeper: raiseKeeper(ports) };
}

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

test('a held raise keeps breathing ask and raises on the wake after the bodies end', async () => {
  const h = house({ forgeMoves: true, bodies: ['/forge/benches/b'] });
  assert.equal((await h.keeper.reconcile()).outcome, 'held');
  assert.equal(h.wiki.get(RAISE).breath, 'ask');
  assert.match(h.wiki.get(RAISE).answer, /^held the forge image moves while bodies breathe/);
  assert.equal(h.state.rites, 0);
  const again = house({ forgeMoves: true, bodies: [] });
  again.wiki.put(h.wiki.get(TRUNK_FACT)); again.wiki.put(h.wiki.get(HOUSE_FACT)); again.wiki.put(h.wiki.get(RAISE));
  assert.equal((await again.keeper.reconcile()).outcome, 'raised');
});

test('a house already on the trunk asks no raise and runs no rite', async () => {
  const h = house({ stands: HEAD });
  assert.equal((await h.keeper.reconcile()).outcome, 'none');
  assert.equal(h.wiki.get(RAISE), undefined);
  assert.equal(h.state.rites, 0);
});

test('the proposal the hand answers stands in the one msg shape the pass writes', () => {
  const p = raiseProposalOf({ head: HEAD }, { revision: OLD });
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
    trunk: async () => HEAD, house: async () => h.state.stands, rite: async () => null, forgeMoves: async () => false, bodies: async () => [],
    kukulu: async () => { h.state.rites++; h.state.stands = HEAD; return kukulu; },
    land: async (o) => { calls.push(landArgs(o).join(' ')); return lands(o, worn); },
    wear: async () => { worn++; return true; },
    say: (line) => h.state.lines.push(line),
  });
  return { ...h, calls, worn: () => worn };
}

test('RED: a rite stopped at phase 8 (rite-land-differs) with halves owed: the hand lands each by its words and answers raised', async () => {
  const h = landingHouse({ kukulu: { ok: false, why: 'kūkulu: step-in · phase 8-rite-land', data: { begun: true, landed: false, refusal: 'rite-land-differs', owed: OWED } }, lands: () => ({ ok: true, par: true }) });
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
