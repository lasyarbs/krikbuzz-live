import type { AiCommentary } from "./api";

export function isAiCommentary(value: unknown): value is AiCommentary {
  if (!value || typeof value !== "object") return false;
  const message = value as Partial<AiCommentary>;
  return (
    typeof message.matchId === "string" &&
    Number.isSafeInteger(message.sequence) &&
    Number(message.sequence) > 0 &&
    typeof message.commentary === "string" &&
    message.commentary.trim().length > 0
  );
}

