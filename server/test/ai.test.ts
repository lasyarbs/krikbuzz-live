import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/config/env.js", () => ({
  env: { AI_API_URL: "https://ai.example.test/chat", AI_API_KEY: "test-key" },
}));
const { callGroundedModel } = await import("../src/modules/ai/service.js");

describe("grounded AI adapter", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("extracts and bounds provider text", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ text: `  ${"A".repeat(4100)}  ` }),
      }),
    );
    const answer = await callGroundedModel(
      "ask-match",
      { question: "What is the score?" },
      { match: { score: "42/1" }, recentEvents: [] },
    );
    expect(answer).toHaveLength(4000);
    expect(answer).toMatch(/^A+$/);
  });

  it("returns mocked grounded commentary and Ask the Match responses", async () => {
    const provider = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ text: "Falcons are 42/1 after 6 overs." }),
    });
    vi.stubGlobal("fetch", provider);
    const context = {
      match: { matchId: "test-match", innings: [{ runs: 42, wickets: 1, legalBalls: 36 }] },
      recentEvents: [{ sequence: 12, runs: 4, commentary: "Driven for four" }],
    };
    await expect(callGroundedModel("commentary", { event: context.recentEvents[0] }, context))
      .resolves.toBe("Falcons are 42/1 after 6 overs.");
    await expect(callGroundedModel("ask-match", { question: "What is the score?" }, context))
      .resolves.toBe("Falcons are 42/1 after 6 overs.");
    expect(JSON.parse(provider.mock.calls[1][1].body as string).context).toEqual(context);
  });

  it("rejects unsuccessful, malformed and timed-out provider responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
    );
    await expect(
      callGroundedModel("commentary", {}, { match: {}, recentEvents: [] }),
    ).rejects.toThrow("AI provider HTTP 503");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ text: "  " }) }),
    );
    await expect(
      callGroundedModel("commentary", {}, { match: {}, recentEvents: [] }),
    ).rejects.toThrow("did not include text");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ answer: 42 }) }),
    );
    await expect(
      callGroundedModel("ask-match", {}, { match: {}, recentEvents: [] }),
    ).rejects.toThrow("did not include text");

    const timeoutFetch = vi.fn((_url: string, init: RequestInit) => new Promise((_, reject) => {
      expect(init.signal).toBeInstanceOf(AbortSignal);
      const timer = setTimeout(() => reject(new DOMException("The operation timed out", "TimeoutError")), 1);
      init.signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(init.signal?.reason ?? new DOMException("The operation timed out", "TimeoutError"));
      }, { once: true });
    }));
    vi.stubGlobal("fetch", timeoutFetch);
    await expect(
      callGroundedModel("commentary", {}, { match: {}, recentEvents: [] }),
    ).rejects.toMatchObject({ name: "TimeoutError" });
    expect(timeoutFetch).toHaveBeenCalledOnce();
  });
});
