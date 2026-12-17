'use client';

import type { FixtureItem, Group10Payload } from '@/lib/types';
import {
  formatShortDate,
  formatTeamTeletext,
  formatTeletextDate,
  getMadridDateTime,
  getRoundPrimaryDate,
  isFixtureProvisional,
  isRoundProvisional,
} from '@/lib/teletext-format';

interface Props {
  data: Group10Payload;
  round: number;
  onSelectMatch: (fixture: FixtureItem, matchIndex: number) => void;
  onGoPage: (page: number) => void;
}

export function Page203Upcoming({ data, round, onSelectMatch, onGoPage }: Props) {
  const roundFixtures = data.fixtures.filter((f) => f.round === round);
  const posByTeam = new Map(data.standings.map((s) => [s.teamId, s.position]));
  const isProvisionalSchedule = isRoundProvisional(round, data.fixtures);
  const hasAnyProvisional = roundFixtures.some((fx) => isFixtureProvisional(fx, data.fixtures));
  const primaryDate = isProvisionalSchedule
    ? 'POR CONFIRMAR'
    : formatTeletextDate(getRoundPrimaryDate(roundFixtures));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      <div className="ttx-jornada-banner">
        <span className="ttx-double c-yellow">PRÓX. JORNADA {round}</span>
        <span className={`ttx-double ${isProvisionalSchedule ? 'c-magenta' : 'c-green'}`}>
          {primaryDate}
        </span>
      </div>

      <div className="ttx-results-header">
        <span>Encuentros (Pos. tabla)</span>
        <span>Fecha / Hora (ESP)</span>
      </div>

      <div className="ttx-results-list">
        {roundFixtures.length === 0 ? (
          <div className="c-yellow" style={{ padding: '24px 8px', textAlign: 'center' }}>
            NO HAY PARTIDOS PROGRAMADOS PARA LA JORNADA {round}
          </div>
        ) : (
          roundFixtures.map((fx, idx) => {
            const rowColor = idx % 2 === 0 ? 'c-white' : 'c-cyan';
            const hPos = posByTeam.get(fx.homeTeamId);
            const aPos = posByTeam.get(fx.awayTeamId);
            const madrid = getMadridDateTime(fx.kickoffUtc, fx.matchDate, fx.matchTime);
            const fxProvisional = isFixtureProvisional(fx, data.fixtures);
            return (
              <button
                key={fx.id}
                type="button"
                className={`ttx-match-row ${rowColor}`}
                style={{
                  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 6.5ch 5.5ch',
                }}
                onClick={() => onSelectMatch(fx, idx)}
              >
                <span className="ttx-team-cell">
                  {hPos ? <span className="c-yellow">{hPos}º </span> : null}
                  {formatTeamTeletext(fx.homeTeamName, 13)}
                </span>
                <span className="ttx-team-cell">
                  {aPos ? <span className="c-yellow">{aPos}º </span> : null}
                  {formatTeamTeletext(fx.awayTeamName, 13)}
                </span>
                <span className={`ttx-num ${fxProvisional ? 'c-magenta' : 'c-green'}`}>
                  {fxProvisional ? 'PEND.' : formatShortDate(madrid.isoDate)}
                </span>
                <span className={`ttx-status-cell ${fxProvisional ? 'c-magenta' : 'c-yellow'}`}>
                  {fxProvisional ? 'S/H' : madrid.time}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <div className="ttx-info-strip bg-white c-blue">
          <span>
            {hasAnyProvisional
              ? 'PEND. / S/H = FECHA Y HORA SIN CONFIRMAR EN GOAL API'
              : 'USA SUBPÁGINAS (◄◄ ►►) PARA VER OTRAS JORNADAS'}
          </span>
          <span className="c-red">J.{round}/{data.totalRounds}</span>
        </div>

        <button
          type="button"
          className="ttx-strip-link bg-blue c-yellow"
          onClick={() => onGoPage(201)}
        >
          <span>RESULTADOS ÚLTIMA JORNADA ({data.currentRound})</span>
          <span className="ttx-dots" style={{ margin: '0 8px' }} />
          <span>201</span>
        </button>
      </div>
    </div>
  );
}
