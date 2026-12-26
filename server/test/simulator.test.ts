import { describe, expect, it } from 'vitest';
import { applyOutcome, selectOutcome } from '../src/simulator/engine.js';

describe('cricket outcome logic', () => {
  it('does not count wides or no-balls as legal deliveries', () => {
    const start = { runs: 10, wickets: 1, legalBalls: 5, extras: 2 };
    const wide = applyOutcome(start, selectOutcome(() => 0.01));
    expect(wide).toMatchObject({ runs: 11, wickets: 1, legalBalls: 5, extras: 3, legalBall: false });
    const noBall = applyOutcome(start, selectOutcome(() => 0.04));
    expect(noBall).toMatchObject({ runs: 11, wickets: 1, legalBalls: 5, extras: 3, legalBall: false });
  });

  it('counts byes as a legal ball and applies wicket/run totals', () => {
    const start = { runs: 20, wickets: 2, legalBalls: 11, extras: 1 };
    expect(applyOutcome(start, selectOutcome(() => 0.08))).toMatchObject({ runs: 21, wickets: 2, legalBalls: 12, extras: 2, legalBall: true });
    expect(applyOutcome(start, selectOutcome(() => 0.10))).toMatchObject({ runs: 20, wickets: 3, legalBalls: 12, extras: 1, legalBall: true });
  });

  it('selects deterministic boundaries and singles', () => {
    expect(selectOutcome(() => 0.80).batterRuns).toBe(4);
    expect(selectOutcome(() => 0.95).batterRuns).toBe(6);
    expect(selectOutcome(() => 0.60).batterRuns).toBe(2);
  });
});
