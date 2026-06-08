import { getThirdPlaceMatrixRow, THIRD_PLACE_SLOT_ORDER } from '../data/thirdPlaceMatrix';
import { GROUPS, MATCHES, TEAMS_BY_ID } from '../data/tournament';
import type {
  Conflict,
  GroupCode,
  GroupMatch,
  ManualGroupRankings,
  GroupResolution,
  KnockoutPick,
  Score,
  ScoresByMatch,
  Standing,
  TeamId,
  ThirdResolution,
} from '../types';

export type RankedResult = {
  standings: Standing[];
  conflicts: Conflict[];
};

export type KnockoutMatch = {
  id: number;
  round: 'Round of 32' | 'Round of 16' | 'Quarter-finals' | 'Semi-finals' | 'Third place' | 'Final';
  a?: TeamId;
  b?: TeamId;
  labelA: string;
  labelB: string;
};

const numberScore = (score?: Score) =>
  score && score.home !== '' && score.away !== '' ? ({ home: Number(score.home), away: Number(score.away) } as const) : null;

const baseStanding = (teamId: TeamId): Standing => ({
  team: TEAMS_BY_ID[teamId],
  played: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  goalsFor: 0,
  goalsAgainst: 0,
  goalDifference: 0,
  points: 0,
});

function applyMatch(standings: Map<TeamId, Standing>, match: GroupMatch, score: { home: number; away: number }) {
  const home = standings.get(match.home)!;
  const away = standings.get(match.away)!;

  home.played += 1;
  away.played += 1;
  home.goalsFor += score.home;
  home.goalsAgainst += score.away;
  away.goalsFor += score.away;
  away.goalsAgainst += score.home;

  if (score.home > score.away) {
    home.wins += 1;
    away.losses += 1;
    home.points += 3;
  } else if (score.home < score.away) {
    away.wins += 1;
    home.losses += 1;
    away.points += 3;
  } else {
    home.draws += 1;
    away.draws += 1;
    home.points += 1;
    away.points += 1;
  }

  home.goalDifference = home.goalsFor - home.goalsAgainst;
  away.goalDifference = away.goalsFor - away.goalsAgainst;
}

export function calculateRawStandings(group: GroupCode, scores: ScoresByMatch): Standing[] {
  const groupTeams = GROUPS.includes(group)
    ? ([1, 2, 3, 4].map((position) => `${group}${position}`) as TeamId[])
    : [];
  const standings = new Map(groupTeams.map((teamId) => [teamId, baseStanding(teamId)]));

  MATCHES.filter((match) => match.group === group).forEach((match) => {
    const score = numberScore(scores[match.id]);
    if (score) {
      applyMatch(standings, match, score);
    }
  });

  return [...standings.values()];
}

function miniTable(teamIds: TeamId[], scores: ScoresByMatch) {
  const standings = new Map(teamIds.map((teamId) => [teamId, baseStanding(teamId)]));
  MATCHES.filter((match) => teamIds.includes(match.home) && teamIds.includes(match.away)).forEach((match) => {
    const score = numberScore(scores[match.id]);
    if (score) {
      applyMatch(standings, match, score);
    }
  });
  return standings;
}

function groupSortedBuckets<T>(items: T[], keyFn: (item: T) => string) {
  const order: string[] = [];
  const groups = items.reduce<Record<string, T[]>>((grouped, item) => {
    const key = keyFn(item);
    if (!grouped[key]) {
      order.push(key);
    }
    grouped[key] = [...(grouped[key] ?? []), item];
    return grouped;
  }, {});

  return order.map((key) => groups[key]);
}

function rankByCriteria(
  teams: Standing[],
  criteria: Array<(standing: Standing) => number>,
): Array<{ teams: Standing[]; tied: boolean }> {
  const sorted = [...teams].sort((a, b) => {
    for (const criterion of criteria) {
      const diff = criterion(b) - criterion(a);
      if (diff !== 0) return diff;
    }
    return a.team.name.localeCompare(b.team.name);
  });

  return groupSortedBuckets(sorted, (standing) => criteria.map((criterion) => criterion(standing)).join('|')).map(
    (bucket) => ({ teams: bucket, tied: bucket.length > 1 }),
  );
}

