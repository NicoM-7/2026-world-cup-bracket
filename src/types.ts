export type GroupCode =
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'G'
  | 'H'
  | 'I'
  | 'J'
  | 'K'
  | 'L';

export type TeamId = `${GroupCode}${1 | 2 | 3 | 4}`;
export type ThirdPlaceSlot = `3${GroupCode}`;

export type Team = {
  id: TeamId;
  name: string;
  code: string;
  group: GroupCode;
  fifaRank: number;
  flagCode: string;
};

export type GroupMatch = {
  id: string;
  group: GroupCode;
  home: TeamId;
  away: TeamId;
};

export type Score = {
  home: number | '';
  away: number | '';
};

export type ScoresByMatch = Record<string, Score>;

export type Standing = {
  team: Team;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
};

export type GroupResolution = Partial<Record<TeamId, number>>;
export type ThirdResolution = Partial<Record<GroupCode, number>>;

export type Conflict = {
  id: string;
  title: string;
  description: string;
  standings: Standing[];
  scope: 'group' | 'thirds';
};

export type KnockoutPick = Record<number, TeamId>;
export type PredictionMode = 'scores' | 'rankings';
export type ManualGroupRankings = Record<GroupCode, TeamId[]>;
