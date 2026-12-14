'use client';

import type { Group10Payload } from '@/lib/types';
import {
  formatTeamTeletext,
  formatTeletextDate,
  getRoundPrimaryDate,
  normalizeTeamDisplayName,
} from '@/lib/teletext-format';

interface Props {
  data: Group10Payload;
  onGoPage: (page: number) => void;
  onOpenTeam: (teamId: string) => void;
}

export function Page100Index({ data, onGoPage, onOpenTeam }: Props) {
  const leader = data.standings[0];
  const second = data.standings[1];
  const currentRoundFixtures = data.fixtures.filter((f) => f.round === data.currentRound);
  const roundDate = formatTeletextDate(getRoundPrimaryDate(currentRoundFixtures));

  const menuItems = [
    { page: 201, label: `RESULTADOS JORNADA ${data.currentRound} (${roundDate})`, color: 'c-yellow' },
    { page: 202, label: 'CLASIFICACIÓN GENERAL / LOCAL / VISIT.', color: 'c-cyan' },
    {
      page: 203,
      label: data.nextRound
        ? `PRÓXIMA JORNADA ${data.nextRound} · HORARIOS`
        : 'CALENDARIO DE PRÓXIMAS JORNADAS',
      color: 'c-green',
    },
    {
      page: 204,
      label:
        data.liveCount > 0
          ? `MARCADOR EN DIRECTO (${data.liveCount} EN JUEGO)`
          : 'MARCADOR EN DIRECTO · ESTADO LIVE',
      color: data.liveCount > 0 ? 'c-red' : 'c-white',
    },
    { page: 205, label: 'RACHAS, ATAQUES Y DEFENSAS GR.10', color: 'c-yellow' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
      {/* Hero Banner */}
      <div className="bg-blue" style={{ padding: '6px 10px', textAlign: 'center' }}>
        <div className="ttx-double c-yellow">TERCERA RFEF · GRUPO 10</div>
        <div className="c-white" style={{ fontSize: '0.88em', marginTop: '2px' }}>
          ANDALUCÍA OCCIDENTAL Y CEUTA · TEMP. {data.season}
        </div>
      </div>

      {/* Quick Leader Strip */}
      {leader && (
        <div className="bg-white c-black" style={{ padding: '2px 8px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
          <span>
            <span className="c-blue">LÍDER:</span>{' '}
            <button
              type="button"
              onClick={() => onOpenTeam(leader.teamId)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#000000',
                font: 'inherit',
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              {normalizeTeamDisplayName(leader.teamName).toUpperCase()}
            </button>{' '}
            ({leader.points} PT)
          </span>
          {second && (
            <span className="c-red">
              2º {formatTeamTeletext(second.teamName, 12).toUpperCase()} ({second.points} PT)
            </span>
          )}
        </div>
      )}

      {/* Main Directory */}
      <div style={{ marginTop: '2px' }}>
        <div className="c-cyan" style={{ padding: '0 6px 4px', borderBottom: '2px solid #0000ff' }}>
          ÍNDICE DE PÁGINAS TELETEXTO
        </div>
        {menuItems.map((item) => (
          <button
            key={item.page}
            type="button"
            className={`ttx-index-row ${item.color}`}
            onClick={() => onGoPage(item.page)}
          >
            <span>{item.label}</span>
            <span className="ttx-dots" />
            <span className="c-white">{item.page}</span>
          </button>
        ))}
      </div>

      {/* Quick Teams Grid (251-268) */}
      <div style={{ marginTop: '4px' }}>
        <div className="bg-blue c-white" style={{ padding: '2px 8px', display: 'flex', justifyContent: 'space-between' }}>
          <span>FICHAS DE EQUIPOS</span>
          <span className="c-yellow">P.251 - P.268</span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '2px 8px',
            padding: '5px 4px 2px',
            fontSize: '0.84em',
          }}
        >
          {data.standings.map((t, idx) => (
            <button
              key={t.teamId}
              type="button"
              onClick={() => onOpenTeam(t.teamId)}
              style={{
                background: 'transparent',
                border: 'none',
                textAlign: 'left',
                font: 'inherit',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                gap: '4px',
                padding: '1px 3px',
              }}
              className={idx % 2 === 0 ? 'c-white' : 'c-cyan'}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {formatTeamTeletext(t.teamName, 12)}
              </span>
              <span className="c-yellow">{251 + idx}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Tip Strip */}
      <div className="bg-red c-yellow" style={{ padding: '3px 10px', marginTop: 'auto', textAlign: 'center', fontSize: '0.88em' }}>
        TECLEA 3 DÍGITOS (201, 202, 203...) O USA EL MANDO INFERIOR
      </div>
    </div>
  );
}
