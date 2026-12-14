'use client';

import type { FixtureItem, Group10Payload, StandingRow } from '@/lib/types';
import {
  formatShortDate,
  formatTeamTeletext,
  getMadridDateTime,
  getTeamForm,
  isRoundProvisional,
  normalizeTeamDisplayName,
} from '@/lib/teletext-format';

interface Props {
  data: Group10Payload;
  team: StandingRow;
  onSelectMatch: (fixture: FixtureItem) => void;
  onGoPage: (page: number) => void;
}

export function PageTeamDetail({ data, team, onSelectMatch, onGoPage }: Props) {
  const form = getTeamForm(team.teamId, data.fixtures, 5);
  const teamFixtures = data.fixtures.filter(
    (f) => f.homeTeamId === team.teamId || f.awayTeamId === team.teamId
  );

  const recentMatches = teamFixtures
    .filter((f) => f.status === 'FINISHED' || f.isLive)
    .sort((a, b) => b.round - a.round)
    .slice(0, 4);

  const nextMatches = teamFixtures
    .filter((f) => f.status === 'SCHEDULED')
    .sort((a, b) => a.round - b.round)
    .slice(0, 3);

  const zoneLabel =
    team.zone === 'promotion'
      ? { text: 'ASCENSO DIRECTO', cls: 'c-cyan' }
      : team.zone === 'playoff'
        ? { text: 'PLAY-OFF ASCENSO', cls: 'c-green' }
        : team.zone === 'relegation'
          ? { text: 'ZONA DESCENSO', cls: 'c-red' }
          : { text: 'PERMANENCIA', cls: 'c-yellow' };

  const diff = team.gf - team.ga;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '7px', flex: 1 }}>
      {/* Team Banner */}
      <div className="bg-blue" style={{ padding: '4px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '6px' }}>
        <span className="ttx-double c-yellow">
          {team.position}º {normalizeTeamDisplayName(team.teamName).toUpperCase()}
        </span>
        <span className={`ttx-double ${zoneLabel.cls}`}>{team.points} PT</span>
      </div>

      {/* Zone + Form Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px', padding: '0 6px' }}>
        <span className={zoneLabel.cls}>
          {zoneLabel.text} · DG {diff >= 0 ? `+${diff}` : diff}
        </span>
        <span>
          <span className="c-white">RACHA: </span>
          {form.length === 0 ? (
            <span className="c-cyan">---</span>
          ) : (
            form.map((r, i) => (
              <span key={i} className={`form-badge form-${r}`}>
                {r}
              </span>
            ))
          )}
        </span>
      </div>

      {/* General / Home / Away Mini Table */}
      <div>
        <div
          className="bg-white c-black"
          style={{
            display: 'grid',
            gridTemplateColumns: '11ch repeat(7, 1fr)',
            padding: '2px 6px',
          }}
        >
          <span className="c-blue">BALANCE</span>
          <span className="ttx-num">PT</span>
          <span className="ttx-num">J</span>
          <span className="ttx-num">G</span>
          <span className="ttx-num">E</span>
          <span className="ttx-num">P</span>
          <span className="ttx-num">GF</span>
          <span className="ttx-num">GC</span>
        </div>
        {[
          { label: 'TOTAL', stats: team, cls: 'c-yellow' },
          { label: 'LOCAL', stats: team.home, cls: 'c-white' },
          { label: 'VISITANTE', stats: team.away, cls: 'c-cyan' },
        ].map((row) => (
          <div
            key={row.label}
            className={row.cls}
            style={{
              display: 'grid',
              gridTemplateColumns: '11ch repeat(7, 1fr)',
              padding: '1px 6px',
            }}
          >
            <span>{row.label}</span>
            <span className="ttx-num">{row.stats.points}</span>
            <span className="ttx-num">{row.stats.played}</span>
            <span className="ttx-num">{row.stats.won}</span>
            <span className="ttx-num">{row.stats.drawn}</span>
            <span className="ttx-num">{row.stats.lost}</span>
            <span className="ttx-num">{row.stats.gf}</span>
            <span className="ttx-num">{row.stats.ga}</span>
          </div>
        ))}
      </div>

      {/* Recent Results */}
      <div>
        <div className="bg-blue c-white" style={{ padding: '1px 8px' }}>
          ÚLTIMOS RESULTADOS
        </div>
        {recentMatches.map((fx, idx) => (
          <button
            key={fx.id}
            type="button"
            className={`ttx-match-row ${idx % 2 === 0 ? 'c-white' : 'c-cyan'}`}
            style={{ gridTemplateColumns: '4.2ch minmax(0, 1fr) minmax(0, 1fr) 2.2ch 2.2ch' }}
            onClick={() => onSelectMatch(fx)}
          >
            <span className="c-yellow">J{fx.round}</span>
            <span className="ttx-team-cell">{formatTeamTeletext(fx.homeTeamName, 13)}</span>
            <span className="ttx-team-cell">{formatTeamTeletext(fx.awayTeamName, 13)}</span>
            <span className="ttx-score-cell">{fx.homeScore ?? '-'}</span>
            <span className="ttx-score-cell">{fx.awayScore ?? '-'}</span>
          </button>
        ))}
      </div>

      {/* Upcoming Matches */}
      {nextMatches.length > 0 && (
        <div>
          <div className="bg-blue c-yellow" style={{ padding: '1px 8px' }}>
            PRÓXIMOS PARTIDOS
          </div>
          {nextMatches.map((fx, idx) => {
            const prov = isRoundProvisional(fx.round, data.fixtures);
            const madrid = getMadridDateTime(fx.kickoffUtc, fx.matchDate, fx.matchTime);
            return (
              <button
                key={fx.id}
                type="button"
                className={`ttx-match-row ${idx % 2 === 0 ? 'c-white' : 'c-cyan'}`}
                style={{ gridTemplateColumns: '4.2ch minmax(0, 1fr) minmax(0, 1fr) 6ch' }}
                onClick={() => onSelectMatch(fx)}
              >
                <span className="c-green">J{fx.round}</span>
                <span className="ttx-team-cell">{formatTeamTeletext(fx.homeTeamName, 13)}</span>
                <span className="ttx-team-cell">{formatTeamTeletext(fx.awayTeamName, 13)}</span>
                <span className={`ttx-status-cell ${prov ? 'c-magenta' : 'c-yellow'}`}>
                  {prov ? 'PEND.' : formatShortDate(madrid.isoDate)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <button
        type="button"
        className="ttx-strip-link bg-white c-blue"
        onClick={() => onGoPage(202)}
        style={{ marginTop: 'auto' }}
      >
        <span>◄ VOLVER A CLASIFICACIÓN GRUPO 10</span>
        <span className="c-black">202</span>
      </button>
    </div>
  );
}
