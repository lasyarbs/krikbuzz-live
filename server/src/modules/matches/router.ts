import { Router } from 'express';
import { z } from 'zod';
import { MatchModel, BallEventModel } from '../../models/index.js';
import { asyncRoute, HttpError, validate } from '../../middleware/http.js';

const router = Router();
const matchParams = z.object({ body: z.object({}), params: z.object({ id: z.string().min(1).max(80) }), query: z.object({}) });
router.get('/:id', validate(matchParams), asyncRoute(async (req, res) => {
  const match = await MatchModel.findOne({ matchId: req.params.id }).lean();
  if (!match) throw new HttpError(404, 'Match not found');
  res.json(match);
}));
router.get('/:id/scoreboard', validate(matchParams), asyncRoute(async (req, res) => {
  const match = await MatchModel.findOne({ matchId: req.params.id }).lean();
  if (!match) throw new HttpError(404, 'Match not found');
  res.json({ matchId: match.matchId, status: match.status, currentInnings: match.currentInnings, battingTeam: match.battingTeam, bowlingTeam: match.bowlingTeam, innings: match.innings, target: match.target, lastSequence: match.lastSequence });
}));
router.get('/:id/balls', validate(z.object({ body: z.object({}), params: z.object({ id: z.string().min(1).max(80) }), query: z.object({ after: z.coerce.number().int().min(0).default(0), limit: z.coerce.number().int().min(1).max(500).default(100) }) })), asyncRoute(async (req, res) => {
  const after = Number(req.query.after ?? 0); const limit = Number(req.query.limit ?? 100);
  const events = await BallEventModel.find({ matchId: req.params.id, sequence: { $gt: after } }).sort({ sequence: 1 }).limit(limit).lean();
  const match = await MatchModel.findOne({ matchId: req.params.id }).select('lastSequence').lean();
  res.json({ events, lastSequence: events.at(-1)?.sequence ?? after, latestSequence: match?.lastSequence ?? after, hasMore: events.length === limit });
}));
router.get('/:id/events', validate(z.object({ body: z.object({}), params: z.object({ id: z.string().min(1).max(80) }), query: z.object({ after: z.coerce.number().int().min(0).default(0), limit: z.coerce.number().int().min(1).max(500).default(250) }) })), asyncRoute(async (req, res) => {
  const after = Number(req.query.after ?? 0); const limit = Number(req.query.limit ?? 250);
  const events = await BallEventModel.find({ matchId: req.params.id, sequence: { $gt: after } }).sort({ sequence: 1 }).limit(limit).lean();
  const match = await MatchModel.findOne({ matchId: req.params.id }).select('lastSequence').lean();
  res.json({ events, lastSequence: events.at(-1)?.sequence ?? after, latestSequence: match?.lastSequence ?? after, hasMore: events.length === limit });
}));
export default router;
