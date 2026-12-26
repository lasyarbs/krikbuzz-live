import { randomInt } from 'node:crypto';
import mongoose from 'mongoose';
import { BallEventModel, MatchModel } from '../models/index.js';
import { logger } from '../utils/logger.js';

export type Outcome = { batterRuns: number; totalRuns: number; extras: number; extraType: 'none' | 'wide' | 'no-ball' | 'bye' | 'leg-bye'; wicket: boolean; wicketType?: string; commentary: string };
export function applyOutcome(state: { runs: number; wickets: number; legalBalls: number; extras: number }, outcome: Outcome) {
  const legalBall = outcome.extraType !== 'wide' && outcome.extraType !== 'no-ball';
  return {
    runs: state.runs + outcome.totalRuns,
    wickets: state.wickets + Number(outcome.wicket),
    legalBalls: state.legalBalls + Number(legalBall),
    extras: state.extras + outcome.extras,
    batterRuns: outcome.batterRuns,
    legalBall,
  };
}
export type RandomSource = () => number;
const random: RandomSource = () => randomInt(0, 10_000) / 10_000;

export function selectOutcome(rng: RandomSource = random): Outcome {
  const n = rng();
  if (n < 0.035) return { batterRuns: 0, totalRuns: 1, extras: 1, extraType: 'wide', wicket: false, commentary: 'Wide down the leg side. One extra.' };
  if (n < 0.055) return { batterRuns: 0, totalRuns: 1, extras: 1, extraType: 'no-ball', wicket: false, commentary: 'No-ball called. One extra.' };
  if (n < 0.075) return { batterRuns: 0, totalRuns: 1, extras: 1, extraType: 'bye', wicket: false, commentary: 'A bye is taken.' };
  if (n < 0.095) return { batterRuns: 0, totalRuns: 1, extras: 1, extraType: 'leg-bye', wicket: false, commentary: 'Leg-bye, they get one.' };
  if (n < 0.135) return { batterRuns: 0, totalRuns: 0, extras: 0, extraType: 'none', wicket: true, wicketType: 'caught', commentary: 'OUT! The batter picks out a fielder.' };
  if (n < 0.28) return { batterRuns: 0, totalRuns: 0, extras: 0, extraType: 'none', wicket: false, commentary: 'Dot ball. Good delivery.' };
  if (n < 0.56) return { batterRuns: 1, totalRuns: 1, extras: 0, extraType: 'none', wicket: false, commentary: 'Worked into the gap for a single.' };
  if (n < 0.70) return { batterRuns: 2, totalRuns: 2, extras: 0, extraType: 'none', wicket: false, commentary: 'Good running, they come back for two.' };
  if (n < 0.77) return { batterRuns: 3, totalRuns: 3, extras: 0, extraType: 'none', wicket: false, commentary: 'Excellent running, three taken.' };
  if (n < 0.92) return { batterRuns: 4, totalRuns: 4, extras: 0, extraType: 'none', wicket: false, commentary: 'FOUR! Finds the boundary.' };
  return { batterRuns: 6, totalRuns: 6, extras: 0, extraType: 'none', wicket: false, commentary: 'SIX! Launched over the rope.' };
}

