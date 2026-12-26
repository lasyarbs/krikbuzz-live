import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as clientIo, type Socket as ClientSocket } from 'socket.io-client';
import { MatchModel, BallEventModel } from '../src/models/index.js';
import { attachRealtime } from '../src/realtime/socket.js';

let mongo: MongoMemoryServer;
let httpServer: ReturnType<typeof createServer>;
let ioServer: ReturnType<typeof attachRealtime>;
let address: string;
const clients: ClientSocket[] = [];

function connectClient() {
  return new Promise<ClientSocket>((resolve, reject) => {
    const client = clientIo(address, { transports: ['websocket'], reconnection: false, timeout: 3000 });
    clients.push(client);
    client.once('connect', () => resolve(client));
    client.once('connect_error', reject);
  });
}

type JoinResponse = { ok: boolean; events: Array<{ sequence: number }>; lastSequence: number; error?: string };
function join(client: ClientSocket, lastSequence: number) {
  return new Promise<JoinResponse>((resolve, reject) => {
    client.timeout(5000).emit('match:join', { matchId: 'socket-test', lastSequence }, (error: Error | null, response: JoinResponse) => {
      if (error) reject(error); else if (!response?.ok) reject(new Error(response?.error ?? 'join failed')); else resolve(response);
    });
  });
}

function listen(client: ClientSocket) {
  const received: number[] = [];
  client.on('match:ball', (event: { sequence: number }) => received.push(event.sequence));
  client.on('match:event', (event: { sequence: number }) => received.push(event.sequence));
  return received;
}

async function waitFor(predicate: () => boolean, timeoutMs = 3000) {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting for socket delivery');
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await MatchModel.create({ matchId: 'socket-test', teams: [{ name: 'A', short: 'A' }, { name: 'B', short: 'B' }], status: 'live', currentInnings: 1, innings: [{ battingTeam: 'A', bowlingTeam: 'B', runs: 0, wickets: 0, legalBalls: 0, extras: 0 }], lastSequence: 252, oversLimit: 20 });
  await BallEventModel.insertMany(Array.from({ length: 252 }, (_, i) => ({ matchId: 'socket-test', sequence: i + 1, innings: 1, eventType: 'ball', over: Math.floor(i / 6), ball: (i % 6) + 1, runs: 0, extras: 0 })));
  httpServer = createServer();
  ioServer = attachRealtime(httpServer, { startSimulator: false });
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const bound = httpServer.address();
  if (!bound || typeof bound === 'string') throw new Error('Test socket server failed to bind');
  address = `http://127.0.0.1:${bound.port}`;
}, 30_000);

afterAll(async () => {
  for (const client of clients) client.disconnect();
  await new Promise<void>((resolve) => ioServer?.close(() => resolve()) ?? resolve());
  await mongoose.disconnect();
  await mongo?.stop();
});

describe('Socket.IO replay-to-live ordering', () => {
  it('reproduces two clients at 100/250, filters room history, and continues live in order', async () => {
    const a = await connectClient();
    const b = await connectClient();
    const receivedA = listen(a);
    const receivedB = listen(b);
    const [ackA, ackB] = await Promise.all([join(a, 100), join(b, 250)]);
    expect(ackA.events.map((e) => e.sequence)).toEqual(Array.from({ length: 152 }, (_, i) => i + 101));
    expect(ackB.events.map((e) => e.sequence)).toEqual([251, 252]);

    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(receivedA).toEqual([]);
    expect(receivedB).toEqual([]);

    await BallEventModel.insertMany([253, 254].map((sequence) => ({ matchId: 'socket-test', sequence, innings: 1, eventType: 'ball', over: 42, ball: sequence - 252, runs: 1, extras: 0 })));
    await MatchModel.updateOne({ matchId: 'socket-test' }, { $set: { lastSequence: 254 } });
    await waitFor(() => receivedA.length >= 2 && receivedB.length >= 2);
    expect(receivedA).toEqual([253, 254]);
    expect(receivedB).toEqual([253, 254]);
  });
});
