'use client';

import type { Group10Payload, StandingRow } from '@/lib/types';
import { formatTeamTeletext, normalizeTeamDisplayName } from '@/lib/teletext-format';

interface Props {
  data: Group10Payload;
  subpage: 1 | 2 | 3; // 1=General, 2=Local, 3=Visitante
  onOpenTeam: (teamId: string) => void;
}

function getRowColorClass(row: StandingRow, displayIndex: number, isOverall: boolean): string {
  if (!isOverall) {
    if (displayIndex === 0) return 'c-cyan';
    if (displayIndex <= 4) return 'c-green';
    if (displayIndex >= 15) return 'c-red';
    return (displayIndex - 5) % 2 === 0 ? 'c-yellow' : 'c-white';
  }
  if (row.zone === 'promotion') return 'c-cyan';
  if (row.zone === 'playoff') return 'c-green';
  if (row.zone === 'relegation') return 'c-red';
  // Mid-table alternating yellow / white EXACTLY like Image 1 (Antena 3 Teletexto)
  return (displayIndex - 5) % 2 === 0 ? 'c-yellow' : 'c-white';
}

export function Page202Standings({ data, subpage, onOpenTeam }: Props) {
  const isOverall = subpage === 1;
  const title =
    subpage === 1
      ? 'Clasificación'
      : subpage === 2
        ? 'Clasif. Local'
        : 'Clasif. Visitante';

  const rows = [...data.standings].sort((a, b) => {
    if (subpage === 1) return a.position - b.position;
    const sa = subpage === 2 ? a.home : a.away;
    const sb = subpage === 2 ? b.home : b.away;
    if (sb.points !== sa.points) return sb.points - sa.points;
    const diffA = sa.gf - sa.ga;
    const diffB = sb.gf - sb.ga;
    if (diffB !== diffA) return diffB - diffA;
    if (sb.gf !== sa.gf) return sb.gf - sa.gf;
    return a.position - b.position;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
      {/* White Header Bar EXACTLY matching Image 1 */}
      <div className="ttx-standings-header">
        <span className="ttx-standings-title">{title}</span>
        <span className="ttx-num">PT</span>
        <span className="ttx-num">J</span>
        <span className="ttx-num">G</span>
        <span className="ttx-num">E</span>
        <span className="ttx-num">P</span>
        <span className="ttx-num">GF</span>
        <span className="ttx-num">GC</span>
      </div>

      {/* 18 Teams */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {rows.map((row, idx) => {
          const stats = subpage === 1 ? row : subpage === 2 ? row.home : row.away;
          const pos = subpage === 1 ? row.position : idx + 1;
          const colorClass = getRowColorClass(row, idx, isOverall);

          return (
            <button
              key={row.teamId}
              type="button"
              className={`ttx-standings-row ${colorClass}`}
              onClick={() => onOpenTeam(row.teamId)}
              title={`Ver ficha de ${normalizeTeamDisplayName(row.teamName)}`}
            >
              <span className="ttx-pos">{pos}º</span>
              <span className="ttx-team-cell">{formatTeamTeletext(row.teamName, 16)}</span>
              <span className="ttx-num">{stats.points}</span>
              <span className="ttx-num">{stats.played}</span>
              <span className="ttx-num">{stats.won}</span>
              <span className="ttx-num">{stats.drawn}</span>
              <span className="ttx-num">{stats.lost}</span>
              <span className="ttx-num">{stats.gf}</span>
              <span className="ttx-num">{stats.ga}</span>
            </button>
          );
        })}
      </div>

      {/* Compact Zone Legend */}
      <div
        style={{
          marginTop: 'auto',
          paddingTop: '6px',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          fontSize: '0.78em',
          paddingLeft: '6px',
          paddingRight: '6px',
        }}
      >
        <span className="c-cyan">1º ASCENSO</span>
        <span className="c-green">2º-5º PLAY-OFF</span>
        <span className="c-red">16º-18º DESCENSO</span>
        <span className="c-yellow">SUBPÁG: GRAL/LOC/VIS</span>
      </div>
    </div>
  );
}
