/** Queue real door observations for each breathing forge stream; the existing outbox carries them across a dark vessel. */
import { randomUUID } from 'node:crypto';
import { wakeLineOfStream } from '../packages/lararium-mesh/src/wake-line.ts';

export function breathingStreams(records) {
  return [...new Set(records.filter(r => r?.breath === 'om' && wakeLineOfStream(r.title) !== null).map(r => r.title))];
}

/** The queue and sender come from the CLI's built outbox. Tests plant both; no notice waits on the vessel. */
export function vesselNotices({ records, enqueue, pour, say = line => console.error(`vessel-notice: ${line}`) }) {
  return async phase => {
    if (!['dark', 'raising', 'standing'].includes(phase)) throw new Error(`unknown vessel step ${phase}`);
    const streams = breathingStreams(await records());
    for (const stream of streams) {
      const to = stream.startsWith('lar:///') ? `lar://forge/${stream.slice('lar:///'.length)}` : stream;
      const id = randomUUID().replaceAll('-', '');
      enqueue({ kind: 'call', verb: 'call', args: { verb: 'lar:///engine.msg.lands', surface: 'cli', params: {
        stream: `vessel-${id}`, from: 'lar:///ha.ka.ba/shrine/sprite/iris/vessel', to,
        note: `vessel ${phase}: ${phase === 'dark' ? 'the house door went dark; writes rest owed' : phase === 'raising' ? 'the house door is rising' : 'the house door answers again'}`,
      } } }, { hand: 'vessel-notice', why: `vessel-${phase}` });
    }
    if (phase === 'standing') void pour().catch(error => say(`the outbox pour waits: ${error?.message ?? error}`));
  };
}
