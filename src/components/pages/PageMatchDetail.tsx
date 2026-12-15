'use client';

import type { FixtureItem, MatchEventItem } from '@/lib/types';
import { formatTeamTeletext, formatTeletextDate, getMadridDateTime } from '@/lib/teletext-format';

interface Props {
  fixture: FixtureItem;
  events: MatchEventItem[];
  hasPreloadedEvents: boolean;
  currentRound: number;
  isProvisional?: boolean;
  onBackToRound: () => void;
  onOpenTeam: (teamId: string) => void;
}

export function PageMatchDetail({
  fixture,
  events,
  hasPreloadedEvents,
  currentRound,
  isProvisional = false,
  onBackToRound,
  onOpenTeam,
}: Props) {
  const madrid = getMadridDateTime(fixture.kickoffUtc, fixture.matchDate, fixture.matchTime);
  const hasScore = fixture.homeScore !== null && fixture.awayScore !== null;
  const statusLabel = fixture.isLive
    ? `EN JUEGO (${fixture.minute || 'LIVE'})`
    : fixture.status === 'FINISHED'
      ? 'FINALIZADO'
      : fixture.status === 'POSTPONED'
        ? 'APLAZADO'
        : isProvisional
          ? 'FECHA Y HORA POR CONFIRMAR'
          : `PROGRAMADO · ${madrid.time} (ESP)`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
      {/* Match Meta Bar */}
      <div
        className="bg-white c-black"
        style={{
          padding: '2px 8px',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '6px',
        }}
      >
        <span className="c-blue">
          JORNADA {fixture.round} · {isProvisional ? 'POR CONFIRMAR' : formatTeletextDate(madrid.isoDate)}
        </span>
        <span className={fixture.isLive ? 'c-red ttx-blink' : 'c-black'}>{statusLabel}</span>
      </div>

      {/* Double-Height Scoreboard */}
      <div
        className="bg-blue"
        style={{
          padding: '8px 10px',
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          gap: '10px',
          textAlign: 'center',
        }}
      >
        <button
          type="button"
          onClick={() => onOpenTeam(fixture.homeTeamId)}
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            textAlign: 'right',
          }}
          className="ttx-double c-white"
        >
          {formatTeamTeletext(fixture.homeTeamName, 14).toUpperCase()}
        </button>

        <div className={`ttx-double c-yellow ${fixture.isLive ? 'ttx-blink' : ''}`}>
          {hasScore ? `${fixture.homeScore} - ${fixture.awayScore}` : 'vs'}
        </div>

        <button
          type="button"
          onClick={() => onOpenTeam(fixture.awayTeamId)}
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            textAlign: 'left',
          }}
          className="ttx-double c-cyan"
        >
          {formatTeamTeletext(fixture.awayTeamName, 14).toUpperCase()}
        </button>
      </div>

      {fixture.homeHalftimeScore !== null && fixture.awayHalftimeScore !== null && (
        <div className="c-green" style={{ textAlign: 'center', fontSize: '0.9em' }}>
          DESCANSO: {fixture.homeHalftimeScore} - {fixture.awayHalftimeScore}
        </div>
      )}

      {/* Events / Scorers Section */}
      <div
        className="bg-white c-blue"
        style={{ padding: '2px 8px', display: 'flex', justifyContent: 'space-between' }}
      >
        <span>GOLEADORES E INCIDENCIAS</span>
        <span className="c-black">MIN</span>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '3px', padding: '2px 4px' }}>
        {events.length === 0 ? (
          <div className="c-cyan" style={{ padding: '16px', textAlign: 'center' }}>
            {fixture.status === 'SCHEDULED'
              ? isProvisional
                ? 'FECHA Y HORA TODAVÍA SIN CONFIRMAR EN GOAL API'
                : `EL PARTIDO COMIENZA EL ${formatTeletextDate(madrid.isoDate)} A LAS ${madrid.time} (HORA ESP.)`
              : hasScore && fixture.homeScore === 0 && fixture.awayScore === 0
                ? 'PARTIDO FINALIZADO SIN GOLES (0 - 0)'
                : !hasPreloadedEvents && fixture.round !== currentRound
                  ? `ACTA DE GOLEADORES PRECARGADA PARA LA JORNADA ACTUAL (J.${currentRound})`
                  : 'SIN DETALLE DE GOLEADORES REGISTRADO EN LA API PARA ESTE PARTIDO'}
          </div>
        ) : (
          events.map((ev) => {
            const color =
              ev.type === 'GOAL'
                ? ev.side === 'home'
                  ? 'c-yellow'
                  : 'c-cyan'
                : ev.type === 'CARD'
                  ? 'c-red'
                  : 'c-white';
            const tag =
              ev.type === 'GOAL'
                ? 'GOL'
                : ev.type === 'CARD'
                  ? 'TARJ'
                  : ev.type === 'SUB'
                    ? 'CAMB'
                    : 'INC';
            const teamTag =
              ev.side === 'home'
                ? formatTeamTeletext(fixture.homeTeamName, 12)
                : ev.side === 'away'
                  ? formatTeamTeletext(fixture.awayTeamName, 12)
                  : '';

            return (
              <div
                key={ev.id}
                className={color}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '5ch 5.5ch minmax(0, 1fr) auto',
                  gap: '8px',
                  alignItems: 'center',
                  padding: '2px 4px',
                }}
              >
                <span className="c-green">{ev.time || '--'}</span>
                <span className="c-white">{ev.score || tag}</span>
                <span className="ttx-team-cell">
                  {ev.player}
                  {ev.assist ? <span className="c-white"> ({ev.assist})</span> : null}
                </span>
                <span style={{ fontSize: '0.85em', opacity: 0.9 }}>{teamTag}</span>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Back Strip */}
      <button
        type="button"
        className="ttx-strip-link bg-blue c-yellow"
        onClick={onBackToRound}
        style={{ marginTop: 'auto' }}
      >
        <span>◄ VOLVER A RESULTADOS JORNADA {fixture.round}</span>
        <span>201</span>
      </button>
    </div>
  );
}
