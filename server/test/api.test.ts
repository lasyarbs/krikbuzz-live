import { describe, expect, it, vi } from "vitest";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/krikbuzz_test";
process.env.JWT_SECRET = "test-only-secret-value-that-is-longer-than-32-chars";
process.env.CLIENT_ORIGIN = "http://localhost:5173";
process.env.SIMULATOR_ENABLED = "false";

const { createApp } = await import("../src/app.js");
const app = createApp();

describe("REST API contract", () => {
  it("returns a health response without touching the database", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });

  it("returns structured 404 for unknown routes", async () => {
    const response = await request(app).get("/api/not-a-route");
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: "Route not found" });
  });

  it("rejects malformed login input before database access", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "bad", password: "short" });
    expect(response.status).toBe(400);
    expect(response.body.error).toContain("email");
  });

  it("rejects malformed Ask the Match input before provider or database access", async () => {
    const response = await request(app)
      .post("/api/ask")
      .send({ matchId: "demo", question: "x" });
    expect(response.status).toBe(400);
    expect(response.body.error).toContain("question");
  });

  it("reports Ask the Match unavailable when provider is not configured", async () => {
    vi.stubEnv("AI_API_URL", "");
    vi.stubEnv("AI_API_KEY", "");
    const response = await request(app)
      .post("/api/ask")
      .send({ matchId: "demo", question: "Who is likely to win?" });
    expect(response.status).toBe(503);
    expect(response.body.error).toContain("unavailable");
  });
});
