import { BallEventModel, ChatMessageModel, MatchModel } from '../../models/index.js';
import { callGroundedModel } from '../ai/service.js';
import { logger } from '../../utils/logger.js';

// Keep this deliberately small and conservative: provider moderation augments,
// but never replaces, the deterministic high-confidence safety check.
const blocked = /\b(?:kys|kill yourself|racial slur)\b/i;
type IoLike = { to: (room: string) => { emit: (event: string, payload: unknown) => void } };

export async function moderateMessage(messageId: string, matchId: string, text: string, io?: IoLike) {
  let approved = !blocked.test(text);
  if (approved) {
    try {
      const match = await MatchModel.findOne({ matchId }).lean();
      const recentEvents = await BallEventModel.find({ matchId }).sort({ sequence: -1 }).limit(6).lean();
      if (match) {
        const decision = await callGroundedModel('moderation', { message: text }, {
          match: { matchId, status: match.status, sequence: match.lastSequence },
          recentEvents,
        });
        approved = !/\b(reject|unsafe|disallow)\b/i.test(decision);
      }
    } catch (error) {
      // Fail open for ordinary content when the provider is unavailable, while
      // preserving the local high-confidence blocklist and keeping chat usable.
      logger.warn({ error, messageId }, 'AI moderation unavailable; deterministic filter applied');
    }
  }

  const status = approved ? 'approved' : 'rejected';
  try {
    const updated = await ChatMessageModel.findByIdAndUpdate(
      messageId,
      { moderationStatus: status },
      { new: true },
    ).populate('userId', 'name avatarUrl').lean();
    if (!updated || !approved) return { status };

    const user = updated.userId as unknown as { _id: unknown; name: string; avatarUrl?: string };
    const outgoing = {
      id: String(updated._id),
      matchId: updated.matchId,
      userId: String(user._id),
      name: user.name,
      avatarUrl: user.avatarUrl,
      message: updated.message,
      createdAt: updated.createdAt,
      moderationStatus: status,
    };
    io?.to(`match:${matchId}`).emit('chat:message', outgoing);
    return { status, message: outgoing };
  } catch (error) {
    logger.error({ error, messageId }, 'Unable to persist chat moderation result');
    throw error;
  }
}
