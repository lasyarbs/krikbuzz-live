import { describe, expect, it } from "vitest";
import { isAiCommentary } from "../../src/services/aiCommentary";
import { mergeBallEvents } from "../../src/services/ballHistory";
import type { BallEvent } from "../../src/services/api";

const ball = (sequence: number): BallEvent => ({ matchId: "demo", sequence, innings: 0, eventType: "ball", over: 0, ball: sequence, runs: 1, extras: 0, commentary: `delivery ${sequence}` });

describe("frontend AI commentary handling", () => {
  it("validates the backend match:ai-commentary payload shape", () => {
    expect(isAiCommentary({ matchId: "demo", sequence: 3, commentary: "A crisp drive through cover." })).toBe(true);
    for (const message of [null, {}, { matchId: "demo", sequence: 0, commentary: "bad" }, { matchId: "demo", sequence: 1.2, commentary: "bad" }, { matchId: "demo", sequence: 1, commentary: "  " }, { matchId: 5, sequence: 1, commentary: "bad" }]) expect(isAiCommentary(message)).toBe(false);
  });

  it("merges AI commentary into its matching ball without changing score data", () => {
    const result = mergeBallEvents([ball(1), ball(2)], [{ ...ball(2), commentary: "AI enriched delivery" }]);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual(ball(1));
    expect(result[1]).toMatchObject({ sequence: 2, runs: 1, commentary: "AI enriched delivery" });
  });
});
