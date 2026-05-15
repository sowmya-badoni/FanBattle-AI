import { badgeMeta, mvpPool } from "@/lib/demo-data";
import type { AwardResult, BadgeId, Match, Prediction, UserStats } from "@/lib/types";

const levelSize = 250;

export function levelFromXp(xp: number) {
  return Math.floor(xp / levelSize) + 1;
}

export function rankTier(xp: number) {
  if (xp >= 1800) return "Legend";
  if (xp >= 1200) return "Elite";
  if (xp >= 700) return "Pro";
  if (xp >= 300) return "Rising";
  return "Rookie";
}

export function xpIntoLevel(xp: number) {
  return xp % levelSize;
}

export function simulateMatchTick(match: Match): Match {
  if (match.status === "completed") return match;
  const now = Date.now();
  let next: Match = { ...match, events: [...match.events] };

  if (next.status === "scheduled" && now >= next.startsAt) {
    next.status = "live";
    next.events.unshift(`${next.home.short} vs ${next.away.short} kicked off`);
  }

  if (next.status !== "live") return next;

  next.minute = Math.min(90, next.minute + 9 + Math.floor(Math.random() * 8));
  const homeChance = next.home.power / (next.home.power + next.away.power);
  const intensity = next.minute > 70 ? 0.38 : 0.27;

  if (Math.random() < intensity) {
    const homeGoal = Math.random() < homeChance;
    if (homeGoal) next.homeScore += 1;
    else next.awayScore += 1;
    const scorer = mvpPool[Math.floor(Math.random() * mvpPool.length)];
    next.mvp = scorer;
    next.events.unshift(`${next.minute}' ${scorer} scores for ${homeGoal ? next.home.short : next.away.short}`);
  }

  if (next.minute >= 90) {
    next.status = "completed";
    next.minute = 90;
    next.mvp = next.mvp ?? mvpPool[Math.floor(Math.random() * mvpPool.length)];
    next.events.unshift(`Full time: ${next.home.short} ${next.homeScore}-${next.awayScore} ${next.away.short}`);
  }

  return next;
}

export function winnerId(match: Match) {
  if (match.homeScore === match.awayScore) return "draw";
  return match.homeScore > match.awayScore ? match.home.id : match.away.id;
}

export function awardPrediction(user: UserStats, match: Match, prediction: Prediction): { user: UserStats; result: AwardResult } {
  const beforeLevel = user.level;
  const notes: string[] = [];
  let xpAwarded = 25;
  let streak = user.streak;
  let correctWinners = user.correctWinners;
  let perfectScores = user.perfectScores;
  let comebackHits = user.comebackHits;

  const actualWinner = winnerId(match);
  const gotWinner = prediction.winnerTeamId === actualWinner;
  const gotScore = prediction.homeScore === match.homeScore && prediction.awayScore === match.awayScore;
  const gotMvp = match.mvp && prediction.mvp === match.mvp;
  const predictedTeam = prediction.winnerTeamId === match.home.id ? match.home : match.away;
  const opponent = prediction.winnerTeamId === match.home.id ? match.away : match.home;
  const underdogHit = gotWinner && predictedTeam && opponent && predictedTeam.power + 6 < opponent.power;

  if (gotWinner) {
    xpAwarded += 75;
    streak += 1;
    correctWinners += 1;
    notes.push("Winner prediction hit");
  } else {
    streak = 0;
    notes.push("Streak reset");
  }

  if (gotScore) {
    xpAwarded += 120;
    perfectScores += 1;
    notes.push("Exact score bonus");
  }

  if (gotMvp) {
    xpAwarded += 45;
    notes.push("MVP call landed");
  }

  if (underdogHit) {
    xpAwarded += 80;
    comebackHits += 1;
    notes.push("Underdog bonus");
  }

  const badges = new Set(user.badges);
  const newBadges: BadgeId[] = [];
  const unlock = (badge: BadgeId, condition: boolean) => {
    if (condition && !badges.has(badge)) {
      badges.add(badge);
      newBadges.push(badge);
      notes.push(`Unlocked ${badgeMeta[badge].name}`);
    }
  };

  const predictions = user.predictions + 1;
  unlock("streak-master", streak >= 3);
  unlock("perfect-predictor", gotScore || perfectScores > 0);
  unlock("comeback-king", underdogHit || comebackHits > 0);
  unlock("tournament-grinder", predictions >= 8);

  const xp = user.xp + xpAwarded;
  const nextUser: UserStats = {
    ...user,
    xp,
    level: levelFromXp(xp),
    streak,
    bestStreak: Math.max(user.bestStreak, streak),
    predictions,
    correctWinners,
    perfectScores,
    comebackHits,
    badges: Array.from(badges),
    movement: xpAwarded > 120 ? 1 : 0,
    lastActive: Date.now(),
    history: [`+${xpAwarded} XP from ${match.home.short} vs ${match.away.short}`, ...user.history].slice(0, 8)
  };

  return {
    user: nextUser,
    result: {
      xpAwarded,
      newBadges,
      leveledUp: nextUser.level > beforeLevel,
      notes
    }
  };
}

export function standings(matches: Match[]) {
  const table = new Map<string, { team: string; short: string; played: number; wins: number; gd: number; pts: number }>();
  for (const match of matches) {
    for (const team of [match.home, match.away]) {
      if (!table.has(team.id)) table.set(team.id, { team: team.name, short: team.short, played: 0, wins: 0, gd: 0, pts: 0 });
    }
    if (match.status !== "completed") continue;
    const home = table.get(match.home.id)!;
    const away = table.get(match.away.id)!;
    home.played += 1;
    away.played += 1;
    home.gd += match.homeScore - match.awayScore;
    away.gd += match.awayScore - match.homeScore;
    if (match.homeScore > match.awayScore) {
      home.wins += 1;
      home.pts += 3;
    } else if (match.awayScore > match.homeScore) {
      away.wins += 1;
      away.pts += 3;
    } else {
      home.pts += 1;
      away.pts += 1;
    }
  }
  return Array.from(table.values()).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.wins - a.wins);
}
