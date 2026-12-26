import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { MatchModel, PredictionModel, UserModel } from '../../models/index.js';
import { asyncRoute, HttpError, requireAuth, validate } from '../../middleware/http.js';

const router = Router();
const submit = z.object({ body: z.object({ matchId: z.string().trim().min(1).max(80), type: z.enum(['winner', 'total-runs', 'player-of-match', 'custom']), outcome: z.union([z.string().trim().min(1).max(80), z.number().int().min(0).max(1000)]) }), params: z.object({}), query: z.object({}) });
const list = z.object({ body: z.object({}), params: z.object({}), query: z.object({ matchId: z.string().optional() }) });
router.get('/mine', requireAuth, validate(list), asyncRoute(async (req, res) => {
  const rows = await PredictionModel.find({ userId: req.user!.id, ...(req.query.matchId ? { matchId: req.query.matchId } : {}) }).sort({ createdAt: -1 }).lean();
  res.json({ predictions: rows });
}));
router.post('/', requireAuth, validate(submit), asyncRoute(async (req, res) => {
  const { matchId, type, outcome } = req.body as z.infer<typeof submit>['body'];
  const match = await MatchModel.findOne({ matchId }).lean();
  if (!match) throw new HttpError(404, 'Match not found');
  if (match.status !== 'scheduled') throw new HttpError(409, 'Predictions are locked once the match starts');
  if (type === 'winner' && (typeof outcome !== 'string' || !match.teams.some((team) => team.name === outcome || team.short === outcome))) throw new HttpError(400, 'Winner must be one of the participating teams');
  if (type === 'total-runs' && typeof outcome !== 'number') throw new HttpError(400, 'Total-runs prediction must be a number');
  if ((type === 'player-of-match' || type === 'custom') && typeof outcome !== 'string') throw new HttpError(400, 'This prediction outcome must be text');
  const normalizedOutcome = type === 'winner' && typeof outcome === 'string'
    ? match.teams.find((team) => team.name === outcome || team.short === outcome)!.name
    : outcome;
  try {
    const prediction = await PredictionModel.create({ userId: new mongoose.Types.ObjectId(req.user!.id), matchId, type, outcome: normalizedOutcome, status: 'pending', points: 0 });
    const user = await UserModel.findById(req.user!.id).select('name').lean();
    const io = req.app.get('io');
    io?.to(`match:${matchId}`).emit('prediction:update', { userId: req.user!.id, userName: user?.name ?? 'Fan', prediction: { type, outcome: normalizedOutcome, status: 'pending' } });
    res.status(201).json({ prediction });
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) throw new HttpError(409, 'You already submitted this prediction type for this match');
    throw error;
  }
}));
export default router;
