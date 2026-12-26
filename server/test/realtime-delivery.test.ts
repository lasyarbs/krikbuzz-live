import { describe, expect, it } from 'vitest';
import { MatchDelivery, type SequencedMatchEvent } from '../src/realtime/delivery.js';

const event = (sequence: number): SequencedMatchEvent => ({ sequence, eventType: 'ball' });
const seqs = (events: SequencedMatchEvent[]) => events.map(({ sequence }) => sequence);
const joined = (d: MatchDelivery, id: string, cursor: number) => { d.beginJoin(id, cursor); d.finishJoin(id, cursor); };

describe('per-client realtime delivery', () => {
  it('single client replays [251,252], ignores replayed history, and emits subsequent events in order', () => {
    const d = new MatchDelivery();
    joined(d, 'a', 250);
    const ackEvents = [event(251), event(252)];
    expect(seqs(ackEvents)).toEqual([251, 252]);
    d.finishJoin('a', 252);
    const postAck: number[] = [];
    for (let n = 1; n <= 254; n += 1) postAck.push(...seqs(d.accept('a', event(n))));
    expect(postAck).toEqual([253, 254]);
  });

  it('two-client reproduction: A joins at 100 and B at 250 while broadcast replays 1..252', () => {
    const d = new MatchDelivery();
    joined(d, 'A', 100);
    d.beginJoin('B', 250);
    const bAck = [event(251), event(252)];
    expect(seqs(bAck)).toEqual([251, 252]);
    d.finishJoin('B', 252);
    const a: number[] = [];
    const b: number[] = [];
    for (let n = 1; n <= 254; n += 1) {
      a.push(...seqs(d.accept('A', event(n))));
      b.push(...seqs(d.accept('B', event(n))));
    }
    expect(a).toEqual(Array.from({ length: 154 }, (_, i) => i + 101));
    expect(b).toEqual([253, 254]);
    expect(a.every((value, i) => i === 0 || value > a[i - 1])).toBe(true);
    expect(b.every((value, i) => i === 0 || value > b[i - 1])).toBe(true);
  });

  it('late join during active polling excludes events covered by replay', () => {
    const d = new MatchDelivery();
    joined(d, 'existing', 251);
    d.beginJoin('late', 250);
    expect(seqs(d.accept('late', event(253)))).toEqual([]);
    expect(seqs(d.finishJoin('late', 252))).toEqual([253]);
    expect(seqs(d.accept('late', event(251)))).toEqual([]);
    expect(seqs(d.accept('late', event(252)))).toEqual([]);
  });

  it('replay-to-live race buffers concurrent events and flushes a contiguous suffix after ACK', () => {
    const d = new MatchDelivery();
    d.beginJoin('joining', 250);
    expect(seqs(d.accept('joining', event(253)))).toEqual([]);
    expect(seqs(d.accept('joining', event(252)))).toEqual([]);
    expect(seqs(d.finishJoin('joining', 252))).toEqual([253]);
    expect(seqs(d.accept('joining', event(254)))).toEqual([254]);
  });

  it('does not skip gaps; out-of-order delivery drains only when the missing sequence arrives', () => {
    const d = new MatchDelivery();
    joined(d, 'gapped', 10);
    expect(seqs(d.accept('gapped', event(13)))).toEqual([]);
    expect(seqs(d.accept('gapped', event(12)))).toEqual([]);
    expect(seqs(d.accept('gapped', event(11)))).toEqual([11, 12, 13]);
  });

  it('reconnection recovers from last acknowledged/delivered cursor without duplicates', () => {
    const d = new MatchDelivery();
    joined(d, 'old-connection', 252);
    expect(seqs(d.accept('old-connection', event(253)))).toEqual([253]);
    d.removeClient('old-connection');
    joined(d, 'new-connection', 253);
    expect(seqs(d.accept('new-connection', event(253)))).toEqual([]);
    expect(seqs(d.accept('new-connection', event(254)))).toEqual([254]);
  });

  it('duplicate delivery is idempotent and one client cannot advance another cursor', () => {
    const d = new MatchDelivery();
    joined(d, 'slow', 10);
    joined(d, 'fast', 250);
    expect(seqs(d.accept('fast', event(251)))).toEqual([251]);
    expect(d.lastSequence('fast')).toBe(251);
    expect(d.lastSequence('slow')).toBe(10);
    expect(seqs(d.accept('fast', event(251)))).toEqual([]);
    expect(seqs(d.accept('slow', event(12)))).toEqual([]);
    expect(d.lastSequence('slow')).toBe(10);
  });
});
