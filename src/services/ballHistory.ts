import type { BallEvent } from "./api";

export type BallPage = {
  events: BallEvent[];
  lastSequence: number;
  latestSequence: number;
  hasMore: boolean;
};

export function mergeBallEvents(...groups: BallEvent[][]): BallEvent[] {
  const bySequence = new Map<number, BallEvent>();
  for (const event of groups.flat()) {
    if (Number.isSafeInteger(event.sequence) && event.sequence > 0) {
      const existing = bySequence.get(event.sequence);
      bySequence.set(event.sequence, existing ? { ...existing, ...event } : event);
    }
  }
  return [...bySequence.values()].sort((a, b) => a.sequence - b.sequence);
}

export async function fetchBallHistory(
  request: (path: string) => Promise<BallPage>,
  matchId: string,
  pageSize = 250,
): Promise<BallEvent[]> {
  let after = 0;
  const pages: BallEvent[][] = [];
  // Continue only when the server says a full page remains; also protect against
  // a broken cursor response that would otherwise create an infinite loop.
  for (let page = 0; page < 1000; page += 1) {
    const result = await request(
      `/matches/${encodeURIComponent(matchId)}/balls?after=${after}&limit=${pageSize}`,
    );
    pages.push(result.events ?? []);
    const next = Number(result.lastSequence);
    if (!result.hasMore || !Number.isSafeInteger(next) || next <= after) break;
    after = next;
  }
  return mergeBallEvents(...pages);
}
