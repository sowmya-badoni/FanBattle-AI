import type { BadgeId, Match, Team, UserStats } from "@/lib/types";

export const teams: Team[] = [
  { id: "falcons", name: "Mumbai Falcons", short: "MUM", color: "#22d3ee", power: 91 },
  { id: "titans", name: "Delhi Titans", short: "DEL", color: "#f97316", power: 84 },
  { id: "royals", name: "Jaipur Royals", short: "JAI", color: "#a78bfa", power: 79 },
  { id: "rangers", name: "Bengaluru Rangers", short: "BLR", color: "#34d399", power: 88 },
  { id: "strikers", name: "Chennai Strikers", short: "CHE", color: "#facc15", power: 82 },
  { id: "waves", name: "Goa Waves", short: "GOA", color: "#fb7185", power: 74 }
];

export const mvpPool = [
  "Aarav Mehta",
  "Kabir Rao",
  "Dev Malik",
  "Rohan Suri",
  "Ishaan Khan",
  "Neel Varma",
  "Arjun Nair",
  "Vivaan Shah"
];

export const badgeMeta: Record<BadgeId, { name: string; detail: string }> = {
  "streak-master": { name: "Streak Master", detail: "Hit a 3-match prediction streak." },
  "perfect-predictor": { name: "Perfect Predictor", detail: "Nail an exact scoreline." },
  "comeback-king": { name: "Comeback King", detail: "Correctly back an underdog winner." },
  "tournament-grinder": { name: "Tournament Grinder", detail: "Submit 8 tournament predictions." }
};

export const seedUsers: UserStats[] = [
  {
    uid: "demo-ria",
    displayName: "Ria",
    xp: 820,
    level: 4,
    streak: 2,
    bestStreak: 5,
    predictions: 10,
    correctWinners: 7,
    perfectScores: 1,
    comebackHits: 1,
    badges: ["perfect-predictor", "comeback-king"],
    lastActive: Date.now(),
    movement: 1,
    history: ["Won +120 XP for a perfect score"]
  },
  {
    uid: "demo-zain",
    displayName: "Zain",
    xp: 690,
    level: 3,
    streak: 4,
    bestStreak: 4,
    predictions: 9,
    correctWinners: 6,
    perfectScores: 0,
    comebackHits: 0,
    badges: ["streak-master"],
    lastActive: Date.now(),
    movement: -1,
    history: ["Four-match streak is glowing"]
  },
  {
    uid: "demo-nova",
    displayName: "Nova",
    xp: 540,
    level: 3,
    streak: 1,
    bestStreak: 2,
    predictions: 6,
    correctWinners: 3,
    perfectScores: 0,
    comebackHits: 1,
    badges: ["comeback-king"],
    lastActive: Date.now(),
    movement: 2,
    history: ["Backed an underdog"]
  }
];

export function createFixtureRound(offset = 0): Match[] {
  const now = Date.now();
  return [
    makeMatch("match-1", teams[0], teams[5], now + offset + 12000),
    makeMatch("match-2", teams[1], teams[4], now + offset + 26000),
    makeMatch("match-3", teams[2], teams[3], now + offset + 40000),
    makeMatch("match-4", teams[0], teams[3], now + offset + 54000),
    makeMatch("match-5", teams[4], teams[5], now + offset + 68000),
    makeMatch("match-6", teams[1], teams[2], now + offset + 82000)
  ];
}

function makeMatch(id: string, home: Team, away: Team, startsAt: number): Match {
  return {
    id,
    home,
    away,
    startsAt,
    minute: 0,
    homeScore: 0,
    awayScore: 0,
    status: "scheduled",
    events: []
  };
}
