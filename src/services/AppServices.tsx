import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ApiError,
  api,
  connectLive,
  getToken,
  login,
  logout,
  profile,
  register,
  type AiCommentary,
  type BallEvent,
  type MatchSnapshot,
  type User,
} from "./api";
import { fetchBallHistory, mergeBallEvents } from "./ballHistory";
import "../auth-modal.css";

type Services = {
  user: User | null;
  authLoading: boolean;
  authError: string;
  match: MatchSnapshot | null;
  matchLoading: boolean;
  matchError: string;
  events: BallEvent[];
  eventsLoading: boolean;
  eventsError: string;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => void;
  refreshMatch: () => Promise<void>;
};
const Context = createContext<Services | null>(null);
export const useServices = () => {
  const value = useContext(Context);
  if (!value) throw new Error("AppServices provider is missing");
  return value;
};

export function AppServices({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(Boolean(getToken()));
  const [authError, setAuthError] = useState("");
  const [match, setMatch] = useState<MatchSnapshot | null>(null);
  const [matchLoading, setMatchLoading] = useState(true);
  const [matchError, setMatchError] = useState("");
  const [events, setEvents] = useState<BallEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");
  const refreshMatch = async () => {
    try {
      const result = await api<MatchSnapshot>("/matches/demo");
      setMatch(result);
      setMatchError("");
    } catch (error) {
      setMatchError(
        error instanceof Error ? error.message : "Match unavailable",
      );
    } finally {
      setMatchLoading(false);
    }
  };
  useEffect(() => {
    let alive = true;
    if (getToken())
      profile()
        .then((value) => {
          if (alive) setUser(value);
        })
        .catch(() => {
          if (alive) {
            logout();
            setUser(null);
          }
        })
        .finally(() => {
          if (alive) setAuthLoading(false);
        });
    else setAuthLoading(false);
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    let alive = true;
    void refreshMatch();
    void fetchBallHistory((path) => api(path), "demo")
      .then((history) => {
        if (alive) setEvents((current) => mergeBallEvents(history, current));
      })
      .catch((error) => {
        if (alive) setEventsError(error instanceof Error ? error.message : "Ball history unavailable");
      })
      .finally(() => {
        if (alive) setEventsLoading(false);
      });
    const live = connectLive(
      (snapshot) => {
        setMatch(snapshot);
        setMatchLoading(false);
        setMatchError("");
      },
      (event) => {
        setEvents((current) => mergeBallEvents(current, [event]));
      },
      (score) => {
        setMatch((current) =>
          current ? ({ ...current, ...score } as MatchSnapshot) : current,
        );
      },
      (message: AiCommentary) => {
        if (message.matchId !== "demo") return;
        setEvents((current) => current.map((event) =>
          event.sequence === message.sequence
            ? { ...event, commentary: message.commentary }
            : event,
        ));
      },
    );
    return () => {
      alive = false;
      live.disconnect();
    };
  }, []);
  const value = useMemo<Services>(
    () => ({
      user,
      authLoading,
      authError,
      match,
      matchLoading,
      matchError,
      events,
      eventsLoading,
      eventsError,
      signIn: async (email, password) => {
        setAuthError("");
        try {
          const next = await login(email, password);
          setUser(next);
        } catch (error) {
          const message =
            error instanceof ApiError ? error.message : "Unable to sign in";
          setAuthError(message);
          throw error;
        }
      },
      signUp: async (name, email, password) => {
        setAuthError("");
        try {
          const next = await register(name, email, password);
          setUser(next);
        } catch (error) {
          const message =
            error instanceof ApiError ? error.message : "Unable to register";
          setAuthError(message);
          throw error;
        }
      },
      signOut: () => {
        logout();
        setUser(null);
      },
      refreshMatch,
    }),
    [user, authLoading, authError, match, matchLoading, matchError, events, eventsLoading, eventsError],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function AuthDialog({ onClose }: { onClose: () => void }) {
  const { signIn, signUp, authError } = useServices();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        await signIn(email, password);
      } else {
        await signUp(name, email, password);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : authError);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-overlay" role="presentation" onClick={onClose}>
      <form
        className="auth-dialog"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="auth-close" onClick={onClose}>
          ×
        </button>
        <span className="section-kicker">KRICKBUZZ LIVE</span>
        <h2>{mode === "login" ? "Welcome back" : "Join the fan league"}</h2>
        <p>
          {mode === "login"
            ? "Sign in to predictions, chat and your profile."
            : "Create an account to join predictions and fan chat."}
        </p>
        {mode === "register" && (
          <label>
            Name
            <input
              required
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
        </label>
        <label>
          Password
          <input
            type="password"
            required
            minLength={10}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
          />
        </label>
        {(error || authError) && (
          <div className="auth-error">{error || authError}</div>
        )}
        <button className="primary-button" disabled={busy}>
          {busy
            ? "Please wait…"
            : mode === "login"
              ? "Sign in"
              : "Create account"}
        </button>
        <button
          type="button"
          className="auth-switch"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
          }}
        >
          {mode === "login"
            ? "New here? Create an account"
            : "Already registered? Sign in"}
        </button>
      </form>
    </div>
  );
}
