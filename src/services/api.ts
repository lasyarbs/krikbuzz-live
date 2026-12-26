import { io, type Socket } from "socket.io-client";
import { isAiCommentary } from "./aiCommentary";

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ??
  "http://localhost:4000/api";
const SOCKET_BASE =
  (import.meta.env.VITE_SOCKET_URL as string | undefined) ??
  API_BASE.replace(/\/api$/, "");
const TOKEN_KEY = "krikbuzz_token";
const SEQUENCE_KEY = "krikbuzz_last_sequence";
export type User = {
  id?: string;
  _id?: string;
  name: string;
  email: string;
  avatarUrl?: string;
  points?: number;
  correctPredictions?: number;
};
export type MatchSnapshot = {
  matchId: string;
  status: string;
  teams: Array<{ name: string; short: string }>;
  innings: Array<{
    battingTeam: string;
    runs: number;
    wickets: number;
    legalBalls: number;
    batters?: unknown[];
  }>;
  currentInnings: number;
  battingTeam: string;
  bowlingTeam: string;
  target?: number;
  lastSequence: number;
  venue?: string;
  competition?: string;
};
export type BallEvent = {
  matchId: string;
  sequence: number;
  innings: number;
  eventType: string;
  over: number;
  ball: number;
  runs: number;
  batterRuns?: number;
  extras: number;
  extraType?: string;
  wicket?: boolean;
  wicketType?: string;
  batter?: string;
  bowler?: string;
  commentary?: string;
};

export type AiCommentary = {
  matchId: string;
  sequence: number;
  commentary: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
  sessionStorage.removeItem(SEQUENCE_KEY);
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("content-type"))
    headers.set("content-type", "application/json");
  const token = getToken();
  if (token) headers.set("authorization", `Bearer ${token}`);
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(
      "Cannot reach Krikbuzz server. Check that the backend is running.",
      0,
    );
  }
  const payload = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!response.ok)
    throw new ApiError(
      typeof payload.error === "string"
        ? payload.error
        : `Request failed (${response.status})`,
      response.status,
    );
  return payload as T;
}
export async function register(name: string, email: string, password: string) {
  const result = await api<{ token: string; user: User }>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
  setToken(result.token);
  return result.user;
}
export async function login(email: string, password: string) {
  const result = await api<{ token: string; user: User }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  setToken(result.token);
  return result.user;
}
export async function profile() {
  return (await api<{ user: User }>("/auth/me")).user;
}
export function logout() {
  setToken(null);
}

let socket: Socket | null = null;
const chatHandlers = new Set<(message: Record<string, unknown>) => void>();
const aiCommentaryHandlers = new Set<(message: AiCommentary) => void>();
function storedSequence() {
  const value = Number(sessionStorage.getItem(`${SEQUENCE_KEY}:demo`) ?? 0);
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
function persistSequence(sequence: number) {
  sessionStorage.setItem(`${SEQUENCE_KEY}:demo`, String(sequence));
}
export function connectLive(
  onSnapshot: (snapshot: MatchSnapshot) => void,
  onBall: (event: BallEvent) => void,
  onScore: (score: Record<string, unknown>) => void,
  onAiCommentary?: (message: AiCommentary) => void,
) {
  socket?.disconnect();
  let lastSequence = storedSequence();
  let recovering = false;
  let recoveryRetry: ReturnType<typeof setTimeout> | undefined;
  const scheduleRecoveryRetry = () => {
    if (recoveryRetry) clearTimeout(recoveryRetry);
    recoveryRetry = setTimeout(() => {
      recoveryRetry = undefined;
      recover();
    }, 1_000);
  };
  const pending = new Map<number, Record<string, unknown>>();
  const drain = () => {
    while (pending.has(lastSequence + 1)) {
      const next = pending.get(lastSequence + 1)!;
      pending.delete(lastSequence + 1);
      onBall(next as unknown as BallEvent);
      lastSequence += 1;
      persistSequence(lastSequence);
    }
  };
  const recover = () => {
    if (!socket?.connected || recovering) return;
    recovering = true;
    socket.timeout(5_000).emit(
      "match:recover",
      { matchId: "demo", after: lastSequence, limit: 250 },
      (timeoutError: Error | null, result: {
        ok?: boolean;
        events?: Array<Record<string, unknown>>;
        lastSequence?: number;
        hasMore?: boolean;
      }) => {
        recovering = false;
        if (timeoutError || !result?.ok) {
          scheduleRecoveryRetry();
          return;
        }
        for (const event of result.events ?? []) {
          const sequence = Number(event.sequence);
          if (Number.isSafeInteger(sequence) && sequence > lastSequence) {
            pending.set(sequence, event);
          }
        }
        drain();
        if (result.hasMore) recover();
      },
    );
  };
  const accept = (raw: Record<string, unknown>) => {
    const sequence = Number(raw.sequence ?? 0);
    if (!Number.isSafeInteger(sequence) || sequence <= lastSequence) return;
    pending.set(sequence, raw);
    drain();
    if (sequence > lastSequence + 1) recover();
  };
  socket = io(SOCKET_BASE, {
    transports: ["websocket", "polling"],
    auth: getToken() ? { token: getToken() } : {},
  });
  socket.on("chat:approved", (message: Record<string, unknown>) => {
    for (const handler of chatHandlers) handler(message);
  });
  socket.on("connect", () =>
    socket?.timeout(5_000).emit(
      "match:join",
      { matchId: "demo", lastSequence },
      (timeoutError: Error | null, result: {
        ok?: boolean;
        match?: MatchSnapshot;
        events?: Array<Record<string, unknown>>;
      }) => {
        if (timeoutError || !result?.ok) {
          scheduleRecoveryRetry();
          return;
        }
        if (result.match) onSnapshot(result.match);
        for (const event of result.events ?? []) accept(event);
        recover();
      },
    ),
  );
  socket.on("match:snapshot", (data: { match?: MatchSnapshot }) => {
    if (data.match) onSnapshot(data.match);
  });
  socket.on("match:ball", accept);
  socket.on("match:event", accept);
  const aiHandler = (message: AiCommentary) => {
    if (isAiCommentary(message)) {
      for (const handler of aiCommentaryHandlers) handler(message);
      onAiCommentary?.(message);
    }
  };
  socket.on("match:ai-commentary", aiHandler);
  socket.on("match:score", onScore);
  return {
    socket,
    disconnect: () => {
      if (recoveryRetry) clearTimeout(recoveryRetry);
      recoveryRetry = undefined;
      socket?.disconnect();
      socket = null;
    },
  };
}
export function onAiCommentary(handler: (message: AiCommentary) => void) {
  aiCommentaryHandlers.add(handler);
  return () => {
    aiCommentaryHandlers.delete(handler);
  };
}

export function sendChat(message: string, matchId = "demo") {
  return new Promise<{ ok: boolean; error?: string; status?: string }>(
    (resolve) => {
      if (!socket?.connected) {
        resolve({ ok: false, error: "Live chat is not connected." });
        return;
      }
      socket.emit(
        "chat:send",
        { matchId, message },
        (result: { ok?: boolean; error?: string; status?: string }) =>
          resolve({
            ok: Boolean(result?.ok),
            error: result?.error,
            status: result?.status,
          }),
      );
    },
  );
}
export function onChatMessage(
  handler: (message: Record<string, unknown>) => void,
) {
  chatHandlers.add(handler);
  return () => {
    chatHandlers.delete(handler);
  };
}