/** One persisted sequence stream includes both deliveries and innings transitions. */
export async function playNextBall(matchId = 'demo', rng: RandomSource = random) {
  const session = await mongoose.startSession();
  const result: { persisted: Record<string, unknown> | null } = { persisted: null };
  try {
    await session.withTransaction(async () => {
      const match = await MatchModel.findOne({ matchId, status: { $in: ['live', 'innings-break'] } }).session(session);
      if (!match) return;
      if (match.status === 'innings-break') {
        const sequence = match.lastSequence + 1;
        if (match.currentInnings >= 2) {
          match.status = 'completed';
          match.lastSequence = sequence;
          await match.save({ session });
          const [created] = await BallEventModel.create([{
            matchId, sequence, innings: match.currentInnings, eventType: 'innings-change', over: 0, ball: 0,
            runs: 0, extras: 0, commentary: 'Match complete.',
          }], { session });
          if (!created) throw new Error('Failed to persist completion event');
          result.persisted = created.toObject() as unknown as Record<string, unknown>;
          return;
        }
        const firstInningsRuns = match.innings[0]?.runs ?? 0;
        const nextBatting = match.bowlingTeam;
        const nextBowling = match.battingTeam;
        match.currentInnings = 2;
        match.target = firstInningsRuns + 1;
        match.battingTeam = nextBatting;
        match.bowlingTeam = nextBowling;
        match.innings.push({ battingTeam: nextBatting, bowlingTeam: nextBowling, runs: 0, wickets: 0, legalBalls: 0, extras: 0 });
        match.status = 'live';
        match.lastSequence = sequence;
        const [created] = await BallEventModel.create([{
          matchId, sequence, innings: 2, eventType: 'innings-change', over: 0, ball: 0,
          runs: 0, extras: 0, commentary: `Innings break. Target: ${match.target}.`,
        }], { session });
        await match.save({ session });
        if (!created) throw new Error('Failed to persist innings-change event');
        result.persisted = created.toObject() as unknown as Record<string, unknown>;
        return;
      }

      const current = match.innings[match.currentInnings - 1];
      if (!current) return;
      const outcome = selectOutcome(rng);
      const sequence = match.lastSequence + 1;
      const legalBall = outcome.extraType !== 'wide' && outcome.extraType !== 'no-ball';
      const event = {
        matchId, sequence, innings: match.currentInnings, eventType: 'ball',
        over: Math.floor(current.legalBalls / 6), ball: (current.legalBalls % 6) + 1,
        runs: outcome.totalRuns, batterRuns: outcome.batterRuns, extras: outcome.extras, extraType: outcome.extraType,
        wicket: outcome.wicket, wicketType: outcome.wicketType, batter: 'Batter', bowler: 'Bowler', commentary: outcome.commentary,
      };
      current.runs += outcome.totalRuns;
      current.extras += outcome.extras;
      if (outcome.wicket) current.wickets += 1;
      if (legalBall) current.legalBalls += 1;
      match.lastSequence = sequence;
      const target = match.target ?? undefined;
      if (current.wickets >= 10 || current.legalBalls >= match.oversLimit * 6 || (match.currentInnings === 2 && target !== undefined && current.runs >= target)) {
        match.status = match.currentInnings === 1 ? 'innings-break' : 'completed';
      }
      const updated = await MatchModel.findOneAndUpdate(
        { _id: match._id, lastSequence: sequence - 1 },
        { $set: { innings: match.innings, lastSequence: sequence, status: match.status, currentInnings: match.currentInnings, battingTeam: match.battingTeam, bowlingTeam: match.bowlingTeam, target: match.target } },
        { new: true, session, runValidators: true },
      );
      if (!updated) throw new Error('Concurrent simulator tick detected; transaction aborted');
      const [created] = await BallEventModel.create([event], { session });
      if (!created) throw new Error('Failed to persist ball event');
      result.persisted = created.toObject() as unknown as Record<string, unknown>;
    });
  } finally { await session.endSession(); }
  const persisted = result.persisted;
  if (persisted) logger.debug({ matchId, sequence: persisted['sequence'] }, 'Match event persisted');
  return persisted;
}

export function createSimulator(matchId = 'demo', intervalMs = 2500, rng: RandomSource = random) {
  let timer: NodeJS.Timeout | undefined;
  let busy = false;
  return {
    start() {
      if (timer) return;
      timer = setInterval(async () => {
        if (busy) return;
        busy = true;
        try { await playNextBall(matchId, rng); } catch (error) { logger.error({ error, matchId }, 'Simulator tick failed'); }
        finally { busy = false; }
      }, intervalMs);
      timer.unref();
      logger.info({ matchId, intervalMs }, 'Shared simulator started');
    },
    stop() { if (timer) clearInterval(timer); timer = undefined; },
  };
}
