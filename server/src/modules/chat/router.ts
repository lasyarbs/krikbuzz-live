import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ChatMessageModel, MatchModel, UserModel } from '../../models/index.js';
import { asyncRoute, HttpError, requireAuth, validate } from '../../middleware/http.js';
import { moderateMessage } from './moderation.js';
const router = Router();
const writeLimit = rateLimit({ windowMs: 10_000, limit: 5, keyGenerator: (req) => (req as typeof req & { user?: { id: string } }).user?.id ?? req.ip ?? 'unknown', standardHeaders: true, legacyHeaders: false });
const bodySchema = z.object({ body: z.object({ matchId: z.string().min(1).max(80), message: z.string().trim().min(1).max(500) }), params: z.object({}), query: z.object({}) });
router.get('/:matchId', asyncRoute(async (req, res) => {
  const messages = await ChatMessageModel.find({ matchId: req.params.matchId, moderationStatus: 'approved' }).populate('userId', 'name avatarUrl').sort({ createdAt: -1 }).limit(100).lean();
  res.json({ messages: messages.reverse() });
}));
router.post('/', requireAuth, writeLimit, validate(bodySchema), asyncRoute(async (req, res) => {
  const { matchId, message } = req.body as z.infer<typeof bodySchema>['body'];
  if (!(await MatchModel.exists({ matchId }))) throw new HttpError(404, 'Match not found');
  const clean = message.replace(/<[^>]*>/g, '').trim();
  if (!clean) throw new HttpError(400, 'Message is empty');
  const [record, user] = await Promise.all([ChatMessageModel.create({ userId: req.user!.id, matchId, message: clean, moderationStatus: 'pending' }), UserModel.findById(req.user!.id).select('name avatarUrl')]);
  const io = req.app.get('io');
  void moderateMessage(record.id, matchId, clean, io).catch((error) => req.log?.error({ error, messageId: record.id }, 'chat moderation failed'));
  res.status(202).json({ message: { id: record.id, matchId, userId: req.user!.id, name: user?.name ?? 'Fan', message: clean, createdAt: record.createdAt, moderationStatus: 'pending' } });
}));
export default router;
