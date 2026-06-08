import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { GROUPS, MATCHES, TEAMS_BY_ID } from './data/tournament';
import {
  buildKnockout,
  calculateRawStandings,
  flagUrl,
  rankAllGroups,
  rankGroup,
  rankManualGroups,
  rankManualThirds,
  rankThirds,
  scoresCompleteForGroup,
  teamCode,
  teamName,
} from './lib/engine';
import type {
  Conflict,
  GroupCode,
  GroupResolution,
  KnockoutPick,
  ManualGroupRankings,
  PredictionMode,
  ScoresByMatch,
  Standing,
  TeamId,
  ThirdResolution,
} from './types';
import './styles.css';

type Screen = 'groups' | 'thirds' | 'knockout' | 'print';

type SavedState = {
  mode: PredictionMode;
  scores: ScoresByMatch;
  manualGroupRankings: ManualGroupRankings;
  manualThirdRanking: TeamId[];
  groupResolutions: Record<GroupCode, GroupResolution>;
  thirdResolution: ThirdResolution;
  picks: KnockoutPick;
  submission: SubmissionInfo;
  groupIndex: number;
  screen: Screen;
};

type SubmissionInfo = {
  name: string;
  email: string;
  phone: string;
  totalGoals: number | '';
  goldenBoot: string;
  goldenBall: string;
  finalHomeScore: number | '';
  finalAwayScore: number | '';
};

const STORAGE_KEY = 'world-cup-bracket-challenge';

const emptySubmission = (): SubmissionInfo => ({
  name: '',
  email: '',
  phone: '',
  totalGoals: '',
  goldenBoot: '',
  goldenBall: '',
  finalHomeScore: '',
  finalAwayScore: '',
});

const emptyGroupResolutions = () =>
  Object.fromEntries(GROUPS.map((group) => [group, {}])) as Record<GroupCode, GroupResolution>;

const defaultGroupRankings = () =>
  Object.fromEntries(
    GROUPS.map((group) => [group, [1, 2, 3, 4].map((position) => `${group}${position}` as TeamId)]),
  ) as ManualGroupRankings;

function loadState(): SavedState {
  const fallback: SavedState = {
    mode: 'scores',
    scores: {},
    manualGroupRankings: defaultGroupRankings(),
    manualThirdRanking: [],
    groupResolutions: emptyGroupResolutions(),
    thirdResolution: {},
    picks: {},
    submission: emptySubmission(),
    groupIndex: 0,
    screen: 'groups',
  };

  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') };
  } catch {
    return fallback;
  }
}

