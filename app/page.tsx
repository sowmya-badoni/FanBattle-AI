"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  BadgeCheck,
  Bot,
  Flame,
  Gauge,
  LogOut,
  Medal,
  Play,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Wand2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { badgeMeta, createFixtureRound, mvpPool, seedUsers } from "@/lib/demo-data";
import {
  awardPrediction,
  rankTier,
  simulateMatchTick,
  standings,
  xpIntoLevel
} from "@/lib/game-engine";
import {
  firebaseReady,
  logout,
  saveMatches,
  savePrediction,
  signInWithGoogle,
  upsertUser,
  watchAuth,
  watchCollection
} from "@/lib/firebase";
import type { AIChallenge, Match, Prediction, UserStats } from "@/lib/types";
import { cn } from "@/lib/utils";

const emptyPrediction = { winnerTeamId: "", homeScore: 1, awayScore: 0, mvp: mvpPool[0] };

export default function Home() {
  const [user, setUser] = useState<UserStats | null>(null);
  const [matches, setMatches] = useState<Match[]>([]);
  const [users, setUsers] = useState<UserStats[]>(seedUsers);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [drafts, setDrafts] = useState<Record<string, typeof emptyPrediction>>({});
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<AIChallenge | null>(null);
  const processed = useRef(new Set<string>());

  useEffect(() => watchAuth(setUser), []);
  useEffect(() => watchCollection<Match>("matches", setMatches), []);
  useEffect(() => watchCollection<UserStats>("users", (items) => setUsers(items.length ? items : seedUsers)), []);
  useEffect(() => watchCollection<Prediction>("predictions", setPredictions), []);

  useEffect(() => {
    if (!matches.length) {
      const seeded = createFixtureRound();
      setMatches(seeded);
      void saveMatches(seeded);
    }
  }, [matches.length]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setMatches((current) => {
        const next = current.map(simulateMatchTick);
        void saveMatches(next);
        return next;
      });
    }, 2600);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!user) return;
    const completed = matches.filter((match) => match.status === "completed");
    for (const match of completed) {
      const prediction = predictions.find((item) => item.userId === user.uid && item.matchId === match.id);
      if (!prediction || prediction.processed || processed.current.has(prediction.id)) continue;
      processed.current.add(prediction.id);
      const { user: nextUser, result } = awardPrediction(user, match, prediction);
      const updatedPrediction = { ...prediction, processed: true, locked: true };
      setUser(nextUser);
      setPredictions((items) => items.map((item) => (item.id === prediction.id ? updatedPrediction : item)));
      setNotice(`${result.leveledUp ? "Level up! " : ""}+${result.xpAwarded} XP. ${result.notes.join(" · ")}`);
      void upsertUser(nextUser);
      void savePrediction(updatedPrediction);
    }
  }, [matches, predictions, user]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/challenge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(user)
    })
      .then((res) => res.json())
      .then(setChallenge)
      .catch(() => setChallenge(null));
  }, [user?.uid, user?.xp, user?.streak, user?.predictions]);

  const leaderboard = useMemo(
    () => [...users, ...(user && !users.some((item) => item.uid === user.uid) ? [user] : [])].sort((a, b) => b.xp - a.xp),
    [users, user]
  );
  const table = useMemo(() => standings(matches), [matches]);
  const liveMatches = matches.filter((match) => match.status === "live");
  const completedMatches = matches.filter((match) => match.status === "completed");
  const fixtures = matches.filter((match) => match.status === "scheduled");
  const userPredictions = predictions.filter((item) => item.userId === user?.uid);

  async function handleLogin() {
    const signedIn = await signInWithGoogle();
    setUser(signedIn);
  }

  async function simulateTournament() {
    const seeded = createFixtureRound(-15000);
    const nextDrafts: Record<string, typeof emptyPrediction> = {};
    for (const match of seeded) {
      nextDrafts[match.id] = {
        winnerTeamId: match.home.power >= match.away.power ? match.home.id : match.away.id,
        homeScore: 2,
        awayScore: 1,
        mvp: mvpPool[Math.floor(Math.random() * mvpPool.length)]
      };
    }
    if (user) {
      const autoPredictions = seeded.map((match) => ({
        id: `${user.uid}-${match.id}`,
        userId: user.uid,
        matchId: match.id,
        ...nextDrafts[match.id],
        createdAt: Date.now(),
        locked: false
      }));
      setPredictions(autoPredictions);
      await Promise.all(autoPredictions.map(savePrediction));
    }
    setDrafts(nextDrafts);
    setMatches(seeded);
    await saveMatches(seeded);
    setRunning(true);
    setNotice("Tournament simulation started. Predictions lock at kickoff and rewards process after full time.");
  }

  async function submitPrediction(match: Match) {
    if (!user || match.status !== "scheduled") return;
    const draft = drafts[match.id] ?? {
      ...emptyPrediction,
      winnerTeamId: match.home.id
    };
    const prediction: Prediction = {
      id: `${user.uid}-${match.id}`,
      userId: user.uid,
      matchId: match.id,
      ...draft,
      createdAt: Date.now(),
      locked: false
    };
    setPredictions((items) => [prediction, ...items.filter((item) => item.id !== prediction.id)]);
    await savePrediction(prediction);
    setNotice(`Prediction saved for ${match.home.short} vs ${match.away.short}`);
  }

  function draftFor(match: Match) {
    return drafts[match.id] ?? { ...emptyPrediction, winnerTeamId: match.home.id };
  }

  if (!user) {
    return (
      <main className="min-h-screen px-5 py-8 md:px-8">
        <section className="mx-auto grid max-w-6xl items-center gap-8 pt-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <Badge className="mb-5 border-cyan-300/30 bg-cyan-300/10 text-cyan-100">
              <Sparkles className="h-3.5 w-3.5" /> Realtime tournament MVP
            </Badge>
            <h1 className="max-w-3xl text-5xl font-black tracking-normal text-white md:text-7xl">FanBattle AI</h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-200">
              Predict live matches, climb XP tiers, keep streaks alive, unlock badges, and get AI-personalized quests
              across a tournament season.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button onClick={handleLogin}>
                <Users className="h-4 w-4" /> {firebaseReady ? "Continue with Google" : "Start Demo Session"}
              </Button>
              <Button variant="secondary" onClick={simulateTournament}>
                <Play className="h-4 w-4" /> Preview Simulator
              </Button>
            </div>
            <p className="mt-4 text-sm text-slate-400">
              {firebaseReady ? "Firebase is configured." : "Demo auth is active until Firebase env vars are added."}
            </p>
          </div>
          <LiveArena matches={matches.length ? matches : createFixtureRound()} />
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-5 md:px-7">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-col gap-4 rounded-lg border border-white/10 bg-black/20 p-4 backdrop-blur md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-cyan-300 text-slate-950">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-white">FanBattle AI</h1>
                <p className="text-sm text-slate-300">Level {user.level} {rankTier(user.xp)} · {user.xp} XP</p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={simulateTournament}>
              <Play className="h-4 w-4" /> Simulate Tournament
            </Button>
            <Button variant={running ? "destructive" : "secondary"} onClick={() => setRunning((value) => !value)}>
              <Activity className="h-4 w-4" /> {running ? "Pause Live Engine" : "Run Live Engine"}
            </Button>
            <Button variant="ghost" size="icon" title="Sign out" onClick={logout}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="rounded-lg border border-amber-300/30 bg-amber-300/12 px-4 py-3 text-sm text-amber-50"
              onAnimationComplete={() => window.setTimeout(() => setNotice(null), 4200)}
            >
              {notice}
            </motion.div>
          )}
        </AnimatePresence>

        <section className="grid gap-5 xl:grid-cols-[0.8fr_1.45fr_0.85fr]">
          <div className="space-y-5">
            <ProgressPanel user={user} challenge={challenge} />
            <Leaderboard users={leaderboard} currentUid={user.uid} />
          </div>

          <div className="space-y-5">
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <CardTitle>Live Match Center</CardTitle>
                <Badge className={cn(running && "border-emerald-300/40 bg-emerald-300/15 text-emerald-100")}>
                  <Gauge className="h-3.5 w-3.5" /> {running ? "Engine live" : "Engine idle"}
                </Badge>
              </div>
              <div className="grid gap-3">
                {matches.map((match) => {
                  const prediction = userPredictions.find((item) => item.matchId === match.id);
                  const locked = match.status !== "scheduled";
                  const draft = draftFor(match);
                  return (
                    <motion.div layout key={match.id} className="rounded-lg border border-white/10 bg-white/[0.06] p-4">
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="mb-2 flex flex-wrap items-center gap-2">
                            <Badge className={statusClass(match.status)}>{match.status.toUpperCase()}</Badge>
                            <span className="text-sm text-slate-300">{match.status === "live" ? `${match.minute}'` : new Date(match.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                            {prediction && <Badge>Pick locked: {prediction.locked || locked ? "Yes" : "No"}</Badge>}
                          </div>
                          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                            <TeamBlock name={match.home.name} short={match.home.short} color={match.home.color} align="left" />
                            <div className="rounded-md bg-black/30 px-4 py-2 text-center text-2xl font-black text-white">
                              {match.homeScore} - {match.awayScore}
                            </div>
                            <TeamBlock name={match.away.name} short={match.away.short} color={match.away.color} align="right" />
                          </div>
                          {match.events[0] && <p className="mt-2 text-sm text-cyan-100">{match.events[0]}</p>}
                        </div>
                      </div>

                      <div className="mt-4 grid gap-2 md:grid-cols-4">
                        <select
                          className="h-10 rounded-md border border-white/10 bg-slate-950/80 px-3 text-sm text-white"
                          disabled={locked}
                          value={draft.winnerTeamId}
                          onChange={(event) => setDrafts((items) => ({ ...items, [match.id]: { ...draft, winnerTeamId: event.target.value } }))}
                        >
                          <option value={match.home.id}>{match.home.short} win</option>
                          <option value={match.away.id}>{match.away.short} win</option>
                          <option value="draw">Draw</option>
                        </select>
                        <input
                          className="h-10 rounded-md border border-white/10 bg-slate-950/80 px-3 text-sm text-white"
                          disabled={locked}
                          type="number"
                          min={0}
                          value={draft.homeScore}
                          onChange={(event) => setDrafts((items) => ({ ...items, [match.id]: { ...draft, homeScore: Number(event.target.value) } }))}
                        />
                        <input
                          className="h-10 rounded-md border border-white/10 bg-slate-950/80 px-3 text-sm text-white"
                          disabled={locked}
                          type="number"
                          min={0}
                          value={draft.awayScore}
                          onChange={(event) => setDrafts((items) => ({ ...items, [match.id]: { ...draft, awayScore: Number(event.target.value) } }))}
                        />
                        <select
                          className="h-10 rounded-md border border-white/10 bg-slate-950/80 px-3 text-sm text-white"
                          disabled={locked}
                          value={draft.mvp}
                          onChange={(event) => setDrafts((items) => ({ ...items, [match.id]: { ...draft, mvp: event.target.value } }))}
                        >
                          {mvpPool.map((name) => <option key={name}>{name}</option>)}
                        </select>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <p className="text-xs text-slate-400">
                          Predictions lock at kickoff. Winner +75 XP, exact score +120 XP, MVP +45 XP.
                        </p>
                        <Button size="sm" variant={locked ? "secondary" : "default"} disabled={locked} onClick={() => submitPrediction(match)}>
                          <Shield className="h-3.5 w-3.5" /> {prediction ? "Update Pick" : "Submit Pick"}
                        </Button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </Card>
          </div>

          <div className="space-y-5">
            <TournamentHub fixtures={fixtures} live={liveMatches} completed={completedMatches} table={table} />
            <ActivityFeed user={user} />
          </div>
        </section>
      </div>
    </main>
  );
}

function ProgressPanel({ user, challenge }: { user: UserStats; challenge: AIChallenge | null }) {
  const progress = (xpIntoLevel(user.xp) / 250) * 100;
  return (
    <Card>
      <div className="flex items-center justify-between">
        <CardTitle>Your Season</CardTitle>
        <Badge className="border-cyan-300/30 bg-cyan-300/10 text-cyan-100">{rankTier(user.xp)}</Badge>
      </div>
      <div className="mt-5">
        <div className="mb-2 flex justify-between text-sm text-slate-300">
          <span>Level {user.level}</span>
          <span>{xpIntoLevel(user.xp)}/250 XP</span>
        </div>
        <Progress value={progress} />
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
        <Metric icon={<Flame className="h-4 w-4" />} label="Streak" value={user.streak} glow />
        <Metric icon={<BadgeCheck className="h-4 w-4" />} label="Badges" value={user.badges.length} />
        <Metric icon={<Trophy className="h-4 w-4" />} label="Picks" value={user.predictions} />
      </div>
      <div className="mt-5 rounded-lg border border-white/10 bg-black/20 p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
          <Bot className="h-4 w-4 text-cyan-200" /> AI Challenge
        </div>
        <p className="font-semibold text-cyan-50">{challenge?.title ?? "Loading personal quest..."}</p>
        <p className="mt-1 text-sm leading-6 text-slate-300">{challenge?.description ?? "Gemini is reading your form line."}</p>
        {challenge && <Badge className="mt-3 border-amber-300/30 bg-amber-300/10 text-amber-100">+{challenge.rewardXp} XP quest</Badge>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {user.badges.length ? user.badges.map((badge) => <Badge key={badge}>{badgeMeta[badge].name}</Badge>) : <span className="text-sm text-slate-400">No badges yet. First unlock is close.</span>}
      </div>
    </Card>
  );
}

function Metric({ icon, label, value, glow }: { icon: ReactNode; label: string; value: number; glow?: boolean }) {
  return (
    <div className={cn("rounded-lg border border-white/10 bg-white/[0.06] p-3", glow && "shadow-glow")}>
      <div className="mx-auto mb-1 flex h-8 w-8 items-center justify-center rounded-md bg-white/10 text-cyan-100">{icon}</div>
      <div className="text-xl font-black text-white">{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
}

function Leaderboard({ users, currentUid }: { users: UserStats[]; currentUid: string }) {
  return (
    <Card>
      <CardTitle>Realtime Leaderboard</CardTitle>
      <div className="mt-4 space-y-3">
        {users.slice(0, 7).map((player, index) => (
          <motion.div layout key={player.uid} className={cn("flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.05] p-3", player.uid === currentUid && "border-cyan-300/40 bg-cyan-300/10")}>
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-black/30 text-sm font-black">{index + 1}</div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold text-white">{player.displayName}</p>
              <p className="text-xs text-slate-400">{player.streak} streak · {player.badges.length} badges</p>
            </div>
            <div className="text-right">
              <p className="font-black text-cyan-100">{player.xp}</p>
              <p className={cn("text-xs", player.movement >= 0 ? "text-emerald-300" : "text-rose-300")}>{player.movement >= 0 ? "▲" : "▼"} {Math.abs(player.movement)}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </Card>
  );
}

function TournamentHub({
  fixtures,
  live,
  completed,
  table
}: {
  fixtures: Match[];
  live: Match[];
  completed: Match[];
  table: ReturnType<typeof standings>;
}) {
  return (
    <Card>
      <CardTitle>Tournament Hub</CardTitle>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <Metric icon={<Wand2 className="h-4 w-4" />} label="Fixtures" value={fixtures.length} />
        <Metric icon={<Activity className="h-4 w-4" />} label="Live" value={live.length} glow />
        <Metric icon={<Medal className="h-4 w-4" />} label="Done" value={completed.length} />
      </div>
      <div className="mt-5">
        <p className="mb-2 text-sm font-bold text-white">Standings</p>
        <div className="space-y-2">
          {table.slice(0, 6).map((row) => (
            <div key={row.short} className="grid grid-cols-[1fr_32px_32px_32px] rounded-md bg-white/[0.05] px-3 py-2 text-sm">
              <span className="truncate text-slate-200">{row.team}</span>
              <span className="text-center text-slate-400">{row.played}</span>
              <span className="text-center text-slate-400">{row.gd}</span>
              <span className="text-center font-black text-white">{row.pts}</span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

function ActivityFeed({ user }: { user: UserStats }) {
  return (
    <Card>
      <CardTitle>Activity</CardTitle>
      <div className="mt-4 space-y-2">
        {user.history.map((item, index) => (
          <div key={`${item}-${index}`} className="rounded-md bg-white/[0.05] px-3 py-2 text-sm text-slate-200">{item}</div>
        ))}
      </div>
    </Card>
  );
}

function TeamBlock({ name, short, color, align }: { name: string; short: string; color: string; align: "left" | "right" }) {
  return (
    <div className={cn("min-w-0", align === "right" && "text-right")}>
      <div className={cn("mb-1 flex items-center gap-2", align === "right" && "justify-end")}>
        <span className="h-3 w-3 rounded-full" style={{ background: color }} />
        <span className="font-black text-white">{short}</span>
      </div>
      <p className="truncate text-sm text-slate-300">{name}</p>
    </div>
  );
}

function LiveArena({ matches }: { matches: Match[] }) {
  const featured = matches[0];
  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-white/10 bg-white/[0.06] p-5">
        <div className="mb-4 flex items-center justify-between">
          <Badge className="border-emerald-300/30 bg-emerald-300/10 text-emerald-100">Demo-ready</Badge>
          <Activity className="h-5 w-5 text-cyan-200" />
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <TeamBlock name={featured.home.name} short={featured.home.short} color={featured.home.color} align="left" />
          <div className="rounded-md bg-black/40 px-4 py-3 text-3xl font-black">0 - 0</div>
          <TeamBlock name={featured.away.name} short={featured.away.short} color={featured.away.color} align="right" />
        </div>
      </div>
      <div className="grid gap-3 p-5">
        <Progress value={68} />
        <div className="grid grid-cols-3 gap-3">
          <Metric icon={<Flame className="h-4 w-4" />} label="Streak" value={3} glow />
          <Metric icon={<Trophy className="h-4 w-4" />} label="XP" value={820} />
          <Metric icon={<Medal className="h-4 w-4" />} label="Rank" value={2} />
        </div>
      </div>
    </Card>
  );
}

function statusClass(status: Match["status"]) {
  if (status === "live") return "border-emerald-300/30 bg-emerald-300/10 text-emerald-100";
  if (status === "completed") return "border-slate-300/20 bg-slate-300/10 text-slate-100";
  return "border-amber-300/30 bg-amber-300/10 text-amber-100";
}
