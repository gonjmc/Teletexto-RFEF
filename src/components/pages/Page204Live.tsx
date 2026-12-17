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
  onSelectMatch: (fixture: FixtureItem, matchIndex: number) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export function Page204Live({ data, onSelectMatch, onRefresh, isRefreshing }: Props) {
  const liveFixtures = data.fixtures.filter((f) => f.isLive);
  const nextFixturesAll = data.nextRound
    ? data.fixtures.filter((f) => f.round === data.nextRound)
    : [];
  const nextFixtures = nextFixturesAll.slice(0, 6);
  const isNextProvisional =
    data.nextRound !== null && isRoundProvisional(data.nextRound, data.fixtures);
  const nextDate = isNextProvisional
    ? 'POR CONFIRMAR'
    : formatTeletextDate(getRoundPrimaryDate(nextFixturesAll));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: '8px' }}>
      <div className="bg-red" style={{ padding: '4px 10px', textAlign: 'center' }}>
        <div className="ttx-double c-yellow">
          {liveFixtures.length > 0 ? (
            <span className="ttx-blink">● DIRECTO GRUPO 10 ●</span>
          ) : (
            'MARCADOR EN DIRECTO'
          )}
        </div>
      </div>

      {liveFixtures.length > 0 ? (
        <>
          <div className="ttx-results-header">
            <span>Partidos en juego</span>
            <span>Marcador / Min</span>
          </div>
          <div className="ttx-results-list">
            {liveFixtures.map((fx, idx) => (
              <button
                key={fx.id}
                type="button"
                className={`ttx-match-row ${idx % 2 === 0 ? 'c-white' : 'c-cyan'}`}
                onClick={() => onSelectMatch(fx, idx)}
              >
                <span className="ttx-team-cell">{formatTeamTeletext(fx.homeTeamName, 14)}</span>
                <span className="ttx-team-cell">{formatTeamTeletext(fx.awayTeamName, 14)}</span>
                <span className="ttx-score-cell c-yellow ttx-blink">{fx.homeScore ?? 0}</span>
                <span className="ttx-score-cell c-yellow ttx-blink">{fx.awayScore ?? 0}</span>
                <span className="ttx-status-cell c-red ttx-blink">{fx.minute || 'JUG'}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div
            className="bg-blue c-white"
            style={{ padding: '8px 10px', textAlign: 'center' }}
          >
            <div className="c-yellow">SIN PARTIDOS EN JUEGO EN ESTE MOMENTO</div>
            <div style={{ fontSize: '0.86em', marginTop: '4px' }}>
              ACTUALIZACIÓN AUTOMÁTICA EN HORARIO DE JORNADA
            </div>
          </div>

          {data.nextRound && nextFixtures.length > 0 && (
            <div>
              <div className="bg-white c-blue" style={{ padding: '2px 8px', display: 'flex', justifyContent: 'space-between' }}>
                <span>PRÓXIMA CITA · JORNADA {data.nextRound}</span>
                <span className="c-black">{nextDate}</span>
              </div>
              <div style={{ marginTop: '4px' }}>
                {nextFixtures.map((fx, idx) => {
                  const madrid = getMadridDateTime(fx.kickoffUtc, fx.matchDate, fx.matchTime);
                  const fxProvisional = isFixtureProvisional(fx, data.fixtures);
                  return (
                    <button
                      key={fx.id}
                      type="button"
                      className={`ttx-match-row ${idx % 2 === 0 ? 'c-white' : 'c-cyan'}`}
                      style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) 6ch 5ch' }}
                      onClick={() => onSelectMatch(fx, idx)}
                    >
                      <span className="ttx-team-cell">{formatTeamTeletext(fx.homeTeamName, 14)}</span>
                      <span className="ttx-team-cell">{formatTeamTeletext(fx.awayTeamName, 14)}</span>
                      <span className={`ttx-num ${fxProvisional ? 'c-magenta' : 'c-green'}`}>
                        {fxProvisional ? 'PEND.' : formatShortDate(madrid.isoDate)}
                      </span>
                      <span className={`ttx-status-cell ${fxProvisional ? 'c-magenta' : 'c-yellow'}`}>
                        {fxProvisional ? 'S/H' : madrid.time}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <button
          type="button"
          className="ttx-strip-link bg-green c-black"
          onClick={onRefresh}
          disabled={isRefreshing}
        >
          <span>{isRefreshing ? 'ACTUALIZANDO SEÑAL...' : 'PULSA AQUÍ PARA ACTUALIZAR MARCADOR'}</span>
          <span>LIVE</span>
        </button>
      </div>
    </div>
  );
}
