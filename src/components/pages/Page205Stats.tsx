'use client';

import type { Group10Payload } from '@/lib/types';
import { formatTeamTeletext, getTeamForm } from '@/lib/teletext-format';

interface Props {
  data: Group10Payload;
  onOpenTeam: (teamId: string) => void;
}

export function Page205Stats({ data, onOpenTeam }: Props) {
  const topAttack = [...data.standings].sort((a, b) => b.gf - a.gf || a.position - b.position).slice(0, 5);
  const topDefense = [...data.standings].sort((a, b) => a.ga - b.ga || a.position - b.position).slice(0, 5);

  const formRanks = data.standings
    .map((t) => {
      const form = getTeamForm(t.teamId, data.fixtures, 5);
      const pts5 = form.reduce((acc, r) => acc + (r === 'G' ? 3 : r === 'E' ? 1 : 0), 0);
      return { team: t, form, pts5 };
    })
    .sort((a, b) => b.pts5 - a.pts5 || a.team.position - b.team.position)
    .slice(0, 6);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
      <div className="bg-blue" style={{ padding: '4px 10px', textAlign: 'center' }}>
        <div className="ttx-double c-yellow">ESTADÍSTICAS · GRUPO 10</div>
      </div>

      {/* Attack & Defense side-by-side */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
        <div>
          <div className="bg-white c-blue" style={{ padding: '2px 6px', display: 'flex', justifyContent: 'space-between' }}>
            <span>MÁS GOLEADORES</span>
            <span className="c-black">GF</span>
          </div>
          {topAttack.map((t, i) => (
            <button
              key={t.teamId}
              type="button"
              onClick={() => onOpenTeam(t.teamId)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                width: '100%',
                background: 'transparent',
                border: 'none',
                padding: '2px 6px',
                font: 'inherit',
                cursor: 'pointer',
              }}
              className={i === 0 ? 'c-cyan' : i % 2 === 0 ? 'c-yellow' : 'c-white'}
            >
              <span>
                {i + 1}. {formatTeamTeletext(t.teamName, 13)}
              </span>
              <span>{t.gf}</span>
            </button>
          ))}
        </div>

        <div>
          <div className="bg-white c-blue" style={{ padding: '2px 6px', display: 'flex', justifyContent: 'space-between' }}>
            <span>MENOS GOLEADOS</span>
            <span className="c-black">GC</span>
          </div>
          {topDefense.map((t, i) => (
            <button
              key={t.teamId}
              type="button"
              onClick={() => onOpenTeam(t.teamId)}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                width: '100%',
                background: 'transparent',
                border: 'none',
                padding: '2px 6px',
                font: 'inherit',
                cursor: 'pointer',
              }}
              className={i === 0 ? 'c-green' : i % 2 === 0 ? 'c-yellow' : 'c-white'}
            >
              <span>
                {i + 1}. {formatTeamTeletext(t.teamName, 13)}
              </span>
              <span>{t.ga}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Form last 5 */}
      <div>
        <div className="bg-blue c-white" style={{ padding: '2px 8px', display: 'flex', justifyContent: 'space-between' }}>
          <span>MEJOR RACHA (ÚLTIMOS 5 PARTIDOS)</span>
          <span className="c-yellow">PTS</span>
        </div>
        <div style={{ marginTop: '3px' }}>
          {formRanks.map(({ team, form, pts5 }, idx) => (
            <button
              key={team.teamId}
              type="button"
              onClick={() => onOpenTeam(team.teamId)}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) auto 4ch',
                alignItems: 'center',
                gap: '8px',
                width: '100%',
                background: 'transparent',
                border: 'none',
                padding: '2px 8px',
                font: 'inherit',
                cursor: 'pointer',
                textAlign: 'left',
              }}
              className={idx % 2 === 0 ? 'c-white' : 'c-cyan'}
            >
              <span className="ttx-team-cell">
                {team.position}º {formatTeamTeletext(team.teamName, 16)}
              </span>
              <span>
                {form.map((r, i) => (
                  <span key={i} className={`form-badge form-${r}`}>
                    {r}
                  </span>
                ))}
              </span>
              <span className="ttx-num c-yellow">{pts5}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
