import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, onChatMessage, sendChat } from "./services/api";
import { AppServices, AuthDialog, useServices } from "./services/AppServices";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  ChevronDown,
  CircleHelp,
  Clock3,
  Flame,
  Gauge,
  Menu,
  MessageCircle,
  Radio,
  Send,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import type { BallEvent } from "./services/api";
const suggestions = [
  "What does the match need next?",
  "Summarise the latest persisted over",
  "What is the current score?",
];
import "./App.css";

type IconType = typeof Activity;
const navItems: { label: string; path: string; icon: IconType }[] = [
  { label: "Match centre", path: "/", icon: Activity },
  { label: "Commentary", path: "/commentary", icon: Radio },
  { label: "Scorecard", path: "/scorecard", icon: Clock3 },
  { label: "Predictions", path: "/predictions", icon: Gauge },
  { label: "Leaderboard", path: "/leaderboard", icon: Trophy },
  { label: "Fan chat", path: "/chat", icon: MessageCircle },
  { label: "Ask the match", path: "/ask", icon: Sparkles },
];

function Brand() {
  return (
    <NavLink to="/" className="brand">
      <span className="brand-mark">
        <Activity size={19} strokeWidth={3} />
      </span>
      <span className="brand-name">
        krik<span>buzz</span>
        <small>LIVE</small>
      </span>
    </NavLink>
  );
}
function Shell({ children }: { children: ReactNode }) {
  const { user, signOut, match: snapshot } = useServices();
  const [authOpen, setAuthOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const current =
    navItems.find((item) => item.path === location.pathname)?.label ??
    "Match centre";
  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <Brand />
          <button
            className="icon-button mobile-close"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
        <div className="side-label">MATCH DAY</div>
        <div className="mini-match">
          <div className="mini-live">
            <i /> {snapshot?.status?.toUpperCase() ?? "MATCH STATE UNAVAILABLE"}
          </div>
          <div className="mini-teams">
            <span>🇮🇳</span>
            <div>
              <b>{snapshot?.innings?.[0]?.battingTeam ?? "TEAM 1"}</b>
              <small>
                {snapshot?.innings?.[0]
                  ? `${snapshot.innings[0].runs}/${snapshot.innings[0].wickets}`
                  : "—"}
              </small>
            </div>
            <em>v</em>
            <span>🇦🇺</span>
            <div>
              <b>
                {snapshot?.innings?.[1]?.battingTeam ??
                  (snapshot?.innings?.[0] ? "TEAM 2" : "—")}
              </b>
              <small>
                {snapshot?.innings?.[1]
                  ? `${snapshot.innings[1].runs}/${snapshot.innings[1].wickets}`
                  : "—"}
              </small>
            </div>
          </div>
          <div className="mini-chase">
            {snapshot?.target != null
              ? `Target ${snapshot.target}`
              : "Persisted match snapshot"}
          </div>
        </div>
        <div className="side-label nav-caption">YOUR ARENA</div>
        <nav className="side-nav">
          {navItems.map(({ label, path, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/"}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `side-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={17} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-bottom">
          <div className="season-card">
            <div className="season-icon">
              <Trophy size={16} />
            </div>
            <div>
              <b>{snapshot?.competition ?? "Krikbuzz Live"}</b>
              <span>{snapshot?.venue ?? "Persisted match centre"}</span>
            </div>
            <ArrowRight size={15} />
          </div>
          <div className="profile-row">
            <div className="avatar avatar-lime">
              {(user?.name?.[0] ?? "Y").toUpperCase()}
            </div>
            <div className="profile-text">
              <b>{user?.name ?? "Guest fan"}</b>
              <span>
                {user ? `${user.points ?? 0} pts` : "Sign in to play"}
              </span>
            </div>
            {user ? (
              <button className="auth-switch" onClick={signOut}>
                Sign out
              </button>
            ) : (
              <button className="auth-switch" onClick={() => setAuthOpen(true)}>
                Sign in
              </button>
            )}
          </div>
        </div>
      </aside>
      {menuOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <main className="main-area">
        <header className="topbar">
          <button
            className="icon-button menu-toggle"
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
          >
            <Menu size={20} />
          </button>
          <div className="breadcrumb">
            Match day <span>/</span> <b>{current}</b>
          </div>
          <div className="top-actions">
            <span className="connection">
              <i /> Live updates
            </span>
            <button
              className="icon-button notification-button"
              aria-label="Notifications"
            >
              <Bell size={18} />
              <i />
            </button>
            {user ? (
              <button className="top-avatar" onClick={signOut} title="Sign out">
                {user.name[0]?.toUpperCase()}
              </button>
            ) : (
              <button
                className="outline-button"
                onClick={() => setAuthOpen(true)}
              >
                Sign in
              </button>
            )}
          </div>
        </header>
        <div className="page-wrap">{children}</div>
        {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} />}
        <footer className="footer">
          <span>© 2026 Krikbuzz Live</span>
          <span>
            Made for the love of the game{" "}
            <span className="footer-heart">♥</span>
          </span>
        </footer>
      </main>
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
function LiveBadge() {
  const { match: snapshot } = useServices();
  return (
    <span className="live-badge">
      <i /> {snapshot?.status?.toUpperCase() ?? "UNAVAILABLE"}
    </span>
  );
}
function TeamBadge({
  flag,
  name,
  short,
  color,
}: {
  flag: string;
  name: string;
  short: string;
  color: string;
}) {
  return (
    <div className="team-badge">
      <span className={`team-flag ${color}`}>{flag}</span>
      <div>
        <b>{name}</b>
        <small>{short}</small>
      </div>
    </div>
  );
}

function LiveMiniScore() {
  const { match: snapshot, matchLoading, matchError } = useServices();
  if (matchLoading)
    return <div className="empty-state">Loading live score…</div>;
  if (!snapshot)
    return (
      <div className="empty-state">
        {matchError || "Match data unavailable."}
      </div>
    );
  const innings = snapshot.innings ?? [];
  const current =
    innings[snapshot.currentInnings] ?? innings[innings.length - 1];
  const target = snapshot.target;
  const need =
    target != null && current ? Math.max(0, target - current.runs) : null;
  const overs = current
    ? `${Math.floor(current.legalBalls / 6)}.${current.legalBalls % 6}`
    : "—";
  return (
    <>
      <div className="chat-score">
        <span>🏏</span>
        <b>{current ? `${current.runs}/${current.wickets}` : "—"}</b>
        <small>{overs} ov</small>
      </div>
      <div className="chat-chase">
        {need == null
          ? "Target information unavailable"
          : `${need} runs required`}{" "}
        · {snapshot.status}
      </div>
    </>
  );
}
function ScorePanel({ compact = false }: { compact?: boolean }) {
  const { match: snapshot, matchLoading, matchError } = useServices();
  if (matchLoading)
    return (
      <div className="card-panel empty-state">
        Loading persisted match state…
      </div>
    );
  if (!snapshot)
    return (
      <div className="card-panel auth-error">
        {matchError || "Match data unavailable."}
      </div>
    );
  const innings = snapshot.innings ?? [];
  const current =
    innings[snapshot.currentInnings] ?? innings[innings.length - 1];
  const target = snapshot.target;
  const need =
    target != null && current ? Math.max(0, target - current.runs) : null;
  const overs = (entry: typeof current) =>
    entry ? `${Math.floor(entry.legalBalls / 6)}.${entry.legalBalls % 6}` : "—";
  return (
    <section className={`score-panel ${compact ? "score-panel-compact" : ""}`}>
      <div className="score-panel-glow" />
      <div className="score-topline">
        <div className="series">
          <span className="series-icon">
            <Trophy size={14} />
          </span>
          <span>{snapshot.competition ?? "Krikbuzz Live · Match demo"}</span>
        </div>
        <LiveBadge />
      </div>
      <div className="score-main">
        <div className="score-teams">
          {innings.map((entry, index) => (
            <div
              className="score-team-line"
              key={`${entry.battingTeam}-${index}`}
            >
              <TeamBadge
                name={entry.battingTeam}
                short={entry.battingTeam.slice(0, 3).toUpperCase()}
                flag="🏏"
                color="lime"
              />
              <div
                className={`team-score ${index < innings.length - 1 ? "previous" : ""}`}
              >
                <strong>
                  {entry.runs}/{entry.wickets}
                </strong>
                <span>({overs(entry)} ov)</span>
              </div>
            </div>
          ))}
        </div>
        <div className="score-divider">
          <span>{snapshot.status.toUpperCase()}</span>
        </div>
        <div className="chase-box">
          <div className="chase-mark">
            <Flame size={18} />
          </div>
          <div>
            <span>{target == null ? "MATCH STATUS" : "RUNS REQUIRED"}</span>
            <b>{need == null ? snapshot.status : need}</b>
          </div>
          <div className="win-chip">
            <span>CURRENT INNINGS</span>
            <b>{snapshot.currentInnings + 1}</b>
          </div>
        </div>
      </div>
      <div className="score-bottom">
        <span>
          <span className="ground-pin">⌖</span>
          {snapshot.venue ?? "Venue unavailable"}
        </span>
        <span>
          Target <b>{target ?? "—"}</b>
        </span>
        <span>
          CRR{" "}
          <b>
            {current && current.legalBalls
              ? (current.runs / (current.legalBalls / 6)).toFixed(2)
              : "—"}
          </b>
        </span>
        <span>
          RRR{" "}
          <b>
            {need != null &&
            current &&
            target != null &&
            current.legalBalls < 120
              ? (need / ((120 - current.legalBalls) / 6)).toFixed(2)
              : "—"}
          </b>
        </span>
      </div>
    </section>
  );
}
function BallChip({ event }: { event: BallEvent }) {
  const result = event.wicket
    ? "W"
    : event.runs === 0
      ? "·"
      : String(event.runs);
  const kind = event.wicket
    ? "wicket"
    : event.runs >= 4
      ? "boundary"
      : event.runs === 0
        ? "dot"
        : "run";
  return <span className={`ball-chip ball-${kind}`}>{result}</span>;
}
function EventLabel({ event }: { event: BallEvent }) {
  return `${event.over}.${event.ball}`;
}
function RecentBalls() {
  const { events } = useServices();
  const balls = events
    .filter((event) => event.eventType === "ball")
    .slice(-6)
    .reverse();
  return (
    <div className="recent-balls">
      <div className="recent-label">
        RECENT DELIVERIES <span>persisted event sequence</span>
      </div>
      <div className="balls-row">
        {balls.map((event) => (
          <BallChip key={event.sequence} event={event} />
        ))}
      </div>
      <span className="over-score">
        {balls.length ? `seq ${balls[0]?.sequence}` : "No deliveries yet"}
      </span>
    </div>
  );
}
function StatCard({
  label,
  value,
  detail,
  trend,
}: {
  label: string;
  value: string;
  detail: string;
  trend?: "up" | "down";
}) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <b>{value}</b>
      <small className={trend === "up" ? "trend-up" : ""}>
        {trend &&
          (trend === "up" ? (
            <ArrowUpRight size={13} />
          ) : (
            <ArrowDownRight size={13} />
          ))}
        {detail}
      </small>
    </div>
  );
}
function BattingNow() {
  const { match: snapshot } = useServices();
  const innings = snapshot?.innings ?? [];
  const current = innings[snapshot?.currentInnings ?? innings.length - 1];
  return (
    <section className="card-panel batting-card">
      <div className="section-head">
        <div>
          <span className="section-kicker">PERSISTED INNINGS</span>
          <h2>{current?.battingTeam ?? "Score summary"}</h2>
        </div>
        <NavLink className="text-action" to="/scorecard">
          Full scorecard <ArrowRight size={14} />
        </NavLink>
      </div>
      {current ? (
        <div className="innings-summary">
          <span>
            <b>
              {current.runs}/{current.wickets}
            </b>{" "}
            ({Math.floor(current.legalBalls / 6)}.{current.legalBalls % 6}{" "}
            overs)
          </span>
          <span>
            Individual batter/bowler figures are not stored by this backend.
          </span>
        </div>
      ) : (
        <div className="empty-state">
          Persisted innings data is unavailable.
        </div>
      )}
    </section>
  );
}
function CommentaryPeek() {
  const { events } = useServices();
  const balls = events
    .filter((event) => event.eventType === "ball")
    .slice(-3)
    .reverse();
  return (
    <section className="card-panel commentary-peek">
      <div className="section-head">
        <div>
          <span className="section-kicker">THE ACTION</span>
          <h2>Ball-by-ball</h2>
        </div>
        <NavLink className="text-action" to="/commentary">
          All commentary <ArrowRight size={14} />
        </NavLink>
      </div>
      <div className="commentary-list compact-list">
        {balls.map((event, index) => (
          <article
            className={`commentary-item ${index === 0 ? "latest" : ""}`}
            key={event.sequence}
          >
            <div className="commentary-meta">
              <span className="over-pill">
                <EventLabel event={event} />
              </span>
              <BallChip event={event} />
              <b>{event.batter ?? "Batter details unavailable"}</b>
              <span className="just-now">seq {event.sequence}</span>
            </div>
            <p>
              {event.commentary ??
                "Persisted delivery; commentary unavailable."}
            </p>
          </article>
        ))}
        {!balls.length && (
          <div className="empty-state">
            No persisted ball events are available yet.
          </div>
        )}
      </div>
    </section>
  );
}
function MatchAside() {
  const { match: snapshot } = useServices();
  const innings = snapshot?.innings ?? [];
  const current = innings[snapshot?.currentInnings ?? innings.length - 1];
  return (
    <aside className="right-column">
      <section className="card-panel momentum-card">
        <div className="section-head">
          <div>
            <span className="section-kicker">MATCH PULSE</span>
            <h2>{snapshot?.status ?? "Match data unavailable"}</h2>
          </div>
          <span className="pulse-icon">
            <Activity size={17} />
          </span>
        </div>
        <div className="momentum-meter">
          <div className="meter-label">
            <span>{innings[0]?.battingTeam ?? "Team 1"}</span>
            <b>—</b>
            <span>{innings[1]?.battingTeam ?? "Team 2"}</span>
          </div>
          <div className="meter-track">
            <span />
          </div>
        </div>
        <div className="pulse-note">
          <span className="pulse-dot" /> Computed momentum is not provided by
          this backend.
        </div>
        <div className="pulse-stats">
          <div>
            <span>Last 5 overs</span>
            <b>
              {current?.runs ?? "—"} <small>innings runs</small>
            </b>
          </div>
          <div>
            <span>Wickets left</span>
            <b>{current ? 10 - current.wickets : "—"}</b>
          </div>
        </div>
      </section>
      <section className="quick-predict">
        <div className="predict-orbit">
          <Sparkles size={19} />
        </div>
        <div className="predict-copy">
          <span>YOUR NEXT PLAY</span>
          <b>Who wins from here?</b>
          <small>Make your call · Earn 100 pts</small>
        </div>
        <NavLink
          to="/predictions"
          className="predict-arrow"
          aria-label="Make a prediction"
        >
          <ArrowRight size={17} />
        </NavLink>
      </section>
      <section className="card-panel bowler-card">
        <div className="section-head">
          <div>
            <span className="section-kicker">WITH THE BALL</span>
            <h2>Bowling now</h2>
          </div>
          <span className="bowling-icon">◉</span>
        </div>
        <div className="bowler-row">
          <div className="bowler-avatar">PC</div>
          <div className="bowler-info">
            <b>Bowler details unavailable</b>
            <span>Not persisted in the current backend model</span>
          </div>
          <div className="bowler-figures">
            <b>—</b>
            <span>— overs</span>
          </div>
        </div>
        <div className="bowler-economy">
          <span>
            ECONOMY <b>—</b>
          </span>
          <span>
            DOT BALLS <b>—</b>
          </span>
        </div>
      </section>
    </aside>
  );
}
function Dashboard() {
  const { match: snapshot } = useServices();
  return (
    <>
      <PageHeading
        eyebrow={`${snapshot?.competition ?? "KRIKBUZZ LIVE"} · ${snapshot?.venue ?? "VENUE UNAVAILABLE"}`}
        title={
          snapshot
            ? `Match ${snapshot.status.toLowerCase()}.`
            : "Match state unavailable."
        }
        subtitle="Every ball, every moment. Follow it all right here."
        action={
          <span className="outline-button">
            <Bell size={15} /> Match {snapshot?.status ?? "unavailable"}
          </span>
        }
      />
      <ScorePanel />
      <RecentBalls />
      <div className="dashboard-grid">
        <div className="left-column">
          <BattingNow />
          <CommentaryPeek />
        </div>
        <MatchAside />
      </div>
    </>
  );
}

function CommentaryPage() {
  const { events, eventsLoading, eventsError, match: snapshot } = useServices();
  const balls = events
    .filter((event) => event.eventType === "ball")
    .slice()
    .reverse();
  return (
    <>
      <PageHeading
        eyebrow="LIVE MATCH · BALL BY BALL"
        title="Commentary"
        subtitle="Every delivery, every turning point — as it happens."
      />
      <ScorePanel compact />
      <section className="card-panel full-commentary">
        <div className="section-head">
          <div>
            <span className="section-kicker">
              PERSISTED MATCH EVENTS · {snapshot?.status ?? "unavailable"}
            </span>
            <h2>Event sequence</h2>
          </div>
          <div className="live-caption">
            <LiveBadge />
          </div>
        </div>
        <div className="over-header">
          <span>RECENT</span>
          <div className="balls-row">
            {balls.slice(0, 6).map((event) => (
              <BallChip key={event.sequence} event={event} />
            ))}
          </div>
          <b>{balls.length} persisted balls</b>
        </div>
        <div className="commentary-list">
          {balls.map((event, index) => (
            <article
              className={`commentary-item ${index === 0 ? "latest" : ""}`}
              key={event.sequence}
            >
              <div className="commentary-meta">
                <span className="over-pill">
                  <EventLabel event={event} />
                </span>
                <BallChip event={event} />
                <b>{event.batter ?? "Batter details unavailable"}</b>
                <span className="just-now">seq {event.sequence}</span>
              </div>
              <p>
                {event.commentary ??
                  "Persisted delivery; commentary unavailable."}
              </p>
            </article>
          ))}
          {eventsLoading && <div className="empty-state">Loading persisted ball history…</div>}
          {!eventsLoading && eventsError && <div className="empty-state">{eventsError}</div>}
          {!eventsLoading && !eventsError && !balls.length && (
            <div className="empty-state">
              No persisted ball events are available yet.
            </div>
          )}
        </div>
        <div className="older-note">
          <Clock3 size={15} /> Showing persisted and recovered events; no event
          history means none is available yet.
        </div>
      </section>
    </>
  );
}

function ScorecardPage() {
  const { match: snapshot, events, eventsLoading, eventsError } = useServices();
  const balls = events.filter((event) => event.eventType === "ball").slice().reverse();
  const innings = snapshot?.innings ?? [];
  const current = innings[snapshot?.currentInnings ?? innings.length - 1];
  return (
    <>
      <PageHeading
        eyebrow="THE NUMBERS"
        title="Scorecard"
        subtitle="Every run, wicket and partnership from this match."
      />
      <ScorePanel compact />
      <section className="card-panel scorecard-panel">
        <div className="section-head">
          <div>
            <span className="section-kicker">PERSISTED MATCH DATA</span>
            <h2>{current?.battingTeam ?? "Innings scorecard"}</h2>
          </div>
          <button className="select-button">
            {current
              ? `Innings ${(snapshot?.currentInnings ?? 0) + 1}`
              : "No innings"}{" "}
            <ChevronDown size={14} />
          </button>
        </div>
        <div className="innings-summary">
          <span>
            {current?.battingTeam ?? "—"}{" "}
            <b>{current ? `${current.runs}/${current.wickets}` : "—"}</b>{" "}
            <small>
              (
              {current
                ? `${Math.floor(current.legalBalls / 6)}.${current.legalBalls % 6}`
                : "—"}{" "}
              overs)
            </small>
          </span>
          <span>
            Run rate{" "}
            <b>
              {current?.legalBalls
                ? (current.runs / (current.legalBalls / 6)).toFixed(2)
                : "—"}
            </b>
          </span>
        </div>
        <div className="segmented">
          <span className="selected">Persisted innings</span>
        </div>
        {current?.batters?.length ? (
            <div className="table-responsive">
              <table className="score-table detail-table">
                <thead>
                  <tr>
                    <th>BATTER</th>
                    <th>R</th>
                    <th>B</th>
                    <th>4s</th>
                    <th>6s</th>
                    <th>SR</th>
                  </tr>
                </thead>
                <tbody>
                  {current.batters.map((entry, i) => {
                    const p = entry as {
                      name?: string;
                      runs?: number;
                      balls?: number;
                      fours?: number;
                      sixes?: number;
                    };
                    const name = p.name ?? `Batter ${i + 1}`;
                    const batterRuns = p.runs ?? 0;
                    const batterBalls = p.balls ?? 0;
                    return (
                      <tr key={name}>
                        <td>
                          <div className="player-name">{name}</div>
                          <small className="dismissal">
                            Persisted batter data
                          </small>
                        </td>
                        <td className="player-runs">{batterRuns}</td>
                        <td>{batterBalls}</td>
                        <td>{p.fours ?? 0}</td>
                        <td>{p.sixes ?? 0}</td>
                        <td>
                          {batterBalls
                            ? ((batterRuns / batterBalls) * 100).toFixed(2)
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="total-row">
                    <td>Total</td>
                    <td>{current.runs}</td>
                    <td colSpan={4}>
                      {Math.floor(current.legalBalls / 6)}.
                      {current.legalBalls % 6} overs · {current.wickets} wickets
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              Individual batting figures are not available in persisted match data.
            </div>
          )}
        <div className="empty-state">
          Bowling figures, partnerships and fall-of-wicket details are not persisted by the current backend schema.
        </div>
      </section>
      <section className="card-panel scorecard-panel">
        <div className="section-head">
          <div>
            <span className="section-kicker">PERSISTED DELIVERY HISTORY</span>
            <h2>Ball-by-ball</h2>
          </div>
          <span className="live-caption">{balls.length} deliveries</span>
        </div>
        <div className="commentary-list">
          {eventsLoading && <div className="empty-state">Loading persisted ball history…</div>}
          {!eventsLoading && eventsError && <div className="empty-state">{eventsError}</div>}
          {!eventsLoading && !eventsError && !balls.length && <div className="empty-state">No ball events are available for this match yet.</div>}
          {!eventsError && balls.map((event) => (
            <article className="commentary-item" key={event.sequence}>
              <div className="commentary-meta">
                <span className="over-pill">Innings {event.innings} · <EventLabel event={event} /></span>
                <BallChip event={event} />
                <b>{event.batter ?? "Batter unavailable"}</b>
                <span className="just-now">seq {event.sequence}</span>
              </div>
              <p>
                {event.commentary ?? "Persisted delivery; commentary unavailable."}
                {event.bowler ? ` · ${event.bowler}` : ""}
                {event.wicket ? ` · Wicket${event.wicketType ? ` (${event.wicketType})` : ""}` : ""}
                {event.extras ? ` · ${event.extras} ${event.extraType ?? "extra"}` : ""}
              </p>
            </article>
          ))}
        </div>
      </section>
      <div className="stats-grid">
        <StatCard
          label="Run rate"
          value={current?.legalBalls ? (current.runs / (current.legalBalls / 6)).toFixed(2) : "—"}
          detail="Calculated from persisted innings"
        />
        <StatCard
          label="Required rate"
          value={snapshot?.target != null && current?.legalBalls ? ((snapshot.target - current.runs) / Math.max(1, (120 - current.legalBalls) / 6)).toFixed(2) : "—"}
          detail="Requires a persisted target"
        />
        <StatCard label="Boundaries" value="—" detail="Not persisted" />
        <StatCard label="Fall of wickets" value="—" detail="Not persisted" />
      </div>
    </>
  );
}

function PredictionsPage() {
  const { user, match, matchLoading, matchError } = useServices();
  const [winner, setWinner] = useState("");
  const [runs, setRuns] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<
    Array<{ type: string; outcome: string | number; status: string }>
  >([]);
  const [stats, setStats] = useState<{
    total: number;
    decided: number;
    correct: number;
    points: number;
  } | null>(null);
  const [rank, setRank] = useState<number | null>(null);
  useEffect(() => {
    if (user)
      api<{
        predictions: Array<{
          type: string;
          outcome: string | number;
          status: string;
        }>;
      }>("/predictions/mine?matchId=demo")
        .then((r) => setHistory(r.predictions))
        .catch((e) => setError(e.message));
    if (user) {
      api<{
        stats: {
          total: number;
          decided: number;
          correct: number;
          points: number;
        };
      }>("/leaderboard/me")
        .then((r) => setStats(r.stats))
        .catch(() => setStats(null));
      api<{ leaderboard: Array<{ rank: number; userId: string }> }>(
        "/leaderboard",
      )
        .then((r) =>
          setRank(
            r.leaderboard.find((row) => row.userId === (user.id ?? user._id))
              ?.rank ?? null,
          ),
        )
        .catch(() => setRank(null));
    } else {
      setHistory([]);
      setStats(null);
      setRank(null);
    }
  }, [user]);
  const teams = match?.teams ?? [];
  const matchStarted = Boolean(match && match.status !== "scheduled");
  const existingWinner = history.some((p) => p.type === "winner");
  const submitPrediction = async () => {
    if (!user) {
      setError("Sign in to submit predictions.");
      return;
    }
    if (matchStarted) {
      setError("Predictions are locked once the match starts.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const submittedRows: Array<{
        prediction: { type: string; outcome: string | number; status: string };
      }> = [];
      submittedRows.push(
        await api<{
          prediction: {
            type: string;
            outcome: string | number;
            status: string;
          };
        }>("/predictions", {
          method: "POST",
          body: JSON.stringify({
            matchId: "demo",
            type: "winner",
            outcome: winner,
          }),
        }),
      );
      if (runs.trim())
        submittedRows.push(
          await api<{
            prediction: {
              type: string;
              outcome: string | number;
              status: string;
            };
          }>("/predictions", {
            method: "POST",
            body: JSON.stringify({
              matchId: "demo",
              type: "total-runs",
              outcome: Number(runs),
            }),
          }),
        );
      setHistory((prev) => [
        ...prev.filter(
          (p) => !submittedRows.some((x) => x.prediction.type === p.type),
        ),
        ...submittedRows.map((x) => x.prediction),
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to submit prediction");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="BACK YOUR INSTINCT"
        title="Make your call."
        subtitle="Put your cricket sense to the test. Earn points when you’re right."
      />
      <ScorePanel compact />
      <div className="prediction-layout">
        <section className="card-panel prediction-form">
          <div className="section-head">
            <div>
              <span className="section-kicker">
                PREDICTION 01 · MATCH WINNER
              </span>
              <h2>Who takes this one?</h2>
            </div>
            <span className="points-pill">
              <Sparkles size={13} /> +100 pts
            </span>
          </div>
          <p className="form-hint">
            {matchLoading
              ? "Loading match details…"
              : matchError ||
                (match
                  ? matchStarted
                    ? "This match has started; predictions are locked."
                    : "Choose the winner before the match begins."
                  : "Match details unavailable.")}
          </p>
          <div className="team-choice-grid">
            {teams.map((team) => (
              <button
                key={team.name}
                disabled={matchStarted || existingWinner || !user}
                onClick={() => setWinner(team.name)}
                className={`team-choice ${winner === team.name ? "chosen" : ""}`}
              >
                <span>{team.short}</span>
                <b>{team.name}</b>
                <small>
                  {existingWinner
                    ? "Pick already submitted"
                    : matchStarted
                      ? "Predictions locked"
                      : "Select winner"}
                </small>
                {winner === team.name && <i />}
              </button>
            ))}
          </div>
          <div className="form-divider" />
          <label className="form-label" htmlFor="runs">
            Bonus: total match runs at the end?
          </label>
          <div className="run-input-wrap">
            <input
              id="runs"
              type="number"
              min="0"
              max="1000"
              placeholder="e.g. 205"
              value={runs}
              disabled={
                matchStarted || history.some((p) => p.type === "total-runs")
              }
              onChange={(e) => setRuns(e.target.value)}
            />
            <span>RUNS</span>
          </div>
          <button
            className="primary-button submit-prediction"
            disabled={
              !winner || busy || existingWinner || matchStarted || !user
            }
            onClick={() => void submitPrediction()}
          >
            {busy
              ? "Submitting…"
              : matchStarted
                ? "Predictions locked"
                : existingWinner
                  ? "Prediction already submitted ✓"
                  : !user
                    ? "Sign in to predict"
                    : "Lock in prediction"}{" "}
            <ArrowRight size={16} />
          </button>
          {error && <div className="auth-error">{error}</div>}
          {history.length > 0 && (
            <div className="success-note">
              Your saved picks:{" "}
              {history
                .map((p) => `${p.type}: ${p.outcome} (${p.status})`)
                .join(" · ")}
            </div>
          )}
          <p className="fine-print">
            <CircleHelp size={13} /> Predictions lock when the match starts.
          </p>
        </section>
        <aside className="prediction-side">
          <section className="card-panel your-points">
            <span className="section-kicker">YOUR SEASON</span>
            <div className="points-total">
              {stats ? stats.points.toLocaleString() : "—"} <small>pts</small>
            </div>
            <span className="points-sub">
              {stats
                ? `${stats.total} predictions recorded`
                : user
                  ? "Loading your stats…"
                  : "Sign in to see your stats."}
            </span>
            <div className="points-stats">
              <div>
                <b>{stats?.correct ?? "—"}</b>
                <span>Correct picks</span>
              </div>
              <div>
                <b>
                  {stats?.decided
                    ? `${Math.round((stats.correct / stats.decided) * 100)}%`
                    : "—"}
                </b>
                <span>Accuracy</span>
              </div>
            </div>
            <div className="rank-strip">
              <Trophy size={15} />{" "}
              {rank ? (
                <>
                  Ranked <b>#{rank}</b>
                </>
              ) : (
                "Rank appears after scored predictions"
              )}{" "}
              <ArrowRight size={14} />
            </div>
          </section>
          <section className="card-panel leaderboard-peek">
            <div className="section-head">
              <div>
                <span className="section-kicker">PREDICTION RANKINGS</span>
                <h2>Fan leaderboard</h2>
              </div>
              <NavLink to="/leaderboard" className="text-action">
                View rankings <ArrowRight size={13} />
              </NavLink>
            </div>
            <div className="empty-state">
              Open the leaderboard to load persisted rankings.
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

function LeaderboardPage() {
  const { user, events } = useServices();
  const [period, setPeriod] = useState("Overall");
  const [rows, setRows] = useState<
    Array<{
      rank: number;
      userId: string;
      name: string;
      points: number;
      correctPredictions: number;
      accuracy: number;
    }>
  >([]);
  const [currentRank, setCurrentRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ leaderboard: typeof rows; currentUser: { rank: number } | null }>(
      "/leaderboard" +
        ((user?.id ?? user?._id)
          ? `?userId=${encodeURIComponent((user?.id ?? user?._id)!)}`
          : ""),
    )
      .then((r) => {
        setRows(r.leaderboard);
        setCurrentRank(r.currentUser?.rank ?? null);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [user]);
  return (
    <>
      <PageHeading
        eyebrow="THE FAN LEAGUE"
        title="Leaderboard"
        subtitle="Big calls. Bigger bragging rights. See how you stack up."
        action={
          <button
            className="select-button"
            onClick={() =>
              setPeriod(
                period === "This matchday" ? "Tournament" : "This matchday",
              )
            }
          >
            {period}
            <ChevronDown size={14} />
          </button>
        }
      />
      <section className="leaderboard-hero">
        <div className="leaderboard-art">
          <div className="trophy-orbit orbit-one" />
          <div className="trophy-orbit orbit-two" />
          <div className="trophy-core">
            <Trophy size={35} />
          </div>
        </div>
        <div className="leaderboard-hero-copy">
          <span className="section-kicker">PERSISTED PREDICTION RANKINGS</span>
          <h2>
            Your cricket brain
            <br />
            has a score.
          </h2>
          <p>Predict the moments that matter and climb the table.</p>
          <div className="hero-rank">
            YOUR RANK <b>{currentRank ? `#${currentRank}` : "—"}</b>
            <span>
              {currentRank
                ? "Based on persisted prediction points"
                : user
                  ? "Rank appears after scored predictions"
                  : "Sign in to see your rank"}
            </span>
          </div>
        </div>
        <div className="leaderboard-hero-stat">
          <b>{rows.length}</b>
          <span>ranked players</span>
        </div>
      </section>
      <section className="card-panel leaderboard-table">
        <div className="section-head">
          <div>
            <span className="section-kicker">
              ALL-TIME · PERSISTED RANKINGS
            </span>
            <h2>Predictor rankings</h2>
          </div>
          <span className="live-caption">
            <b>{events.filter((event) => event.eventType === "ball").length} persisted deliveries in this session</b>
          </span>
        </div>
        <div className="rank-table-head">
          <span>RANK / PLAYER</span>
          <span>CORRECT</span>
          <span>POINTS</span>
        </div>
        {loading ? (
          <div className="empty-state">Loading persisted rankings…</div>
        ) : error ? (
          <div className="auth-error">{error}</div>
        ) : (
          rows.map((row) => (
            <div
              className={`rank-row ${row.userId === user?.id ? "you-row" : ""}`}
              key={row.userId}
            >
              <div className="rank-user">
                <span
                  className={`rank-number ${row.rank <= 3 ? "top-rank" : ""}`}
                >
                  {row.rank <= 3
                    ? ["①", "②", "③"][row.rank - 1]
                    : String(row.rank).padStart(2, "0")}
                </span>
                <div className="avatar avatar-lime">
                  {row.name[0]?.toUpperCase()}
                </div>
                <div>
                  <b>
                    {row.name}{" "}
                    {row.userId === user?.id && (
                      <span className="you-tag">YOU</span>
                    )}
                  </b>
                  <small>{row.accuracy}% accuracy</small>
                </div>
              </div>
              <div className="correct-cell">
                {row.correctPredictions} <span>correct</span>
              </div>
              <div className="points-cell">
                {row.points.toLocaleString()} <small>pts</small>
              </div>
            </div>
          ))
        )}
        {!loading && !error && rows.length === 0 && (
          <div className="empty-state">
            No scored predictions yet. Rankings will appear when predictions are
            settled.
          </div>
        )}
        <div className="your-rank-note">
          <Trophy size={16} />{" "}
          {currentRank ? (
            <>
              Your current rank is <b>#{currentRank}</b>.
            </>
          ) : user ? (
            "Your rank will appear after predictions are scored."
          ) : (
            "Sign in to see your rank."
          )}
        </div>
      </section>
    </>
  );
}

function ChatPage() {
  const { user } = useServices();
  const [messages, setMessages] = useState<
    Array<{
      id: string;
      name: string;
      avatar: string;
      color: string;
      time: string;
      text: string;
    }>
  >([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    api<{
      messages: Array<{
        _id: string;
        username?: string;
        message: string;
        createdAt: string;
      }>;
    }>("/chat/demo")
      .then((r) =>
        setMessages(
          (r.messages ?? []).map((m) => ({
            id: m._id,
            name: m.username ?? "Fan",
            avatar: (m.username ?? "F").slice(0, 1).toUpperCase(),
            color: "lime",
            time: new Date(m.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            text: m.message,
          })),
        ),
      )
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Unable to load chat."),
      )
      .finally(() => setLoading(false));
    return onChatMessage((raw) => {
      const m = raw as {
        _id?: string;
        username?: string;
        message?: string;
        createdAt?: string;
      };
      if (!m.message) return;
      const message = m.message;
      if (!message) return;
      setMessages((prev) =>
        prev.some((x) => x.id === m._id)
          ? prev
          : [
              ...prev,
              {
                id: m._id ?? `${Date.now()}`,
                name: m.username ?? "Fan",
                avatar: (m.username ?? "F").slice(0, 1).toUpperCase(),
                color: "lime",
                time: m.createdAt
                  ? new Date(m.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : "now",
                text: message,
              },
            ],
      );
    });
  }, []);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    if (!user) {
      setError("Sign in to join the fan chat.");
      return;
    }
    const text = draft.trim();
    setError("");
    setNotice("");
    const result = await sendChat(text);
    if (!result.ok) {
      setError(result.error ?? "Message could not be sent.");
      return;
    }
    setDraft("");
    setNotice(
      result.status === "pending"
        ? "Message submitted for moderation."
        : "Message sent.",
    );
  };
  return (
    <>
      <PageHeading
        eyebrow="THE STANDS, ONLINE"
        title="Fan chat"
        subtitle="Good cricket. Great company. Keep it friendly."
        action={
          <span className="online-pill">
            <i /> Moderated live chat
          </span>
        }
      />
      <div className="chat-layout">
        <section className="card-panel chat-card">
          <div className="chat-top">
            <div>
              <span className="section-kicker">PERSISTED MATCH · LIVE CHAT</span>
              <h2>Matchday chatter</h2>
            </div>
            <div className="chat-online">
              <i /> Moderated
            </div>
          </div>
          <div className="chat-guidelines">
            <span>👋</span>
            <p>
              <b>Welcome to the stands!</b> Keep it fun, keep it respectful.
              We’re all here for the game.
            </p>
          </div>
          <div className="chat-messages">
            {loading ? (
              <div className="empty-state">Loading persisted chat…</div>
            ) : null}
            {error && <div className="auth-error">{error}</div>}
            {notice && <div className="success-note">{notice}</div>}
            {!loading && messages.length === 0 ? (
              <div className="empty-state">
                <MessageCircle size={25} />
                <b>It’s quiet in here</b>
                <span>Start the conversation with fellow fans.</span>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  className={`chat-message ${msg.name === "You" ? "own-message" : ""}`}
                  key={msg.id}
                >
                  <div className={`avatar avatar-${msg.color}`}>
                    {msg.avatar}
                  </div>
                  <div className="message-content">
                    <div className="message-meta">
                      <b>{msg.name}</b>
                      <span>{msg.time}</span>
                    </div>
                    <p>{msg.text}</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <form className="chat-compose" onSubmit={send}>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Say something about the match…"
              aria-label="Chat message"
              maxLength={300}
            />
            <span className="compose-hint">Be a good sport</span>
            <button
              type="submit"
              aria-label="Send message"
              disabled={!draft.trim()}
            >
              <Send size={16} />
            </button>
          </form>
          <div className="mock-note">
            <Radio size={13} /> Messages appear after moderation approval
          </div>
        </section>
        <aside className="chat-aside">
          <section className="card-panel chat-match-card">
            <span className="section-kicker">ON THE FIELD</span>
            <h2>Right now</h2>
            <LiveMiniScore />
            <NavLink to="/commentary" className="text-action">
              Follow commentary <ArrowRight size={14} />
            </NavLink>
          </section>
          <section className="card-panel chat-rules">
            <span className="section-kicker">THE KRICKBUZZ CODE</span>
            <h2>Keep the vibes good.</h2>
            <p>
              Celebrate the game, respect every fan. No abuse, no spam, just
              cricket.
            </p>
            <div className="rules-tags">
              <span>Be kind</span>
              <span>Stay on topic</span>
              <span>Have fun</span>
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}

type ChatMsg = { role: "assistant" | "user"; text: string };
function AskPage() {
  const { match: snapshot } = useServices();
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      text: "Ask a question about the persisted match state. Details outside the saved match data may be unavailable.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const ask = (question: string) => {
    if (!question.trim() || loading) return;
    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setDraft("");
    setLoading(true);
    api<{ answer: string }>("/ai/ask", {
      method: "POST",
      body: JSON.stringify({ matchId: "demo", question }),
    })
      .then((result) =>
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text:
              result.answer || "The match service did not return an answer.",
          },
        ]),
      )
      .catch((e) =>
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text:
              e instanceof Error
                ? e.message
                : "Match Q&A is temporarily unavailable.",
          },
        ]),
      )
      .finally(() => setLoading(false));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    ask(draft);
  };
  return (
    <>
      <PageHeading
        eyebrow="YOUR CRICKET COMPANION"
        title="Ask the match."
        subtitle="The score, the story, the strategy. Get the context behind every ball."
      />
      <div className="ask-layout">
        <section className="card-panel ask-card">
          <div className="ask-top">
            <div className="ask-avatar">
              <Sparkles size={18} />
            </div>
            <div>
              <b>Match companion</b>
              <span>
                <i />{" "}
                {snapshot
                  ? `Persisted match · ${snapshot.status}`
                  : "Match context unavailable"}
              </span>
            </div>
            <span className="ai-label">MATCH AI</span>
          </div>
          <div className="ask-messages">
            {messages.map((message, index) => (
              <div
                className={`ask-message ${message.role === "user" ? "ask-user" : ""}`}
                key={index}
              >
                {message.role === "assistant" && (
                  <div className="ask-small-avatar">
                    <Sparkles size={13} />
                  </div>
                )}
                <div className="ask-bubble">{message.text}</div>
              </div>
            ))}
            {loading && (
              <div className="ask-message">
                <div className="ask-small-avatar">
                  <Sparkles size={13} />
                </div>
                <div className="ask-bubble typing">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
          </div>
          <div className="suggested-questions">
            <span>TRY ASKING</span>
            <div>
              {suggestions.map((question) => (
                <button
                  key={question}
                  onClick={() => ask(question)}
                  disabled={loading}
                >
                  {question}
                  <ArrowUpRight size={13} />
                </button>
              ))}
            </div>
          </div>
          <form className="ask-compose" onSubmit={submit}>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask anything about this match…"
              aria-label="Ask about the match"
            />
            <button
              type="submit"
              aria-label="Send question"
              disabled={!draft.trim() || loading}
            >
              <Send size={16} />
            </button>
          </form>
          <div className="ai-disclaimer">
            <Sparkles size={12} /> Answers use the latest persisted match data;
            unavailable details are identified.
          </div>
        </section>
        <aside className="ask-sidebar">
          <section className="card-panel context-card">
            <span className="section-kicker">MATCH CONTEXT</span>
            {(() => {
              const current =
                snapshot?.innings?.[snapshot.currentInnings] ??
                snapshot?.innings?.[snapshot.innings.length - 1];
              const need =
                snapshot?.target != null && current
                  ? Math.max(0, snapshot.target - current.runs)
                  : null;
              return (
                <>
                  <h2>{current?.battingTeam ?? "Match state unavailable"}</h2>
                  <div className="context-score">
                    <span>🏏</span>
                    <b>
                      {current ? `${current.runs}/${current.wickets}` : "—"}
                    </b>
                    <small>
                      {current
                        ? `${Math.floor(current.legalBalls / 6)}.${current.legalBalls % 6} overs`
                        : "—"}
                    </small>
                  </div>
                  <div className="context-progress">
                    <div>
                      <span>Target</span>
                      <b>{snapshot?.target ?? "—"}</b>
                    </div>
                    <div className="progress-track">
                      <span
                        style={{
                          width:
                            snapshot?.target && current
                              ? `${Math.min(100, (current.runs / snapshot.target) * 100)}%`
                              : "0%",
                        }}
                      />
                    </div>
                    <small>
                      {need == null
                        ? "Target unavailable"
                        : `${need} runs required`}
                    </small>
                  </div>
                  <div className="context-facts">
                    <div>
                      <span>Status</span>
                      <b>{snapshot?.status ?? "—"}</b>
                    </div>
                    <div>
                      <span>Current run rate</span>
                      <b>
                        {current?.legalBalls
                          ? (current.runs / (current.legalBalls / 6)).toFixed(2)
                          : "—"}
                      </b>
                    </div>
                    <div>
                      <span>Player details</span>
                      <b>Not persisted</b>
                    </div>
                  </div>
                </>
              );
            })()}
          </section>
          <div className="answer-note">
            <Sparkles size={17} />
            <p>
              <b>Grounded in the game.</b>
              <br />
              Ask about the score, player form, overs, and match situation.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

export default function App() {
  return (
    <AppServices>
      <Shell>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/commentary" element={<CommentaryPage />} />
          <Route path="/scorecard" element={<ScorecardPage />} />
          <Route path="/predictions" element={<PredictionsPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/ask" element={<AskPage />} />
          <Route path="*" element={<Dashboard />} />
        </Routes>
      </Shell>
    </AppServices>
  );
}
