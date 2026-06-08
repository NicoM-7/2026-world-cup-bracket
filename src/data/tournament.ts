import type { GroupCode, GroupMatch, Team, TeamId } from '../types';

export const GROUPS: GroupCode[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

export const TEAMS: Team[] = [
  { id: 'A1', group: 'A', name: 'Mexico', code: 'MEX', fifaRank: 15, flagCode: 'mx' },
  { id: 'A2', group: 'A', name: 'South Africa', code: 'RSA', fifaRank: 61, flagCode: 'za' },
  { id: 'A3', group: 'A', name: 'Korea Republic', code: 'KOR', fifaRank: 22, flagCode: 'kr' },
  { id: 'A4', group: 'A', name: 'Czechia', code: 'CZE', fifaRank: 44, flagCode: 'cz' },
  { id: 'B1', group: 'B', name: 'Canada', code: 'CAN', fifaRank: 27, flagCode: 'ca' },
  { id: 'B2', group: 'B', name: 'Bosnia and Herzegovina', code: 'BIH', fifaRank: 75, flagCode: 'ba' },
  { id: 'B3', group: 'B', name: 'Qatar', code: 'QAT', fifaRank: 51, flagCode: 'qa' },
  { id: 'B4', group: 'B', name: 'Switzerland', code: 'SUI', fifaRank: 17, flagCode: 'ch' },
  { id: 'C1', group: 'C', name: 'Brazil', code: 'BRA', fifaRank: 5, flagCode: 'br' },
  { id: 'C2', group: 'C', name: 'Morocco', code: 'MAR', fifaRank: 11, flagCode: 'ma' },
  { id: 'C3', group: 'C', name: 'Haiti', code: 'HAI', fifaRank: 84, flagCode: 'ht' },
  { id: 'C4', group: 'C', name: 'Scotland', code: 'SCO', fifaRank: 36, flagCode: 'gb-sct' },
  { id: 'D1', group: 'D', name: 'United States', code: 'USA', fifaRank: 14, flagCode: 'us' },
  { id: 'D2', group: 'D', name: 'Paraguay', code: 'PAR', fifaRank: 39, flagCode: 'py' },
  { id: 'D3', group: 'D', name: 'Australia', code: 'AUS', fifaRank: 26, flagCode: 'au' },
  { id: 'D4', group: 'D', name: 'Turkiye', code: 'TUR', fifaRank: 28, flagCode: 'tr' },
  { id: 'E1', group: 'E', name: 'Germany', code: 'GER', fifaRank: 9, flagCode: 'de' },
  { id: 'E2', group: 'E', name: 'Curacao', code: 'CUW', fifaRank: 82, flagCode: 'cw' },
  { id: 'E3', group: 'E', name: "Cote d'Ivoire", code: 'CIV', fifaRank: 42, flagCode: 'ci' },
  { id: 'E4', group: 'E', name: 'Ecuador', code: 'ECU', fifaRank: 23, flagCode: 'ec' },
  { id: 'F1', group: 'F', name: 'Netherlands', code: 'NED', fifaRank: 7, flagCode: 'nl' },
  { id: 'F2', group: 'F', name: 'Japan', code: 'JPN', fifaRank: 18, flagCode: 'jp' },
  { id: 'F3', group: 'F', name: 'Sweden', code: 'SWE', fifaRank: 25, flagCode: 'se' },
  { id: 'F4', group: 'F', name: 'Tunisia', code: 'TUN', fifaRank: 40, flagCode: 'tn' },
  { id: 'G1', group: 'G', name: 'Belgium', code: 'BEL', fifaRank: 8, flagCode: 'be' },
  { id: 'G2', group: 'G', name: 'Egypt', code: 'EGY', fifaRank: 34, flagCode: 'eg' },
  { id: 'G3', group: 'G', name: 'IR Iran', code: 'IRN', fifaRank: 20, flagCode: 'ir' },
  { id: 'G4', group: 'G', name: 'New Zealand', code: 'NZL', fifaRank: 86, flagCode: 'nz' },
  { id: 'H1', group: 'H', name: 'Spain', code: 'ESP', fifaRank: 1, flagCode: 'es' },
  { id: 'H2', group: 'H', name: 'Cape Verde', code: 'CPV', fifaRank: 68, flagCode: 'cv' },
  { id: 'H3', group: 'H', name: 'Saudi Arabia', code: 'KSA', fifaRank: 60, flagCode: 'sa' },
  { id: 'H4', group: 'H', name: 'Uruguay', code: 'URU', fifaRank: 16, flagCode: 'uy' },
  { id: 'I1', group: 'I', name: 'France', code: 'FRA', fifaRank: 3, flagCode: 'fr' },
  { id: 'I2', group: 'I', name: 'Senegal', code: 'SEN', fifaRank: 19, flagCode: 'sn' },
  { id: 'I3', group: 'I', name: 'Iraq', code: 'IRQ', fifaRank: 58, flagCode: 'iq' },
  { id: 'I4', group: 'I', name: 'Norway', code: 'NOR', fifaRank: 29, flagCode: 'no' },
  { id: 'J1', group: 'J', name: 'Argentina', code: 'ARG', fifaRank: 2, flagCode: 'ar' },
  { id: 'J2', group: 'J', name: 'Algeria', code: 'ALG', fifaRank: 35, flagCode: 'dz' },
  { id: 'J3', group: 'J', name: 'Austria', code: 'AUT', fifaRank: 24, flagCode: 'at' },
  { id: 'J4', group: 'J', name: 'Jordan', code: 'JOR', fifaRank: 66, flagCode: 'jo' },
  { id: 'K1', group: 'K', name: 'Portugal', code: 'POR', fifaRank: 6, flagCode: 'pt' },
  { id: 'K2', group: 'K', name: 'DR Congo', code: 'COD', fifaRank: 56, flagCode: 'cd' },
  { id: 'K3', group: 'K', name: 'Uzbekistan', code: 'UZB', fifaRank: 50, flagCode: 'uz' },
  { id: 'K4', group: 'K', name: 'Colombia', code: 'COL', fifaRank: 13, flagCode: 'co' },
  { id: 'L1', group: 'L', name: 'England', code: 'ENG', fifaRank: 4, flagCode: 'gb-eng' },
  { id: 'L2', group: 'L', name: 'Croatia', code: 'CRO', fifaRank: 10, flagCode: 'hr' },
  { id: 'L3', group: 'L', name: 'Ghana', code: 'GHA', fifaRank: 72, flagCode: 'gh' },
  { id: 'L4', group: 'L', name: 'Panama', code: 'PAN', fifaRank: 30, flagCode: 'pa' },
];

const MATCH_PATTERN: Array<[1 | 2 | 3 | 4, 1 | 2 | 3 | 4]> = [
  [1, 2],
  [3, 4],
  [1, 3],
  [4, 2],
  [4, 1],
  [2, 3],
];

export const MATCHES: GroupMatch[] = GROUPS.flatMap((group) =>
  MATCH_PATTERN.map(([home, away], index) => ({
    id: `${group}${index + 1}`,
    group,
    home: `${group}${home}` as TeamId,
    away: `${group}${away}` as TeamId,
  })),
);

export const TEAMS_BY_ID = Object.fromEntries(TEAMS.map((team) => [team.id, team])) as Record<TeamId, Team>;
