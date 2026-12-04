#!/usr/bin/env node
// Backfill only absent lane heads whose remote spirit tip Git proves is contained in develop.
// Default lists through a dry put; apply=true writes through the record door. Existing facts never change: each head
// reads its existence through the put's own `create=true` answer (`exists`), never through a get listing that may page short.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { laneFact, landedFact } from './lane-ancestry.mjs';

export function candidates(refs, contains) {
  return refs.flatMap(({ lane, sha }) => /^[a-z0-9][a-z0-9-]{0,79}$/.test(lane) && /^[a-f0-9]{40,64}$/.test(sha) && contains(sha) ? [laneFact(lane, sha, true)] : []);
}
// Only unambiguous first-parent merge subjects name a deleted branch; never infer from
// a merge of develop into a spirit branch or from a coincidental word in a subject.
export function mergeCandidates(log) {
  const seen = new Set();
  return log.split('\n').flatMap(line => {
    const m = /^([a-f0-9]{40,64}) Merge (?:branch |remote-tracking branch )?'(?:origin\/)?spirit\/([a-z0-9][a-z0-9-]{0,79})'(?: into (?:origin\/)?develop)?$/.exec(line);
    if (!m || seen.has(m[2])) return [];
    seen.add(m[2]);
    return [landedFact(m[2], m[1])];
  });
}
// Each fact rides one create-only put; `exists` names a head already standing and skips it, `put` or `noop` lands (or, dry,
// previews) it, and any other answer stops the run by name.
export function backfill(facts, put) {
  return facts.filter(fact => {
    const { decision } = put(fact);
    if (decision === 'exists') return false;
    if (!['put', 'noop'].includes(decision)) throw new Error(`put ${fact.title}: ${decision}`);
    return true;
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const apply = process.argv.slice(2).includes('apply=true');
  if (process.argv.slice(2).some(a => a !== 'apply=true')) throw new Error('usage: node tools/lane-head-backfill.mjs [apply=true]');
  const git = (...args) => spawnSync('git', args, { encoding: 'utf8' });
  const list = git('for-each-ref', '--format=%(refname:strip=4) %(objectname)', 'refs/remotes/origin/spirit/');
  if (list.status !== 0) throw new Error(list.stderr);
  const refs = list.stdout.trim().split('\n').filter(Boolean).map(line => { const [lane, sha] = line.split(' '); return { lane, sha }; });
  const log = git('log', '--first-parent', '--merges', '--format=%H %s', 'origin/develop');
  if (log.status !== 0) throw new Error(log.stderr);
  const facts = [...candidates(refs, sha => git('merge-base', '--is-ancestor', sha, 'origin/develop').status === 0)];
  const named = new Set(facts.map(f => f.title));
  facts.push(...mergeCandidates(log.stdout).filter(f => !named.has(f.title)));
  const lares = (...args) => { const r = spawnSync('lares', args, { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); const answer = JSON.parse(r.stdout); if (!answer.ok) throw new Error(JSON.stringify(answer)); return answer.data; };
  backfill(facts, fact => {
    const { title, ...fields } = fact;
    const result = lares('put', `title=${title}`, `fields=${JSON.stringify(fields)}`, 'create=true', 'work=aftermath-trigger', ...(apply ? [] : ['mu=_0']));
    if (result.decision !== 'exists') console.log(`${apply ? 'apply' : 'dry'} ${title} ${fact.about}`);
    return result;
  });
}
