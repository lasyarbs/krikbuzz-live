import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MatchModel, BallEventModel, UserModel, PredictionModel, ChatMessageModel } from '../src/models/index.js';

vi.mock('../src/config/env.js', () => ({
  env: {
    NODE_ENV: 'test',
    PORT: 4000,
    MONGODB_URI: 'mongodb://unused.invalid/test',
    JWT_SECRET: 'isolated-phase10-test-secret-long-enough-32chars',
    CLIENT_ORIGIN: 'http://localhost:5173',
    SIMULATOR_ENABLED: false,
    SIMULATOR_INTERVAL_MS: 2500,
    AI_API_URL: undefined,
    AI_API_KEY: undefined,
  },
}));

let mongo: MongoMemoryServer;
let app: (typeof import('../src/app.js'))['createApp'] extends () => infer T ? T : never;
let createApp: typeof import('../src/app.js')['createApp'];
const password = 'strong-password-123';
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  ({ createApp } = await import('../src/app.js'));
  app = createApp();
}, 30_000);

beforeEach(async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
  vi.unstubAllGlobals();
});

async function register(name: string, email: string) {
  return request(app).post('/api/auth/register').send({ name, email, password });
}
async function seedScheduledMatch(matchId = 'phase10-match') {
  return MatchModel.create({
    matchId,
    teams: [{ name: 'Falcons', short: 'FAL' }, { name: 'Tigers', short: 'TIG' }],
    status: 'scheduled', currentInnings: 1, lastSequence: 0, oversLimit: 20,
    innings: [{ battingTeam: 'Falcons', bowlingTeam: 'Tigers', runs: 0, wickets: 0, legalBalls: 0, extras: 0 }],
  });
}