function rankSamePointTeams(
  teams: Standing[],
  scores: ScoresByMatch,
  resolution: GroupResolution,
  conflictPrefix: string,
): RankedResult {
  if (teams.length <= 1) {
    return { standings: teams, conflicts: [] };
  }

  const h2h = miniTable(
    teams.map((standing) => standing.team.id),
    scores,
  );
  const h2hBuckets = rankByCriteria(teams, [
    (standing) => h2h.get(standing.team.id)!.points,
    (standing) => h2h.get(standing.team.id)!.goalDifference,
    (standing) => h2h.get(standing.team.id)!.goalsFor,
  ]);

  if (h2hBuckets.length > 1) {
    const parts = h2hBuckets.map((bucket, index) =>
      bucket.tied
        ? rankSamePointTeams(bucket.teams, scores, resolution, `${conflictPrefix}-${index}`)
        : { standings: bucket.teams, conflicts: [] },
    );
    return {
      standings: parts.flatMap((part) => part.standings),
      conflicts: parts.flatMap((part) => part.conflicts),
    };
  }

  const overallBuckets = rankByCriteria(teams, [
    (standing) => standing.goalDifference,
    (standing) => standing.goalsFor,
  ]);

  const standings: Standing[] = [];
  const conflicts: Conflict[] = [];

  overallBuckets.forEach((bucket, index) => {
    if (!bucket.tied) {
      standings.push(...bucket.teams);
      return;
    }

    const resolved = [...bucket.teams].sort((a, b) => {
      const aRank = resolution[a.team.id] ?? Number.POSITIVE_INFINITY;
      const bRank = resolution[b.team.id] ?? Number.POSITIVE_INFINITY;
      return aRank - bRank || a.team.name.localeCompare(b.team.name);
    });
    standings.push(...resolved);
    conflicts.push({
      id: `${conflictPrefix}-${index}`,
      title: `Group ${bucket.teams[0].team.group} tie`,
      description: 'These teams are still tied after score-based FIFA tiebreakers. Use your preferred order below.',
      standings: bucket.teams,
      scope: 'group',
    });
  });

  return { standings, conflicts };
}

export function rankGroup(group: GroupCode, scores: ScoresByMatch, resolution: GroupResolution = {}): RankedResult {
  const raw = calculateRawStandings(group, scores);
  const pointBuckets = rankByCriteria(raw, [(standing) => standing.points]);
  const parts = pointBuckets.map((bucket, index) =>
    bucket.tied ? rankSamePointTeams(bucket.teams, scores, resolution, `${group}-${index}`) : { standings: bucket.teams, conflicts: [] },
  );

  return {
    standings: parts.flatMap((part) => part.standings),
    conflicts: parts.flatMap((part) => part.conflicts),
  };
}

export function rankAllGroups(scores: ScoresByMatch, resolutions: Record<GroupCode, GroupResolution>) {
  return Object.fromEntries(GROUPS.map((group) => [group, rankGroup(group, scores, resolutions[group] ?? {})])) as Record<
    GroupCode,
    RankedResult
  >;
}

export function rankManualGroups(rankings: ManualGroupRankings): Record<GroupCode, RankedResult> {
  return GROUPS.reduce(
    (results, group) => {
      const fallback = [1, 2, 3, 4].map((position) => `${group}${position}` as TeamId);
      const seen = new Set<TeamId>();
      const order = [...(rankings[group] ?? []), ...fallback].filter((teamId) => {
        if (seen.has(teamId) || TEAMS_BY_ID[teamId]?.group !== group) return false;
        seen.add(teamId);
        return true;
      });

      results[group] = {
        standings: order.map((teamId) => baseStanding(teamId)),
        conflicts: [],
      };
      return results;
    },
    {} as Record<GroupCode, RankedResult>,
  );
}

