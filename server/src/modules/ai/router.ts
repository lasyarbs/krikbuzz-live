import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { BallEventModel, MatchModel } from "../../models/index.js";
import { asyncRoute, HttpError, validate } from "../../middleware/http.js";
import { callGroundedModel } from "./service.js";
import { env } from "../../config/env.js";
const router = Router();
const askLimit = rateLimit({
  windowMs: 60_000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Ask the Match rate limit reached; try again shortly." },
});
const ask = z.object({
  body: z.object({
    matchId: z.string().min(1).max(80),
    question: z.string().trim().min(2).max(500),
  }),
  params: z.object({}),
  query: z.object({}),
});
router.post(
  "/",
  askLimit,
  validate(ask),
  asyncRoute(async (req, res) => {
    const { matchId, question } = req.body as z.infer<typeof ask>["body"];
    if (!env.AI_API_URL || !env.AI_API_KEY) {
      return res.status(503).json({
        error: "Ask the Match is unavailable: no AI provider is configured.",
      });
    }
    const match = await MatchModel.findOne({ matchId }).lean();
    if (!match) throw new HttpError(404, "Match not found");
    const recentEvents = await BallEventModel.find({ matchId })
      .sort({ sequence: -1 })
      .limit(24)
      .lean();
    recentEvents.reverse();
    const current = match.innings[match.currentInnings - 1];
    const overs = current
      ? `${Math.floor(current.legalBalls / 6)}.${current.legalBalls % 6}`
      : null;
    const requiredRuns =
      match.currentInnings === 2 && typeof match.target === "number" && current
        ? Math.max(0, match.target - current.runs)
        : null;
    const context = {
      match: {
        matchId,
        status: match.status,
        teams: match.teams,
        currentInnings: match.currentInnings,
        battingTeam: match.battingTeam,
        bowlingTeam: match.bowlingTeam,
        target: match.target ?? null,
        innings: match.innings,
        currentOvers: overs,
        requiredRuns,
        runRate:
          current && current.legalBalls > 0
            ? Number((current.runs / (current.legalBalls / 6)).toFixed(2))
            : null,
        lastSequence: match.lastSequence,
      },
      recentEvents,
    };
    try {
      const answer = await callGroundedModel(
        "ask-match",
        { question },
        { match: context.match, recentEvents },
      );
      res.json({
        answer,
        context: {
          matchId,
          sequence: match.lastSequence,
          currentOvers: overs,
          requiredRuns,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "AI provider error";
      if (message === "AI provider is not configured")
        return res.status(503).json({
          error: "Ask the Match is unavailable: no AI provider is configured.",
        });
      res.status(502).json({
        error:
          "AI provider is temporarily unavailable. Match data is still current.",
        code: "AI_PROVIDER_ERROR",
      });
    }
  }),
);
export default router;
