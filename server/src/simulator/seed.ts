import { MatchModel } from '../models/index.js';
import { logger } from '../utils/logger.js';

export async function ensureDemoMatch() {
  const match = await MatchModel.findOneAndUpdate(
    { matchId: 'demo' },
    { $setOnInsert: {
      matchId: 'demo',
      teams: [{ name: 'Mumbai Meteors', short: 'MUM' }, { name: 'Chennai Chargers', short: 'CHE' }],
      status: 'live', currentInnings: 1, battingTeam: 'Mumbai Meteors', bowlingTeam: 'Chennai Chargers',
      innings: [{ battingTeam: 'Mumbai Meteors', bowlingTeam: 'Chennai Chargers', runs: 0, wickets: 0, legalBalls: 0, extras: 0 }],
      lastSequence: 0, oversLimit: 20,
    } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  logger.info({ matchId: match.matchId, status: match.status, sequence: match.lastSequence }, 'Demo match ready');
}
