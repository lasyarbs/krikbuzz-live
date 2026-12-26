import { Router } from 'express';
import mongoose from 'mongoose';
import { PredictionModel, UserModel } from '../../models/index.js';
import { asyncRoute, requireAuth } from '../../middleware/http.js';
const router = Router();
router.get('/', asyncRoute(async (req, res) => {
  const userId = req.query.userId && mongoose.isValidObjectId(req.query.userId) ? new mongoose.Types.ObjectId(String(req.query.userId)) : undefined;
  const predictions = await PredictionModel.aggregate([
    { $group: { _id: '$userId', total: { $sum: 1 }, decided: { $sum: { $cond: [{ $in: ['$status', ['correct', 'incorrect']] }, 1, 0] } }, correct: { $sum: { $cond: [{ $eq: ['$status', 'correct'] }, 1, 0] } }, points: { $sum: '$points' } } },
    { $sort: { points: -1, correct: -1, _id: 1 } },
  ]);
  const users = await UserModel.find({ _id: { $in: predictions.map((p) => p._id) } }).select('name avatarUrl').lean();
  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const rankings = predictions.map((row, i) => ({ rank: i + 1, userId: String(row._id), name: userMap.get(String(row._id))?.name ?? 'Fan', avatarUrl: userMap.get(String(row._id))?.avatarUrl, points: row.points, correctPredictions: row.correct, totalPredictions: row.total, accuracy: row.decided ? Math.round((row.correct / row.decided) * 100) : 0 }));
  res.json({ leaderboard: rankings.slice(0, 100), currentUser: userId ? rankings.find((r) => r.userId === String(userId)) ?? null : null });
}));
router.get('/me', requireAuth, asyncRoute(async (req, res) => {
  const user = await UserModel.findById(req.user!.id).select('name email avatarUrl bio createdAt').lean();
  if (!user) return res.status(404).json({ error: 'User not found' });
  const predictions = await PredictionModel.aggregate([{ $match: { userId: new mongoose.Types.ObjectId(req.user!.id) } }, { $group: { _id: null, total: { $sum: 1 }, decided: { $sum: { $cond: [{ $in: ['$status', ['correct', 'incorrect']] }, 1, 0] } }, correct: { $sum: { $cond: [{ $eq: ['$status', 'correct'] }, 1, 0] } }, points: { $sum: '$points' } } }]);
  res.json({ user, stats: predictions[0] ?? { total: 0, decided: 0, correct: 0, points: 0 } });
}));
export default router;
