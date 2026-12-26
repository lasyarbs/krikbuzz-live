import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { BallEventModel, ChatMessageModel, MatchModel, UserModel } from '../models/index.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { createSimulator } from '../simulator/engine.js';
import { moderateMessage } from '../modules/chat/moderation.js';
import { settleMatchPredictions } from '../modules/predictions/settle.js';
import { callGroundedModel } from '../modules/ai/service.js';
import { MatchDelivery } from './delivery.js';

const roomName = (matchId: string) => `match:${matchId}`;
const joinSchema = z.object({ matchId: z.string().min(1).max(80), lastSequence: z.number().int().min(0).default(0) });
const catchupSchema = z.object({ matchId: z.string().min(1).max(80), after: z.number().int().min(0).default(0), limit: z.number().int().min(1).max(500).default(250) });

type MatchBallEvent = Record<string, unknown> & { matchId: string; sequence: number; eventType: string; commentary?: string };

export function attachRealtime(server: HttpServer, options: { startSimulator?: boolean } = {}) {
  const io = new Server(server, {
    cors: { origin: env.CLIENT_ORIGIN.split(',').map((item) => item.trim()), credentials: true },
    pingInterval: 25_000,
    pingTimeout: 20_000,
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60_000, skipMiddlewares: false },
  });
  const simulator = createSimulator('demo', env.SIMULATOR_INTERVAL_MS);
  const delivery = new MatchDelivery();
  const pollLocks = new Map<string, Promise<void>>();
  const matchLocks = new Map<string, Promise<void>>();

  const withMatchLock = async <T>(matchId: string, operation: () => Promise<T>): Promise<T> => {
    const previous = matchLocks.get(matchId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const queued = previous.then(() => gate);
    matchLocks.set(matchId, queued);
    await previous;
    try { return await operation(); }
    finally { release(); if (matchLocks.get(matchId) === queued) matchLocks.delete(matchId); }
  };

  const contiguousReplay = async (matchId: string, after: number, highWater: number) => {
    const collected: Array<Record<string, unknown>> = [];
    let cursor = after;
    while (cursor < highWater) {
      const page = await BallEventModel.find({ matchId, sequence: { $gt: cursor, $lte: highWater } }).sort({ sequence: 1 }).limit(500).lean();
      if (!page.length) throw new Error(`Persisted replay gap for ${matchId} after sequence ${cursor}`);
      for (const event of page) {
        const sequence = Number(event.sequence);
        if (sequence !== cursor + 1) throw new Error(`Persisted replay gap for ${matchId}: expected ${cursor + 1}, found ${sequence}`);
        collected.push(event as unknown as Record<string, unknown>);
        cursor = sequence;
      }
    }
    return collected;
  };

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string') return next();
    try {
      const payload = jwt.verify(token, env.JWT_SECRET) as { sub?: string };
      if (!payload.sub) return next(new Error('Invalid token'));
      socket.data.userId = payload.sub;
      next();
    } catch { next(new Error('Invalid or expired token')); }
  });

  async function recover(matchId: string, after: number, limit = 250) {
    const events = await BallEventModel.find({ matchId, sequence: { $gt: after } }).sort({ sequence: 1 }).limit(limit).lean();
    const match = await MatchModel.findOne({ matchId }).select('lastSequence').lean();
    return { events, lastSequence: events.at(-1)?.sequence ?? after, latestSequence: match?.lastSequence ?? after, hasMore: events.length === limit };
  }

  io.on('connection', (socket: Socket) => {
    socket.data.chatWindow = Date.now();
    socket.data.chatCount = 0;
    logger.info({ socketId: socket.id }, 'Socket connected');
    socket.on('match:join', async (payload: unknown, ack?: (response: unknown) => void) => {
      try {
        const input = joinSchema.parse(payload);
        await withMatchLock(input.matchId, async () => {
          let latest = await MatchModel.findOne({ matchId: input.matchId }).lean();
          if (!latest) { ack?.({ ok: false, error: 'Match not found' }); return; }
          delivery.beginJoin(socket.id, input.lastSequence);
          // Re-read the snapshot after the lock, then replay exactly through its persisted high-water.
          // The simulator commits the event and sequence in the same transaction.
          latest = await MatchModel.findOne({ matchId: input.matchId }).lean() ?? latest;
          const highWater = Number(latest.lastSequence ?? input.lastSequence);
          if (input.lastSequence > highWater) throw new Error(`Requested sequence ${input.lastSequence} is ahead of match sequence ${highWater}`);
          const events = await contiguousReplay(input.matchId, input.lastSequence, highWater);
          const acknowledgedSequence = events.length ? Number(events.at(-1)!.sequence) : input.lastSequence;
          const lastSequence = Number(latest.lastSequence ?? acknowledgedSequence);
          delivery.finishJoin(socket.id, acknowledgedSequence);
          await socket.join(roomName(input.matchId));
          ack?.({ ok: true, match: latest, events, lastSequence });
          socket.emit('match:snapshot', { match: latest, lastSequence });
        });
      } catch (error) { ack?.({ ok: false, error: error instanceof Error ? error.message : 'Invalid join request' }); }
    });

    socket.on('match:recover', async (payload: unknown, ack?: (response: unknown) => void) => {
      try {
        const input = catchupSchema.parse(payload);
        ack?.({ ok: true, ...(await recover(input.matchId, input.after, input.limit)) });
      } catch (error) { ack?.({ ok: false, error: error instanceof Error ? error.message : 'Invalid recovery request' }); }
    });

    socket.on('chat:send', async (payload: unknown, ack?: (response: unknown) => void) => {
      try {
        if (!socket.data.userId) { ack?.({ ok: false, error: 'Authentication required' }); return; }
        const now = Date.now();
        if (now - Number(socket.data.chatWindow ?? now) > 10_000) { socket.data.chatWindow = now; socket.data.chatCount = 0; }
        if (Number(socket.data.chatCount ?? 0) >= 5) { ack?.({ ok: false, error: 'Chat rate limit reached; wait a few seconds.' }); return; }
        const input = z.object({ matchId: z.string().min(1).max(80), message: z.string().trim().min(1).max(500) }).parse(payload);
        if (!(await MatchModel.exists({ matchId: input.matchId }))) { ack?.({ ok: false, error: 'Match not found' }); return; }
        const user = await UserModel.findById(socket.data.userId).select('name');
        if (!user) { ack?.({ ok: false, error: 'User not found' }); return; }
        socket.data.chatCount = Number(socket.data.chatCount ?? 0) + 1;
        const message = await ChatMessageModel.create({ matchId: input.matchId, userId: user._id, message: input.message.replace(/<[^>]*>/g, '').trim(), moderationStatus: 'pending' });
        void moderateMessage(message.id, input.matchId, message.message, io).catch((error) => logger.error({ error, messageId: message.id }, 'socket chat moderation failed'));
        ack?.({ ok: true, moderationStatus: 'pending', message: { id: message.id, matchId: input.matchId, userId: user.id, name: user.name, message: message.message, createdAt: message.createdAt } });
      } catch (error) { ack?.({ ok: false, error: error instanceof Error ? error.message : 'Unable to send message' }); }
    });

    socket.on('disconnect', (reason) => {
      delivery.removeClient(socket.id);
      logger.info({ socketId: socket.id, reason }, 'Socket disconnected');
    });
  });

  if (options.startSimulator ?? env.SIMULATOR_ENABLED) simulator.start();

  const pollMatch = async (matchId: string) => {
    const previous = pollLocks.get(matchId) ?? Promise.resolve();
    const current = previous.then(() => withMatchLock(matchId, async () => {
      const room = roomName(matchId);
      const members = await io.in(room).fetchSockets();
      if (!members.length) return;
      const match = await MatchModel.findOne({ matchId }).select('lastSequence status currentInnings innings target').lean();
      if (!match) return;
      const delivered: Array<{ socket: Socket; event: MatchBallEvent }> = [];
      for (const member of members) {
        const cursor = delivery.lastSequence(member.id) ?? 0;
        const events = await BallEventModel.find({ matchId, sequence: { $gt: cursor, $lte: match.lastSequence } }).sort({ sequence: 1 }).limit(500).lean();
        for (const event of events) {
          const sequenced = event as unknown as MatchBallEvent;
          const ready = delivery.accept(member.id, sequenced);
          for (const item of ready) {
            member.emit(item.eventType === 'ball' ? 'match:ball' : 'match:event', item);
            delivered.push({ socket: member as unknown as Socket, event: item as MatchBallEvent });
          }
        }
      }
      const events = [...new Map(delivered.map(({ event }) => [`${event.matchId}:${event.sequence}`, event])).values()];
      if (events.length) {
        const recipients = [...new Map(delivered.map(({ socket }) => [socket.id, socket])).values()];
        for (const recipient of recipients) recipient.emit('match:score', { matchId, status: match.status, currentInnings: match.currentInnings, innings: match.innings, target: match.target, lastSequence: delivery.lastSequence(recipient.id) ?? 0 });
        const balls = events.filter((event) => event.eventType === 'ball' && event.commentary);
        for (const event of balls) {
          void callGroundedModel('commentary', { event: { sequence: event.sequence, innings: event.innings, over: event.over, ball: event.ball, runs: event.runs, extras: event.extras, extraType: event.extraType, wicket: event.wicket, wicketType: event.wicketType } }, { match: { matchId, status: match.status, currentInnings: match.currentInnings, innings: match.innings, target: match.target, lastSequence: match.lastSequence }, recentEvents: [event] })
            .then((commentary) => io.to(room).emit('match:ai-commentary', { matchId, sequence: event.sequence, commentary }))
            .catch((error) => logger.debug({ error, sequence: event.sequence }, 'AI commentary unavailable; factual commentary retained'));
        }
        if (match.status === 'completed') void settleMatchPredictions(matchId, io).catch((error) => logger.error({ error, matchId }, 'prediction settlement failed'));
      }
    }));
    pollLocks.set(matchId, current.catch((error) => { logger.error({ error, matchId }, 'Socket event broadcast poll failed'); }));
    await pollLocks.get(matchId);
  };

  const broadcaster = setInterval(async () => {
    try {
      const matchIds = new Set<string>();
      for (const [room] of io.sockets.adapter.rooms) if (room.startsWith('match:')) matchIds.add(room.slice('match:'.length));
      await Promise.all([...matchIds].map((matchId) => pollMatch(matchId)));
    } catch (error) { logger.error({ error }, 'Socket event broadcast poll failed'); }
  }, 200);
  broadcaster.unref();
  io.on('close', () => { simulator.stop(); clearInterval(broadcaster); });
  return io;
}
