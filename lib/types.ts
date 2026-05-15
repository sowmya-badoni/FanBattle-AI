export type MatchStatus = "scheduled" | "live" | "completed";

export type Team = {
  id: string;
  name: string;
  short: string;
  color: string;
  power: number;
};

export type Match = {
  id: string;
  home: Team;
  away: Team;
  startsAt: number;
  minute: number;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  mvp?: string;
  events: string[];
};

export type Prediction = {
  id: string;
  userId: string;
  matchId: string;
  winnerTeamId: string;
  homeScore: number;
  awayScore: number;
  mvp: string;
  createdAt: number;
  locked: boolean;
  processed?: boolean;
};

export type BadgeId =
  | "streak-master"
  | "perfect-predictor"
  | "comeback-king"
  | "tournament-grinder";

export type UserStats = {
  uid: string;
  displayName: string;
  photoURL?: string;
  xp: number;
  level: number;
  streak: number;
  bestStreak: number;
  predictions: number;
  correctWinners: number;
  perfectScores: number;
  comebackHits: number;
  badges: BadgeId[];
  lastActive: number;
  movement: number;
  challenge?: AIChallenge;
  history: string[];
};

export type AIChallenge = {
  title: string;
  description: string;
  rewardXp: number;
  focus: "accuracy" | "streak" | "underdog" | "activity";
};

export type AwardResult = {
  xpAwarded: number;
  newBadges: BadgeId[];
  leveledUp: boolean;
  notes: string[];
};
