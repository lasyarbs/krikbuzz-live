import { describe, expect, it, vi } from "vitest";
import { fetchBallHistory, mergeBallEvents, type BallPage } from "./ballHistory";
import type { BallEvent } from "./api";

const ball = (sequence: number, innings = 0): BallEvent => ({
  matchId: "demo",
  sequence,
  innings,
  eventType: "ball",
  over: Math.floor((sequence - 1) / 6),
  ball: ((sequence - 1) % 6) + 1,
  runs: sequence % 4,
  extras: 0,
  commentary: `delivery ${sequence}`,
});

describe("ball history", () => {
  it("fetches every after-cursor page, including across innings and completed data", async () => {
    const request = vi.fn(async (path: string): Promise<BallPage> => {
      const after = Number(new URL(path, "http://local").searchParams.get("after"));
      if (after === 0) return { events: [ball(1), ball(2)], lastSequence: 2, latestSequence: 4, hasMore: true };
      if (after === 2) return { events: [ball(3, 1), ball(4, 1)], lastSequence: 4, latestSequence: 4, hasMore: false };
      throw new Error(`unexpected cursor ${after}`);
    });

    const events = await fetchBallHistory(request, "demo", 2);
    expect(events.map((event) => event.sequence)).toEqual([1, 2, 3, 4]);
    expect(events[2].innings).toBe(1);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][0]).toContain("after=2");
  });

  it("merges live overlap by sequence and keeps the newer enriched fields", () => {
    const events = mergeBallEvents([ball(1), ball(2)], [{ ...ball(2), commentary: "AI enriched" }, ball(3)]);
    expect(events.map((event) => event.sequence)).toEqual([1, 2, 3]);
    expect(events[1].commentary).toBe("AI enriched");
  });

  it("stops if the server reports hasMore without advancing its cursor", async () => {
    const request = vi.fn(async (): Promise<BallPage> => ({ events: [], lastSequence: 0, latestSequence: 5, hasMore: true }));
    await expect(fetchBallHistory(request, "demo", 2)).resolves.toEqual([]);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
