'use client';

import type { FixtureItem, Group10Payload } from '@/lib/types';
import {
  formatTeamTeletext,
  formatTeletextDate,
  getMadridDateTime,
  getRoundPrimaryDate,
  isFixtureProvisional,
  isRoundProvisional,
  normalizeTeamDisplayName,
} from '@/lib/teletext-format';

interface Props {
  data: Group10Payload;
  round: number;
  onSelectMatch: (fixture: FixtureItem, matchIndex: number) => void;
  onGoPage: (page: number) => void;
}

export function Page201Results({ data, round, onSelectMatch, onGoPage }: Props) {
  const roundFixtures = data.fixtures.filter((f) => f.round === round);
  const provisional = isRoundProvisional(round, data.fixtures);
  const primaryDate = provisional
    ? 'POR CONFIRMAR'
    : formatTeletextDate(getRoundPrimaryDate(roundFixtures));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      {/* Double-height banner matching Image 2: JORNADA 16   13/DIC/2026 */}
      <div className="ttx-jornada-banner">
        <span className="ttx-double c-yellow">JORNADA {round}</span>
        <span className="ttx-double c-green">{primaryDate}</span>
      </div>

      {/* Blue header bar matching Image 2: Encuentros   Resultados */}
      <div className="ttx-results-header">
        <span>Encuentros</span>
        <span>Resultados</span>
      </div>

      {/* Match rows alternating WHITE / CYAN matching Image 2 */}
      <div className="ttx-results-list">
        {roundFixtures.length === 0 ? (
          <div className="c-yellow" style={{ padding: '24px 8px', textAlign: 'center' }}>
            NO HAY PARTIDOS DISPONIBLES PARA LA JORNADA {round}
          </div>
        ) : (
          roundFixtures.map((fx, idx) => {
            const rowColor = idx % 2 === 0 ? 'c-white' : 'c-cyan';
            const hasScore = fx.homeScore !== null && fx.awayScore !== null;
            const madrid = getMadridDateTime(fx.kickoffUtc, fx.matchDate, fx.matchTime);
            const fxProvisional = isFixtureProvisional(fx, data.fixtures);
            const statusText = fx.isLive
              ? fx.minute || 'JUG'
              : fx.status === 'FINISHED'
                ? 'FIN'
                : fx.status === 'POSTPONED'
                  ? 'APL'
                  : fxProvisional
                    ? 'S/H'
                    : madrid.time;

            return (
              <button
                key={fx.id}
                type="button"
                className={`ttx-match-row ${rowColor}`}
                onClick={() => onSelectMatch(fx, idx)}
                title={`Abrir ficha P.${211 + idx}: ${normalizeTeamDisplayName(fx.homeTeamName)} - ${normalizeTeamDisplayName(fx.awayTeamName)}`}
              >
                <span className="ttx-team-cell">{formatTeamTeletext(fx.homeTeamName, 14)}</span>
                <span className="ttx-team-cell">{formatTeamTeletext(fx.awayTeamName, 14)}</span>
                <span className={`ttx-score-cell ${fx.isLive ? 'c-yellow ttx-blink' : ''}`}>
                  {hasScore ? fx.homeScore : '-'}
                </span>
                <span className={`ttx-score-cell ${fx.isLive ? 'c-yellow ttx-blink' : ''}`}>
                  {hasScore ? fx.awayScore : '-'}
                </span>
                <span
                  className={`ttx-status-cell ${
                    fx.isLive
                      ? 'c-red ttx-blink'
                      : fx.status === 'POSTPONED'
                        ? 'c-yellow'
                        : ''
                  }`}
                >
                  {statusText}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* Bottom classic Teletexto strips matching Image 2 */}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <div className="ttx-info-strip bg-white">
          <span className="c-red">
            <span className="ttx-blink">●</span> Intermitente
          </span>
          <span className="c-blue">partido en juego · Pulsa encuentro para goleadores</span>
        </div>

        <button
          type="button"
          className="ttx-strip-link bg-blue c-yellow"
          onClick={() => onGoPage(202)}
        >
          <span>CLASIFICACIÓN GRUPO 10</span>
          <span className="ttx-dots" style={{ margin: '0 8px' }} />
          <span>202</span>
        </button>

        <button
          type="button"
          className="ttx-strip-link bg-red c-yellow"
          onClick={() => onGoPage(203)}
          style={{ padding: '3px 10px' }}
        >
          <span>
            {data.nextRound
              ? `PRÓXIMA JORNADA ${data.nextRound} · HORARIOS GR.10`
              : 'CALENDARIO PRÓXIMA JORNADA GR.10'}
          </span>
          <span>203</span>
        </button>
      </div>
    </div>
  );
}
