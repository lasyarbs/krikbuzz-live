import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must contain at least 32 characters'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  SIMULATOR_ENABLED: z.coerce.boolean().default(true),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(250).default(2500),
  AI_API_URL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Backend environment validation failed');
}
export const env = parsed.data;