describe('Phase 10 isolated API integration', () => {
  it('registers, logs in, rejects invalid/duplicate credentials, and protects user endpoints', async () => {
    const created = await register('Test Fan', 'fan@example.test');
    expect(created.status).toBe(201);
    expect(created.body.token).toBeTruthy();
    expect(created.body.user.email).toBe('fan@example.test');
    expect(await UserModel.countDocuments()).toBe(1);

    const duplicate = await register('Test Fan', 'fan@example.test');
    expect(duplicate.status).toBe(409);
    const invalid = await request(app).post('/api/auth/login').send({ email: 'fan@example.test', password: 'wrong-password-123' });
    expect(invalid.status).toBe(401);
    const login = await request(app).post('/api/auth/login').send({ email: 'fan@example.test', password });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();

    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth('not-a-jwt'))).status).toBe(401);
    const expired = jwt.sign({}, 'isolated-phase10-test-secret-long-enough-32chars', { subject: created.body.user.id, issuer: 'krikbuzz-live', expiresIn: -1 });
    expect((await request(app).get('/api/auth/me').set(auth(expired))).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth(created.body.token))).status).toBe(200);
    // The API has no logout/revocation endpoint; client logout is token disposal.
    expect((await request(app).post('/api/auth/logout')).status).toBe(404);
  });

  it('serves persisted match details, scoreboard and ordered ball history', async () => {
    await seedScheduledMatch();
    await MatchModel.updateOne({ matchId: 'phase10-match' }, { $set: { status: 'live', lastSequence: 2, innings: [{ battingTeam: 'Falcons', bowlingTeam: 'Tigers', runs: 4, wickets: 1, legalBalls: 2, extras: 0 }] } });
    await BallEventModel.insertMany([
      { matchId: 'phase10-match', sequence: 1, innings: 1, eventType: 'ball', over: 0, ball: 1, runs: 4, extras: 0, batter: 'A' },
      { matchId: 'phase10-match', sequence: 2, innings: 1, eventType: 'ball', over: 0, ball: 2, runs: 0, extras: 0, wicket: true, batter: 'B' },
    ]);
    const details = await request(app).get('/api/matches/phase10-match');
    expect(details.status).toBe(200);
    expect(details.body.status).toBe('live');
    const scoreboard = await request(app).get('/api/matches/phase10-match/scoreboard');
    expect(scoreboard.body.innings[0]).toMatchObject({ runs: 4, wickets: 1, legalBalls: 2 });
    const balls = await request(app).get('/api/matches/phase10-match/balls?after=0&limit=10');
    expect(balls.body.events.map((event: { sequence: number }) => event.sequence)).toEqual([1, 2]);
    expect((await request(app).get('/api/matches/no-such-match')).status).toBe(404);
  });

  it('validates, persists, deduplicates, settles predictions and ranks multiple users consistently', async () => {
    await seedScheduledMatch();
    const one = await register('Fan One', 'one@example.test');
    const two = await register('Fan Two', 'two@example.test');
    expect((await request(app).post('/api/predictions').set(auth(one.body.token)).send({ matchId: 'phase10-match', type: 'winner', outcome: 'unknown' })).status).toBe(400);
    expect((await request(app).post('/api/predictions').send({ matchId: 'phase10-match', type: 'winner', outcome: 'Falcons' })).status).toBe(401);
    const p1 = await request(app).post('/api/predictions').set(auth(one.body.token)).send({ matchId: 'phase10-match', type: 'winner', outcome: 'FAL' });
    expect(p1.status).toBe(201);
    expect(p1.body.prediction.outcome).toBe('Falcons');
    expect((await request(app).post('/api/predictions').set(auth(one.body.token)).send({ matchId: 'phase10-match', type: 'winner', outcome: 'Falcons' })).status).toBe(409);
    expect((await request(app).post('/api/predictions').set(auth(two.body.token)).send({ matchId: 'phase10-match', type: 'winner', outcome: 'Tigers' })).status).toBe(201);
    expect((await request(app).get('/api/predictions/mine').set(auth(one.body.token))).body.predictions).toHaveLength(1);
    expect(await PredictionModel.countDocuments()).toBe(2);

    await MatchModel.updateOne({ matchId: 'phase10-match' }, { $set: { status: 'completed', innings: [
      { battingTeam: 'Falcons', bowlingTeam: 'Tigers', runs: 150, wickets: 7, legalBalls: 120, extras: 5 },
      { battingTeam: 'Tigers', bowlingTeam: 'Falcons', runs: 120, wickets: 10, legalBalls: 112, extras: 3 },
    ] } });
    const { settleMatchPredictions } = await import('../src/modules/predictions/settle.js');
    expect(await settleMatchPredictions('phase10-match')).toBe(2);
    const board = await request(app).get('/api/leaderboard');
    expect(board.status).toBe(200);
    expect(board.body.leaderboard.map((row: { name: string; points: number }) => [row.name, row.points])).toEqual([['Fan One', 10], ['Fan Two', 0]]);
    expect((await request(app).get('/api/leaderboard/me').set(auth(one.body.token))).body.stats.points).toBe(10);
    expect((await request(app).get('/api/leaderboard/me').set(auth(two.body.token))).body.stats.points).toBe(0);
  });

  it('requires auth for chat writes, validates/sanitizes, and persists pending moderation state', async () => {
    await seedScheduledMatch();
    const user = await register('Chat Fan', 'chat@example.test');
    expect((await request(app).post('/api/chat').send({ matchId: 'phase10-match', message: 'hello' })).status).toBe(401);
    expect((await request(app).post('/api/chat').set(auth(user.body.token)).send({ matchId: 'phase10-match', message: '   ' })).status).toBe(400);
    const response = await request(app).post('/api/chat').set(auth(user.body.token)).send({ matchId: 'phase10-match', message: '<b>Hello fans</b>' });
    expect(response.status).toBe(202);
    expect(response.body.message.message).toBe('Hello fans');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await ChatMessageModel.countDocuments()).toBe(1);
    expect((await ChatMessageModel.findOne()).toJSON()).toMatchObject({ message: 'Hello fans', moderationStatus: 'approved' });
    const visible = await request(app).get('/api/chat/phase10-match');
    expect(visible.body.messages).toHaveLength(1);
    expect(visible.body.messages[0].message).toBe('Hello fans');

    const blocked = await request(app).post('/api/chat').set(auth(user.body.token)).send({ matchId: 'phase10-match', message: 'kill yourself' });
    expect(blocked.status).toBe(202);
    await new Promise((resolve) => setTimeout(resolve, 50));
    const messages = await ChatMessageModel.find({}).sort({ createdAt: 1 }).lean();
    expect(messages.map((message) => message.moderationStatus)).toEqual(['approved', 'rejected']);
    expect((await request(app).get('/api/chat/phase10-match')).body.messages.map((message: { message: string }) => message.message)).toEqual(['Hello fans']);
  });

  it('retains users, match, balls, predictions, chat and leaderboard across app recreation', async () => {
    await seedScheduledMatch();
    const user = await register('Restart Fan', 'restart@example.test');
    const token = user.body.token as string;
    await BallEventModel.create({ matchId: 'phase10-match', sequence: 1, innings: 1, eventType: 'ball', over: 0, ball: 1, runs: 4, extras: 0, batter: 'A' });
    await request(app).post('/api/predictions').set(auth(token)).send({ matchId: 'phase10-match', type: 'winner', outcome: 'Falcons' }).expect(201);
    await request(app).post('/api/chat').set(auth(token)).send({ matchId: 'phase10-match', message: 'Still here after restart' }).expect(202);
    await new Promise((resolve) => setTimeout(resolve, 50));

    app = createApp(); // Simulate recreation of the HTTP application; keep only the disposable Mongo instance alive.
    expect((await request(app).get('/api/auth/me').set(auth(token))).body.user.email).toBe('restart@example.test');
    expect((await request(app).get('/api/matches/phase10-match')).body.matchId).toBe('phase10-match');
    expect((await request(app).get('/api/matches/phase10-match/balls')).body.events).toHaveLength(1);
    expect((await request(app).get('/api/predictions/mine?matchId=phase10-match').set(auth(token))).body.predictions).toHaveLength(1);
    expect((await request(app).get('/api/chat/phase10-match')).body.messages[0].message).toBe('Still here after restart');
    expect((await request(app).get('/api/leaderboard')).body.leaderboard[0].name).toBe('Restart Fan');
  });

  it('returns provider-unconfigured 503 before match lookup', async () => {
    const missingConfig = await request(app).post('/api/ask').send({ matchId: 'not-in-db', question: 'What is the score?' });
    expect(missingConfig.status).toBe(503);
    expect(missingConfig.body.error).toContain('no AI provider');
  });
});