export function rankManualThirds(groupResults: Record<GroupCode, RankedResult>, ranking: TeamId[] = []): RankedResult {
  const thirds = GROUPS.map((group) => groupResults[group].standings[2]).filter(Boolean);
  const thirdIds = new Set(thirds.map((standing) => standing.team.id));
  const byTeam = new Map(thirds.map((standing) => [standing.team.id, standing]));
  const seen = new Set<TeamId>();
  const orderedIds = [...ranking, ...thirds.map((standing) => standing.team.id)].filter((teamId) => {
    if (!thirdIds.has(teamId) || seen.has(teamId)) return false;
    seen.add(teamId);
    return true;
  });

  return {
    standings: orderedIds.map((teamId) => byTeam.get(teamId)).filter((standing): standing is Standing => Boolean(standing)),
    conflicts: [],
  };
}

export function rankThirds(groupResults: Record<GroupCode, RankedResult>, resolution: ThirdResolution = {}): RankedResult {
  const thirds = GROUPS.map((group) => groupResults[group].standings[2]).filter(Boolean);
  const buckets = rankByCriteria(thirds, [
    (standing) => standing.points,
    (standing) => standing.goalDifference,
    (standing) => standing.goalsFor,
  ]);

  const standings: Standing[] = [];
  const conflicts: Conflict[] = [];

  buckets.forEach((bucket, index) => {
    if (!bucket.tied) {
      standings.push(...bucket.teams);
      return;
    }

    const resolved = [...bucket.teams].sort((a, b) => {
      const aRank = resolution[a.team.group] ?? Number.POSITIVE_INFINITY;
      const bRank = resolution[b.team.group] ?? Number.POSITIVE_INFINITY;
      return aRank - bRank || a.team.group.localeCompare(b.team.group);
    });
    standings.push(...resolved);

    conflicts.push({
      id: `thirds-${index}`,
      title: 'Third-place table tie',
      description: 'These teams are still tied after score-based FIFA third-place tiebreakers. Use your preferred order below.',
      standings: bucket.teams,
      scope: 'thirds',
    });
  });

  return { standings, conflicts };
}

export function scoresCompleteForGroup(group: GroupCode, scores: ScoresByMatch) {
  return MATCHES.filter((match) => match.group === group).every((match) => numberScore(scores[match.id]));
}

const placement = (groupResults: Record<GroupCode, RankedResult>, group: GroupCode, position: number) =>
  groupResults[group].standings[position - 1]?.team.id;

function winnerOf(matchId: number, matches: Record<number, KnockoutMatch>, picks: KnockoutPick) {
  return picks[matchId] ?? undefined;
}

function makeMatch(id: number, round: KnockoutMatch['round'], a: TeamId | undefined, b: TeamId | undefined, labelA: string, labelB: string) {
  return { id, round, a, b, labelA, labelB };
}

