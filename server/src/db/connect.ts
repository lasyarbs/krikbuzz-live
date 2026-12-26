import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export async function connectDatabase(): Promise<void> {
  mongoose.set('strictQuery', true);
  mongoose.connection.on('disconnected', () => logger.error('MongoDB disconnected'));
  mongoose.connection.on('error', (error) => logger.error({ error }, 'MongoDB connection error'));
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000, retryWrites: true });
  logger.info({ database: mongoose.connection.name }, 'MongoDB connected');
}
