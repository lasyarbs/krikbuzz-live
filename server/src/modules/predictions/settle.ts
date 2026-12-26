import { MatchModel, PredictionModel, UserModel } from '../../models/index.js';
import { logger } from '../../utils/logger.js';

export async function settleMatchPredictions(matchId: string, io?: { to: (room: string) => { emit: (event: string, payload: unknown) => void } }) {
  const match = await MatchModel.findOne({ matchId, status: 'completed' }).lean();
  if (!match) return 0;
  const [first, second] = match.innings;
  const winner = first && second ? (second.runs > first.runs ? second.battingTeam : first.runs > second.runs ? first.battingTeam : 'Tie') : null;
  const pending = await PredictionModel.find({ matchId, status: 'pending' }).lean();
  let settled = 0;
  for (const p of pending) {
    let correct: boolean | undefined;
    if (p.type === 'winner' && winner) correct = String(p.outcome) === winner || String(p.outcome) === match.teams.find((t) => t.name === winner)?.short;
    if (p.type === 'total-runs' && second) correct = Number(p.outcome) === second.runs;
    if (p.type === 'custom' || p.type === 'player-of-match') continue;
    if (correct === undefined) continue;
    const points = correct ? (p.type === 'winner' ? 10 : 5) : 0;
    const updated = await PredictionModel.findOneAndUpdate({ _id: p._id, status: 'pending' }, { $set: { status: correct ? 'correct' : 'incorrect', points } }, { new: true });
    if (!updated) continue;
    await UserModel.updateOne({ _id: p.userId }, { $inc: { points, ...(correct ? { correctPredictions: 1 } : {}) } });
    settled += 1;
  }
  if (settled) io?.to(`match:${matchId}`).emit('prediction:settled', { matchId, settled, winner, finalScore: match.innings.map((i) => ({ team: i.battingTeam, runs: i.runs, wickets: i.wickets })) });
  logger.info({ matchId, settled, winner }, 'Match predictions settled');
  return settled;
}