export function buildKnockout(
  groupResults: Record<GroupCode, RankedResult>,
  thirdResults: RankedResult,
  picks: KnockoutPick,
): KnockoutMatch[] {
  const qualifiedThirds = thirdResults.standings.slice(0, 8);
  const matrixRow = getThirdPlaceMatrixRow(qualifiedThirds.map((standing) => standing.team.group));
  const thirdsBySlot = new Map<string, TeamId>();

  matrixRow?.forEach((thirdSlot, index) => {
    const winnerSlot = THIRD_PLACE_SLOT_ORDER[index];
    const group = thirdSlot.slice(1) as GroupCode;
    const team = qualifiedThirds.find((standing) => standing.team.group === group)?.team.id;
    if (team) {
      thirdsBySlot.set(winnerSlot, team);
    }
  });

  const matches: Record<number, KnockoutMatch> = {};
  matches[73] = makeMatch(73, 'Round of 32', placement(groupResults, 'A', 2), placement(groupResults, 'B', 2), '2A', '2B');
  matches[74] = makeMatch(74, 'Round of 32', placement(groupResults, 'E', 1), thirdsBySlot.get('1E'), '1E', '3rd');
  matches[75] = makeMatch(75, 'Round of 32', placement(groupResults, 'F', 1), placement(groupResults, 'C', 2), '1F', '2C');
  matches[76] = makeMatch(76, 'Round of 32', placement(groupResults, 'C', 1), placement(groupResults, 'F', 2), '1C', '2F');
  matches[77] = makeMatch(77, 'Round of 32', placement(groupResults, 'I', 1), thirdsBySlot.get('1I'), '1I', '3rd');
  matches[78] = makeMatch(78, 'Round of 32', placement(groupResults, 'E', 2), placement(groupResults, 'I', 2), '2E', '2I');
  matches[79] = makeMatch(79, 'Round of 32', placement(groupResults, 'A', 1), thirdsBySlot.get('1A'), '1A', '3rd');
  matches[80] = makeMatch(80, 'Round of 32', placement(groupResults, 'L', 1), thirdsBySlot.get('1L'), '1L', '3rd');
  matches[81] = makeMatch(81, 'Round of 32', placement(groupResults, 'D', 1), thirdsBySlot.get('1D'), '1D', '3rd');
  matches[82] = makeMatch(82, 'Round of 32', placement(groupResults, 'G', 1), thirdsBySlot.get('1G'), '1G', '3rd');
  matches[83] = makeMatch(83, 'Round of 32', placement(groupResults, 'K', 2), placement(groupResults, 'L', 2), '2K', '2L');
  matches[84] = makeMatch(84, 'Round of 32', placement(groupResults, 'H', 1), placement(groupResults, 'J', 2), '1H', '2J');
  matches[85] = makeMatch(85, 'Round of 32', placement(groupResults, 'B', 1), thirdsBySlot.get('1B'), '1B', '3rd');
  matches[86] = makeMatch(86, 'Round of 32', placement(groupResults, 'J', 1), placement(groupResults, 'H', 2), '1J', '2H');
  matches[87] = makeMatch(87, 'Round of 32', placement(groupResults, 'K', 1), thirdsBySlot.get('1K'), '1K', '3rd');
  matches[88] = makeMatch(88, 'Round of 32', placement(groupResults, 'D', 2), placement(groupResults, 'G', 2), '2D', '2G');

  const future: Array<[number, KnockoutMatch['round'], number, number]> = [
    [89, 'Round of 16', 74, 77],
    [90, 'Round of 16', 73, 75],
    [91, 'Round of 16', 76, 78],
    [92, 'Round of 16', 79, 80],
    [93, 'Round of 16', 83, 84],
    [94, 'Round of 16', 81, 82],
    [95, 'Round of 16', 86, 88],
    [96, 'Round of 16', 85, 87],
    [97, 'Quarter-finals', 89, 90],
    [98, 'Quarter-finals', 93, 94],
    [99, 'Quarter-finals', 91, 92],
    [100, 'Quarter-finals', 95, 96],
    [101, 'Semi-finals', 97, 98],
    [102, 'Semi-finals', 99, 100],
    [104, 'Final', 101, 102],
  ];

  future.forEach(([id, round, aId, bId]) => {
    matches[id] = makeMatch(id, round, winnerOf(aId, matches, picks), winnerOf(bId, matches, picks), `W${aId}`, `W${bId}`);
  });

  matches[103] = makeMatch(103, 'Third place', loserOf(matches[101], picks[101]), loserOf(matches[102], picks[102]), 'L101', 'L102');

  return Object.values(matches).sort((a, b) => a.id - b.id);
}

function loserOf(match: KnockoutMatch, winner?: TeamId) {
  if (!match || !winner) return undefined;
  return match.a === winner ? match.b : match.a;
}

export function teamName(teamId?: TeamId) {
  return teamId ? TEAMS_BY_ID[teamId]?.name ?? teamId : 'TBD';
}

export function teamCode(teamId?: TeamId) {
  return teamId ? TEAMS_BY_ID[teamId]?.code ?? teamId : 'TBD';
}

export function flagUrl(teamId?: TeamId) {
  const code = teamId ? TEAMS_BY_ID[teamId]?.flagCode : undefined;
  return code ? `https://flagcdn.com/${code}.svg` : undefined;
}