function App() {
  const [mode, setMode] = useState<PredictionMode>(() => loadState().mode ?? 'scores');
  const [scores, setScores] = useState<ScoresByMatch>(() => loadState().scores);
  const [manualGroupRankings, setManualGroupRankings] = useState<ManualGroupRankings>(
    () => ({ ...defaultGroupRankings(), ...(loadState().manualGroupRankings ?? {}) }),
  );
  const [manualThirdRanking, setManualThirdRanking] = useState<TeamId[]>(() => loadState().manualThirdRanking ?? []);
  const [groupResolutions, setGroupResolutions] = useState<Record<GroupCode, GroupResolution>>(
    () => loadState().groupResolutions,
  );
  const [thirdResolution, setThirdResolution] = useState<ThirdResolution>(() => loadState().thirdResolution);
  const [picks, setPicks] = useState<KnockoutPick>(() => loadState().picks);
  const [submission, setSubmission] = useState<SubmissionInfo>(() => loadState().submission ?? emptySubmission());
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [groupIndex, setGroupIndex] = useState(() => loadState().groupIndex);
  const [screen, setScreen] = useState<Screen>(() => loadState().screen);

  const currentGroup = GROUPS[groupIndex];
  const manualGroupResults = useMemo(() => rankManualGroups(manualGroupRankings), [manualGroupRankings]);
  const scoreGroupResults = useMemo(() => rankAllGroups(scores, groupResolutions), [groupResolutions, scores]);
  const allGroupResults = mode === 'rankings' ? manualGroupResults : scoreGroupResults;
  const groupResult = useMemo(
    () => (mode === 'rankings' ? allGroupResults[currentGroup] : rankGroup(currentGroup, scores, groupResolutions[currentGroup] ?? {})),
    [allGroupResults, currentGroup, groupResolutions, mode, scores],
  );
  const thirdResults = useMemo(
    () => (mode === 'rankings' ? rankManualThirds(allGroupResults, manualThirdRanking) : rankThirds(allGroupResults, thirdResolution)),
    [allGroupResults, manualThirdRanking, mode, thirdResolution],
  );
  const knockoutMatches = useMemo(() => buildKnockout(allGroupResults, thirdResults, picks), [allGroupResults, picks, thirdResults]);
  const allGroupsComplete =
    mode === 'rankings'
      ? GROUPS.every((group) => (manualGroupRankings[group] ?? []).length === 4)
      : GROUPS.every((group) => scoresCompleteForGroup(group, scores));
  const groupConflictWarnings = GROUPS.flatMap((group) =>
    mode === 'scores' && scoresCompleteForGroup(group, scores) ? allGroupResults[group].conflicts : [],
  );
  const thirdPlaceReady = allGroupsComplete;
  const visibleThirdConflicts = thirdPlaceReady ? thirdResults.conflicts : [];
  const canBuildBracket = thirdPlaceReady;
  const knockoutComplete = canBuildBracket && knockoutMatches.every((match) => match.a && match.b && picks[match.id]);
  const firstBlockedGroup = GROUPS.find((group) =>
    mode === 'rankings' ? (manualGroupRankings[group] ?? []).length !== 4 : !scoresCompleteForGroup(group, scores),
  );

  useEffect(() => {
    const state: SavedState = {
      mode,
      scores,
      manualGroupRankings,
      manualThirdRanking,
      groupResolutions,
      thirdResolution,
      picks,
      submission,
      groupIndex,
      screen,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [groupIndex, groupResolutions, manualGroupRankings, manualThirdRanking, mode, picks, scores, screen, submission, thirdResolution]);

  useEffect(() => {
    setPicks((current) => {
      const next = { ...current };
      knockoutMatches.forEach((match) => {
        const pick = next[match.id];
        if (pick && pick !== match.a && pick !== match.b) {
          delete next[match.id];
        }
      });
      return next;
    });
  }, [knockoutMatches]);

  const setScore = (matchId: string, side: 'home' | 'away', value: string) => {
    const parsed = value === '' ? '' : Math.max(0, Number(value));
    setScores((current) => ({
      ...current,
      [matchId]: {
        home: current[matchId]?.home ?? '',
        away: current[matchId]?.away ?? '',
        [side]: Number.isNaN(parsed) ? '' : parsed,
      },
    }));
  };

  const reorderGroupConflict = (conflict: Conflict, orderedIds: TeamId[]) => {
    setGroupResolutions((current) => ({
      ...current,
      [currentGroup]: {
        ...(current[currentGroup] ?? {}),
        ...Object.fromEntries(orderedIds.map((teamId, index) => [teamId, index + 1])),
      },
    }));
  };

  const reorderThirdConflict = (conflict: Conflict, orderedIds: TeamId[]) => {
    setThirdResolution((current) => ({
      ...current,
      ...Object.fromEntries(orderedIds.map((teamId, index) => [TEAMS_BY_ID[teamId].group, index + 1])),
    }));
  };

  const moveManualGroupTeam = (group: GroupCode, teamId: TeamId, direction: -1 | 1) => {
    setManualGroupRankings((current) => ({
      ...current,
      [group]: moveTeam(current[group] ?? [], teamId, direction),
    }));
  };

  const moveManualThirdTeam = (teamId: TeamId, direction: -1 | 1) => {
    const currentOrder = rankManualThirds(allGroupResults, manualThirdRanking).standings.map((standing) => standing.team.id);
    setManualThirdRanking(moveTeam(currentOrder, teamId, direction));
  };

  const complete = scoresCompleteForGroup(currentGroup, scores);
  const groupComplete = mode === 'rankings' ? (manualGroupRankings[currentGroup] ?? []).length === 4 : complete;
  const visibleGroupConflicts = complete ? groupResult.conflicts : [];
  const canAdvanceGroup = groupComplete;

  return (
    <main>
      <header className="appHeader noPrint">
        <div>
          <p className="eyebrow">2026 World Cup</p>
          <h1>Bracket Challenge</h1>
        </div>
        <div className="headerControls">
          <div className="modeToggle" aria-label="Prediction mode">
            <button className={mode === 'scores' ? 'active' : ''} onClick={() => setMode('scores')}>
              Predict Scores
            </button>
            <button className={mode === 'rankings' ? 'active' : ''} onClick={() => setMode('rankings')}>
              Rank Teams
            </button>
          </div>
          <nav>
            {(['groups', 'thirds', 'knockout', 'print'] as Screen[]).map((item) => (
              <button key={item} className={screen === item ? 'active' : ''} onClick={() => setScreen(item)}>
                {item === 'thirds' ? '3rds' : item}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {screen === 'groups' && (
        <section className="workspace">
          <aside className="rail noPrint">
            {GROUPS.map((group, index) => {
              const scoreComplete = scoresCompleteForGroup(group, scores);
              const result = mode === 'rankings' ? allGroupResults[group] : rankGroup(group, scores, groupResolutions[group] ?? {});
              const done = mode === 'rankings' ? (manualGroupRankings[group] ?? []).length === 4 : scoreComplete && result.conflicts.length === 0;
              const warning = mode === 'scores' && scoreComplete && result.conflicts.length > 0;
              return (
                <button
                  key={group}
                  className={group === currentGroup ? 'active' : warning ? 'warning' : done ? 'done' : ''}
                  onClick={() => setGroupIndex(index)}
                >
                  {group}
                </button>
              );
            })}
          </aside>

          <section className="panel">
            <div className="sectionHeader">
              <div>
                <p className="eyebrow">Group {currentGroup}</p>
                <h2>{mode === 'rankings' ? 'Rank Teams' : 'Score Predictions'}</h2>
              </div>
              <button
                className="primary"
                disabled={!canAdvanceGroup}
                onClick={() => {
                  if (groupIndex < GROUPS.length - 1) {
                    setGroupIndex(groupIndex + 1);
                  } else {
                    setScreen('thirds');
                  }
                }}
              >
                {groupIndex < GROUPS.length - 1 ? 'Next Group' : 'Third Places'}
              </button>
            </div>

            {mode === 'scores' ? (
              <>
                <div className="matchList">
                  {MATCHES.filter((match) => match.group === currentGroup).map((match) => (
                    <div className="scoreRow" key={match.id}>
                      <TeamLabel teamId={match.home} align="right" />
                      <input
                        min="0"
                        type="number"
                        value={scores[match.id]?.home ?? ''}
                        onChange={(event) => setScore(match.id, 'home', event.target.value)}
                      />
                      <strong>v</strong>
                      <input
                        min="0"
                        type="number"
                        value={scores[match.id]?.away ?? ''}
                        onChange={(event) => setScore(match.id, 'away', event.target.value)}
                      />
                      <TeamLabel teamId={match.away} />
                    </div>
                  ))}
                </div>

                {!complete && <StatusNote title="Finish this group" body="Tie resolution appears after all six scores are entered." />}
                {visibleGroupConflicts.length > 0 && (
                  <StatusNote
                    tone="warning"
                    title="FIFA tiebreaker warning"
                    body="One or more teams are tied after score-based FIFA tiebreakers. Use the arrows in the table to choose the order the bracket should use."
                  />
                )}

                <StandingsTable
                  standings={complete ? groupResult.standings : calculateRawStandings(currentGroup, scores)}
                  conflicts={visibleGroupConflicts}
                  onReorder={reorderGroupConflict}
                />
              </>
            ) : (
              <>
                <StatusNote title="Rank this group" body="Move teams into your predicted 1-4 order. Top two advance; third place enters the third-place ranking." />
                <ManualRankingTable
                  teamIds={manualGroupRankings[currentGroup]}
                  onMove={(teamId, direction) => moveManualGroupTeam(currentGroup, teamId, direction)}
                />
              </>
            )}
          </section>
        </section>
      )}

      {screen === 'thirds' && (
        <section className="panel solo">
          <div className="sectionHeader">
            <div>
              <p className="eyebrow">Third-Place Table</p>
              <h2>Final Qualifiers</h2>
            </div>
            <button className="primary" disabled={!canBuildBracket} onClick={() => setScreen('knockout')}>
              Build Bracket
            </button>
          </div>
          {!thirdPlaceReady && (
              <StatusNote
                title="Groups need attention"
                body={mode === 'rankings' ? 'Rank every group before locking the third-place table.' : 'Complete every group before locking the third-place table.'}
                actionLabel={firstBlockedGroup ? `Go to Group ${firstBlockedGroup}` : undefined}
              onAction={
                firstBlockedGroup
                  ? () => {
                      setGroupIndex(GROUPS.indexOf(firstBlockedGroup));
                      setScreen('groups');
                    }
                  : undefined
              }
            />
          )}
          {thirdPlaceReady && (
            <>
              {mode === 'rankings' ? (
                <StatusNote
                  title="Rank third-place teams"
                  body="Move the twelve third-place teams into your preferred order. The top eight qualify, and FIFA's third-place matrix builds the bracket."
                />
              ) : null}
              {mode === 'scores' && groupConflictWarnings.length > 0 && (
                <StatusNote
                  tone="warning"
                  title="Group tiebreaker warning"
                  body="Some group positions still depend on your manual table order. The bracket will use the current order shown in each group."
                />
              )}
              {mode === 'scores' && visibleThirdConflicts.length > 0 && (
                <StatusNote
                  tone="warning"
                  title="Third-place tiebreaker warning"
                  body="Some third-place teams are tied after score-based FIFA tiebreakers. Use the arrows in the table to choose the order the bracket should use."
                />
              )}
              {mode === 'rankings' ? (
                <ManualRankingTable
                  teamIds={thirdResults.standings.map((standing) => standing.team.id)}
                  showGroup
                  cutoff={8}
                  onMove={moveManualThirdTeam}
                />
              ) : (
                <StandingsTable
                  standings={thirdResults.standings}
                  showGroup
                  cutoff={8}
                  conflicts={visibleThirdConflicts}
                  onReorder={reorderThirdConflict}
                />
              )}
            </>
          )}
        </section>
      )}

      {screen === 'knockout' && (
        <section className="panel solo">
          <div className="sectionHeader">
            <div>
              <p className="eyebrow">Knockout Stage</p>
              <h2>Pick Winners</h2>
            </div>
            <button className="primary" disabled={!knockoutComplete} onClick={() => setScreen('print')}>
              Review
            </button>
          </div>
          {!canBuildBracket && (
              <StatusNote
                title="Bracket not ready"
                body={mode === 'rankings' ? 'Rank every group before choosing knockout winners.' : 'Finish every group prediction before choosing knockout winners.'}
                actionLabel="Go to 3rds"
              onAction={() => setScreen('thirds')}
            />
          )}
          {canBuildBracket && !knockoutComplete && (
            <StatusNote
              title="Complete the knockout bracket"
              body="Pick every winner, including the third-place match, before reviewing the printable PDF."
            />
          )}
          {canBuildBracket && (
            <TraditionalBracket
              matches={knockoutMatches}
              picks={picks}
              onPick={(id, teamId) => setPicks((current) => ({ ...current, [id]: teamId }))}
            />
          )}
        </section>
      )}

      {screen === 'print' && (
        <section className="printSheet">
          <div className="sectionHeader noPrint">
            <div>
              <p className="eyebrow">Final Bracket</p>
              <h2>Print Sheet</h2>
            </div>
            <button className="primary" disabled={!knockoutComplete} onClick={() => setShowPrintModal(true)}>
              Print / Save PDF
            </button>
          </div>
          {!knockoutComplete && (
            <StatusNote
              title="Print sheet not ready"
              body={
                canBuildBracket
                  ? 'Pick every knockout winner, including the third-place match, before printing the final PDF.'
                  : mode === 'rankings'
                    ? 'Rank the groups and build the bracket before printing the final PDF.'
                    : 'Build the bracket before printing the final PDF.'
              }
              actionLabel={canBuildBracket ? 'Go to Knockouts' : 'Go to 3rds'}
              onAction={() => setScreen(canBuildBracket ? 'knockout' : 'thirds')}
            />
          )}
          {knockoutComplete && <PrintableBracket matches={knockoutMatches} picks={picks} submission={submission} />}
        </section>
      )}
      {showPrintModal && (
        <SubmissionModal
          submission={submission}
          setSubmission={setSubmission}
          finalMatch={knockoutMatches.find((match) => match.id === 104)}
          onClose={() => setShowPrintModal(false)}
          onPrint={() => {
            setShowPrintModal(false);
            window.setTimeout(() => window.print(), 0);
          }}
        />
      )}
    </main>
  );
}

function StatusNote({
  title,
  body,
  tone = 'info',
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  tone?: 'info' | 'warning';
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className={`statusNote ${tone} noPrint`}>
      <div>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
      {actionLabel && onAction && <button onClick={onAction}>{actionLabel}</button>}
    </div>
  );
}

function moveTeam(order: TeamId[], teamId: TeamId, direction: -1 | 1) {
  const index = order.indexOf(teamId);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return order;

  const next = [...order];
  [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
  return next;
}

function ManualRankingTable({
  teamIds,
  showGroup = false,
  cutoff,
  onMove,
}: {
  teamIds: TeamId[];
  showGroup?: boolean;
  cutoff?: number;
  onMove: (teamId: TeamId, direction: -1 | 1) => void;
}) {
  return (
    <table className="standings manualRanking">
      <thead>
        <tr>
          <th>#</th>
          {showGroup && <th>Grp</th>}
          <th className="teamColumn">Team</th>
          <th className="tieColumn">Rank</th>
        </tr>
      </thead>
      <tbody>
        {teamIds.map((teamId, index) => (
          <tr key={teamId} className={cutoff && index + 1 <= cutoff ? 'qualified' : ''}>
            <td>{index + 1}</td>
            {showGroup && <td>{TEAMS_BY_ID[teamId].group}</td>}
            <td className="teamColumn">
              <TeamLabel teamId={teamId} />
            </td>
            <td className="tieColumn">
              <div className="tieControls noPrint">
                <button onClick={() => onMove(teamId, -1)} disabled={index === 0}>
                  Up
                </button>
                <button onClick={() => onMove(teamId, 1)} disabled={index === teamIds.length - 1}>
                  Down
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SubmissionModal({
  submission,
  setSubmission,
  finalMatch,
  onClose,
  onPrint,
}: {
  submission: SubmissionInfo;
  setSubmission: React.Dispatch<React.SetStateAction<SubmissionInfo>>;
  finalMatch?: ReturnType<typeof buildKnockout>[number];
  onClose: () => void;
  onPrint: () => void;
}) {
  const setField = <K extends keyof SubmissionInfo>(key: K, value: SubmissionInfo[K]) => {
    setSubmission((current) => ({ ...current, [key]: value }));
  };
  const numberValue = (value: string) => (value === '' ? '' : Math.max(0, Number(value)));

  return (
    <div className="modalBackdrop noPrint" role="dialog" aria-modal="true" aria-labelledby="submission-title">
      <section className="submissionModal">
        <div className="sectionHeader">
          <div>
            <p className="eyebrow">Submission Info</p>
            <h2 id="submission-title">Print Details</h2>
          </div>
          <button onClick={onClose}>Close</button>
        </div>

        <div className="formGrid">
          <label>
            Name
            <input value={submission.name} onChange={(event) => setField('name', event.target.value)} />
          </label>
          <label>
            Email
            <input type="email" value={submission.email} onChange={(event) => setField('email', event.target.value)} />
          </label>
          <label>
            Phone Number
            <input type="tel" value={submission.phone} onChange={(event) => setField('phone', event.target.value)} />
          </label>
          <label>
            Total Tournament Goals
            <input
              min="0"
              type="number"
              value={submission.totalGoals}
              onChange={(event) => setField('totalGoals', numberValue(event.target.value))}
            />
          </label>
          <label>
            Golden Boot Winner
            <input value={submission.goldenBoot} onChange={(event) => setField('goldenBoot', event.target.value)} />
          </label>
          <label>
            Golden Ball Winner
            <input value={submission.goldenBall} onChange={(event) => setField('goldenBall', event.target.value)} />
          </label>
        </div>

        <div className="finalScoreForm">
          <h3>Final Score Prediction</h3>
          <label>
            {teamCode(finalMatch?.a)}
            <input
              min="0"
              type="number"
              value={submission.finalHomeScore}
              onChange={(event) => setField('finalHomeScore', numberValue(event.target.value))}
            />
          </label>
          <label>
            {teamCode(finalMatch?.b)}
            <input
              min="0"
              type="number"
              value={submission.finalAwayScore}
              onChange={(event) => setField('finalAwayScore', numberValue(event.target.value))}
            />
          </label>
        </div>

        <div className="modalActions">
          <button onClick={onClose}>Cancel</button>
          <button className="primary" onClick={onPrint}>
            Add To Sheet & Print
          </button>
        </div>
      </section>
    </div>
  );
}

function StandingsTable({
  standings,
  showGroup = false,
  cutoff,
  conflicts = [],
  onReorder,
}: {
  standings: Standing[];
  showGroup?: boolean;
  cutoff?: number;
  conflicts?: Conflict[];
  onReorder?: (conflict: Conflict, orderedIds: TeamId[]) => void;
}) {
  const conflictKey = conflicts
    .map((conflict) => `${conflict.id}:${conflict.standings.map((standing) => standing.team.id).join(',')}`)
    .join('|');
  const standingsKey = standings.map((standing) => standing.team.id).join('|');
  const [orders, setOrders] = useState<Record<string, TeamId[]>>({});

  useEffect(() => {
    setOrders(
      Object.fromEntries(
        conflicts.map((conflict) => {
          const tiedTeamIds = new Set(conflict.standings.map((standing) => standing.team.id));
          return [conflict.id, standings.filter((standing) => tiedTeamIds.has(standing.team.id)).map((standing) => standing.team.id)];
        }),
      ),
    );
  }, [conflictKey, standingsKey]);

  const conflictByTeam = useMemo(() => {
    const map = new Map<TeamId, Conflict>();
    conflicts.forEach((conflict) => {
      conflict.standings.forEach((standing) => map.set(standing.team.id, conflict));
    });
    return map;
  }, [conflicts]);

  const displayStandings = useMemo(() => {
    if (conflicts.length === 0) return standings;

    const emitted = new Set<string>();
    return standings.flatMap((standing) => {
      const conflict = conflictByTeam.get(standing.team.id);
      if (!conflict) return [standing];
      if (emitted.has(conflict.id)) return [];

      emitted.add(conflict.id);
      const order = orders[conflict.id] ?? conflict.standings.map((conflictStanding) => conflictStanding.team.id);
      const byTeam = new Map(conflict.standings.map((conflictStanding) => [conflictStanding.team.id, conflictStanding]));
      return order.map((teamId) => byTeam.get(teamId)).filter((item): item is Standing => Boolean(item));
    });
  }, [conflictByTeam, conflicts, orders, standings]);

  const move = (conflict: Conflict, teamId: TeamId, direction: -1 | 1) => {
    const order = orders[conflict.id] ?? conflict.standings.map((standing) => standing.team.id);
    const index = order.indexOf(teamId);
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= order.length) return;

    const next = [...order];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    setOrders((current) => ({ ...current, [conflict.id]: next }));
    onReorder?.(conflict, next);
  };

  const hasConflicts = conflicts.length > 0;

  return (
    <table className="standings">
      <thead>
        <tr>
          <th>#</th>
          {showGroup && <th>Grp</th>}
          <th className="teamColumn">Team</th>
          <th>Pts</th>
          <th>GD</th>
          <th>GF</th>
          <th>GA</th>
          {hasConflicts && <th className="tieColumn">Tie</th>}
        </tr>
      </thead>
      <tbody>
        {displayStandings.map((standing, index) => {
          const conflict = conflictByTeam.get(standing.team.id);
          const order = conflict ? orders[conflict.id] ?? conflict.standings.map((conflictStanding) => conflictStanding.team.id) : [];
          const orderIndex = order.indexOf(standing.team.id);
          return (
            <React.Fragment key={standing.team.id}>
              <tr className={`${cutoff && index + 1 <= cutoff ? 'qualified' : ''} ${conflict ? 'tieRow' : ''}`}>
                <td>{index + 1}</td>
                {showGroup && <td>{standing.team.group}</td>}
                <td className="teamColumn">
                  <TeamLabel teamId={standing.team.id} />
                </td>
                <td>{standing.points}</td>
                <td>{standing.goalDifference}</td>
                <td>{standing.goalsFor}</td>
                <td>{standing.goalsAgainst}</td>
                {hasConflicts && (
                  <td className="tieColumn">
                    {conflict && (
                      <div className="tieControls noPrint">
                        <button onClick={() => move(conflict, standing.team.id, -1)} disabled={orderIndex === 0}>
                          Up
                        </button>
                        <button onClick={() => move(conflict, standing.team.id, 1)} disabled={orderIndex === order.length - 1}>
                          Down
                        </button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            </React.Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

function PrintableBracket({
  matches,
  picks,
  submission,
}: {
  matches: ReturnType<typeof buildKnockout>;
  picks: KnockoutPick;
  submission: SubmissionInfo;
}) {
  const finalMatch = matches.find((match) => match.id === 104);

  return (
    <>
      <header className="printHeader">
        <h1>2026 World Cup Bracket Challenge</h1>
        <p>Champion: {teamName(picks[104])}</p>
      </header>

      <section className="submissionSheet">
        <div>
          <span>Name</span>
          <strong>{submission.name || ' '}</strong>
        </div>
        <div>
          <span>Email</span>
          <strong>{submission.email || ' '}</strong>
        </div>
        <div>
          <span>Phone</span>
          <strong>{submission.phone || ' '}</strong>
        </div>
        <div>
          <span>Total Goals</span>
          <strong>{submission.totalGoals === '' ? ' ' : submission.totalGoals}</strong>
        </div>
        <div>
          <span>Golden Boot</span>
          <strong>{submission.goldenBoot || ' '}</strong>
        </div>
        <div>
          <span>Golden Ball</span>
          <strong>{submission.goldenBall || ' '}</strong>
        </div>
        <div>
          <span>Final Score</span>
          <strong>
            {teamCode(finalMatch?.a)} {submission.finalHomeScore === '' ? '_' : submission.finalHomeScore} -{' '}
            {submission.finalAwayScore === '' ? '_' : submission.finalAwayScore} {teamCode(finalMatch?.b)}
          </strong>
        </div>
      </section>

      <TraditionalBracket matches={matches} picks={picks} />
    </>
  );
}

function TeamLabel({
  teamId,
  align = 'left',
  compact = false,
}: {
  teamId?: TeamId;
  align?: 'left' | 'right' | 'center';
  compact?: boolean;
}) {
  const src = flagUrl(teamId);
  const label = compact ? teamCode(teamId) : teamName(teamId);
  const title = teamId ? teamName(teamId) : undefined;
  return (
    <span className={`teamLabel ${align} ${compact ? 'compact' : ''}`} title={title}>
      {align === 'right' && <span>{label}</span>}
      {src && <img src={src} alt="" />}
      {align !== 'right' && <span>{label}</span>}
    </span>
  );
}

function TraditionalBracket({
  matches,
  picks,
  onPick,
}: {
  matches: ReturnType<typeof buildKnockout>;
  picks: KnockoutPick;
  onPick?: (id: number, teamId: TeamId) => void;
}) {
  const byId = Object.fromEntries(matches.map((match) => [match.id, match]));
  const left = [
    { r32: [74, 77], r16: 89, qf: 97 },
    { r32: [73, 75], r16: 90, qf: 97 },
    { r32: [83, 84], r16: 93, qf: 98 },
    { r32: [81, 82], r16: 94, qf: 98 },
  ];
  const right = [
    { r32: [76, 78], r16: 91, qf: 99 },
    { r32: [79, 80], r16: 92, qf: 99 },
    { r32: [86, 88], r16: 95, qf: 100 },
    { r32: [85, 87], r16: 96, qf: 100 },
  ];

  return (
    <div className="traditionalBracket">
      <BracketSide side="left" paths={left} byId={byId} picks={picks} semiId={101} onPick={onPick} />
      <section className="finalStack">
        <h2>Final</h2>
        <BracketMatch match={byId[104]} picks={picks} onPick={onPick} />
        <div className="championBox">
          <span>Champion</span>
          <TeamLabel teamId={picks[104]} align="center" compact />
        </div>
        <h2>Third Place</h2>
        <BracketMatch match={byId[103]} picks={picks} onPick={onPick} />
      </section>
      <BracketSide side="right" paths={right} byId={byId} picks={picks} semiId={102} onPick={onPick} />
    </div>
  );
}

function BracketSide({
  side,
  paths,
  byId,
  picks,
  semiId,
  onPick,
}: {
  side: 'left' | 'right';
  paths: Array<{ r32: number[]; r16: number; qf: number }>;
  byId: Record<number, ReturnType<typeof buildKnockout>[number]>;
  picks: KnockoutPick;
  semiId: number;
  onPick?: (id: number, teamId: TeamId) => void;
}) {
  const columnFor = (roundIndex: number) => {
    const columns = side === 'left' ? [1, 3, 5, 7] : [7, 5, 3, 1];
    return columns[roundIndex];
  };
  const connectorColumnFor = (roundIndex: number) => {
    const columns = side === 'left' ? [2, 4, 6] : [6, 4, 2];
    return columns[roundIndex];
  };
  const cells = [
    ...paths.flatMap((path, pathIndex) =>
      path.r32.map((id, matchIndex) => ({
        id,
        round: 'Round of 32',
        roundIndex: 0,
        row: pathIndex * 4 + matchIndex * 2 + 1,
      })),
    ),
    ...paths.map((path, pathIndex) => ({
      id: path.r16,
      round: 'Round of 16',
      roundIndex: 1,
      row: pathIndex * 4 + 2,
    })),
    ...[...new Set(paths.map((path) => path.qf))].map((id, index) => ({
      id,
      round: 'Quarter-finals',
      roundIndex: 2,
      row: index * 8 + 4,
    })),
    { id: semiId, round: 'Semi-final', roundIndex: 3, row: 8 },
  ];
  const connectors = [
    ...paths.map((path, pathIndex) => ({
      key: `r32-${path.r16}`,
      roundIndex: 0,
      topRow: pathIndex * 4 + 1,
      middleRow: pathIndex * 4 + 2,
      bottomRow: pathIndex * 4 + 3,
    })),
    ...[0, 1].map((pairIndex) => ({
      key: `r16-${pairIndex}`,
      roundIndex: 1,
      topRow: pairIndex * 8 + 2,
      middleRow: pairIndex * 8 + 4,
      bottomRow: pairIndex * 8 + 6,
    })),
    {
      key: 'qf',
      roundIndex: 2,
      topRow: 4,
      middleRow: 8,
      bottomRow: 12,
    },
  ];

  return (
    <section className={`bracketSide ${side}`}>
      {['Round of 32', 'Round of 16', 'Quarter-finals', 'Semi-final'].map((round, index) => (
        <h2 key={round} style={{ gridColumn: columnFor(index), gridRow: 1 }}>
          {round}
        </h2>
      ))}
      {connectors.map((connector) => {
        const start = connector.topRow + 1;
        const end = connector.bottomRow + 3;
        const span = end - start;
        const position = (row: number) => `${(((row + 2 - start) / span) * 100).toFixed(3)}%`;

        return (
          <div
            key={connector.key}
            className="bracketConnector"
            style={
              {
                gridColumn: connectorColumnFor(connector.roundIndex),
                gridRow: `${start} / ${end}`,
                '--top-y': position(connector.topRow),
                '--middle-y': position(connector.middleRow),
                '--bottom-y': position(connector.bottomRow),
              } as React.CSSProperties
            }
          >
            <span className="joinLine top" />
            <span className="joinLine middle" />
            <span className="joinLine bottom" />
            <span className="joinVertical" />
          </div>
        );
      })}
      {cells.map((cell) => (
        <div
          key={cell.id}
          className={`bracketCell r${cell.roundIndex + 1}`}
          style={{
            gridColumn: columnFor(cell.roundIndex),
            gridRow: `${cell.row + 1} / span 2`,
          }}
        >
          <BracketMatch match={byId[cell.id]} picks={picks} onPick={onPick} />
        </div>
      ))}
    </section>
  );
}

function BracketMatch({
  match,
  picks,
  onPick,
}: {
  match?: ReturnType<typeof buildKnockout>[number];
  picks: KnockoutPick;
  onPick?: (id: number, teamId: TeamId) => void;
}) {
  if (!match) return null;

  return (
    <article className="printMatch">
      <span className="matchNo">M{match.id}</span>
      {[match.a, match.b].map((teamId, index) => (
        <button
          key={`${match.id}-${index}`}
          disabled={!teamId || !onPick}
          className={teamId && picks[match.id] === teamId ? 'winnerLine' : ''}
          onClick={() => teamId && onPick?.(match.id, teamId)}
        >
          <TeamLabel teamId={teamId} compact />
        </button>
      ))}
    </article>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
