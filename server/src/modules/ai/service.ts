import { env } from '../../config/env.js';

export type MatchContext = { match: unknown; recentEvents: unknown[] };
export async function callGroundedModel(task: 'ask-match' | 'commentary' | 'moderation', input: Record<string, unknown>, context: MatchContext): Promise<string> {
  if (!env.AI_API_URL || !env.AI_API_KEY) throw new Error('AI provider is not configured');
  const response = await fetch(env.AI_API_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${env.AI_API_KEY}` },
    body: JSON.stringify({ task, input, context, instructions: 'Use only the supplied persisted match context. Never invent score, players, events or statistics. If the answer cannot be determined, say which information is unavailable. Return JSON: {"text":"..."}.' }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`AI provider HTTP ${response.status}`);
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== 'object') throw new Error('AI provider returned invalid JSON');
  const obj = payload as Record<string, unknown>;
  const text = typeof obj.text === 'string' ? obj.text : typeof obj.answer === 'string' ? obj.answer : undefined;
  if (!text?.trim()) throw new Error('AI provider response did not include text');
  return text.trim().slice(0, 4000);
}
