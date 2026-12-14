'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FixtureItem, Group10Payload } from '@/lib/types';
import { formatLiveClock, isRoundProvisional } from '@/lib/teletext-format';
import { Page100Index } from './pages/Page100Index';
import { Page201Results } from './pages/Page201Results';
import { Page202Standings } from './pages/Page202Standings';
import { Page203Upcoming } from './pages/Page203Upcoming';
import { Page204Live } from './pages/Page204Live';
import { Page205Stats } from './pages/Page205Stats';
import { PageMatchDetail } from './pages/PageMatchDetail';
import { PageTeamDetail } from './pages/PageTeamDetail';

interface Props {
  initialData: Group10Payload | null;
  initialError: string | null;
}

const MAIN_PAGES = [100, 201, 202, 203, 204, 205];

export function TeletextoApp({ initialData, initialError }: Props) {
  const [data, setData] = useState<Group10Payload | null>(initialData);
  const [error, setError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [page, setPage] = useState<number>(201);
  const [resultsRound, setResultsRound] = useState<number>(initialData?.currentRound ?? 16);
  const [upcomingRound, setUpcomingRound] = useState<number>(
    initialData?.nextRound ?? Math.min(34, (initialData?.currentRound ?? 16) + 1)
  );
  const [standingsSubpage, setStandingsSubpage] = useState<1 | 2 | 3>(1);
  const [selectedFixture, setSelectedFixture] = useState<FixtureItem | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  const [digitBuffer, setDigitBuffer] = useState<string>('');
  const [crtOn, setCrtOn] = useState<boolean>(true);
  const [showRemote, setShowRemote] = useState<boolean>(false);
  const [clockText, setClockText] = useState<string>('');

  const digitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Live TV clock
  useEffect(() => {
    const updateClock = () => setClockText(formatLiveClock(new Date()));
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  // Read initial page from URL (?p=202)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = Number(params.get('p'));
    if (Number.isInteger(p) && p >= 100 && p <= 999) {
      setPage(p);
    }
  }, []);

  // Keep URL query in sync cleanly
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('p', String(page));
    window.history.replaceState(null, '', url.toString());
  }, [page]);

  const fetchLatest = useCallback(async (mode: 'none' | 'light' | 'full' = 'none') => {
    setIsRefreshing(true);
    try {
      const qs = mode === 'none' ? '' : `?refresh=${mode}`;
      const res = await fetch(`/api/group10${qs}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || `HTTP ${res.status}`);
      }
      const next = json as Group10Payload;
      setData(next);
      setError(null);
      if (mode !== 'none') {
        setResultsRound((prev) => prev || next.currentRound);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error actualizando datos');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Auto-refresh every 2 min ONLY on live/results pages AND only when tab is visible
  useEffect(() => {
    if (page !== 201 && page !== 204) return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchLatest('none');
      }
    }, 120000);
    return () => clearInterval(id);
  }, [page, fetchLatest]);

  const goToPage = useCallback(
    (targetPage: number) => {
      setDigitBuffer('');
      if (data) {
        // Direct match pages 211..219 map to the 9 matches of resultsRound
        if (targetPage >= 211 && targetPage <= 219) {
          const roundMatches = data.fixtures.filter((f) => f.round === resultsRound);
          const fx = roundMatches[targetPage - 211] ?? null;
          setSelectedFixture(fx);
        }
        // Direct team pages 251..268 map to standings positions 1..18
        if (targetPage >= 251 && targetPage <= 268) {
          const team = data.standings[targetPage - 251] ?? null;
          setSelectedTeamId(team?.teamId ?? null);
        }
      }
      setPage(targetPage);
    },
    [data, resultsRound]
  );

  const openMatch = useCallback((fixture: FixtureItem, matchIndex = 0) => {
    setSelectedFixture(fixture);
    setResultsRound(fixture.round);
    setPage(211 + Math.min(8, Math.max(0, matchIndex)));
  }, []);

  const openTeam = useCallback(
    (teamId: string) => {
      setSelectedTeamId(teamId);
      const idx = data?.standings.findIndex((s) => s.teamId === teamId) ?? -1;
      setPage(idx >= 0 ? 251 + idx : 251);
    },
    [data]
  );

  // Handle typing 3 digits (TV Teletext style)
  const pushDigit = useCallback(
    (d: string) => {
      if (digitTimerRef.current) clearTimeout(digitTimerRef.current);
      setDigitBuffer((prev) => {
        const next = (prev + d).slice(0, 3);
        if (next.length === 3) {
          const num = Number(next);
          setTimeout(() => goToPage(num), 90);
          return next;
        }
        digitTimerRef.current = setTimeout(() => setDigitBuffer(''), 3000);
        return next;
      });
    },
    [goToPage]
  );

  // Page Anterior / Siguiente
  const goPrevPage = useCallback(() => {
    if (page >= 251 && page <= 268 && data) {
      const prevIdx = (page - 251 - 1 + data.standings.length) % data.standings.length;
      goToPage(251 + prevIdx);
      return;
    }
    if (page >= 211 && page <= 219) {
      goToPage(201);
      return;
    }
    const idx = MAIN_PAGES.indexOf(page);
    if (idx === -1) {
      goToPage(201);
      return;
    }
    goToPage(MAIN_PAGES[(idx - 1 + MAIN_PAGES.length) % MAIN_PAGES.length]);
  }, [page, data, goToPage]);

  const goNextPage = useCallback(() => {
    if (page >= 251 && page <= 268 && data) {
      const nextIdx = (page - 251 + 1) % data.standings.length;
      goToPage(251 + nextIdx);
      return;
    }
    if (page >= 211 && page <= 219) {
      goToPage(202);
      return;
    }
    const idx = MAIN_PAGES.indexOf(page);
    if (idx === -1) {
      goToPage(202);
      return;
    }
    goToPage(MAIN_PAGES[(idx + 1) % MAIN_PAGES.length]);
  }, [page, data, goToPage]);

  // Subpages (Jornadas on 201/203, General/Local/Visitante on 202, Teams on 251-268)
  const totalRounds = data?.totalRounds ?? 34;

  const subpageInfo = useMemo(() => {
    if (page === 201) {
      return {
        enabled: true,
        label: `J.${resultsRound}/${totalRounds}`,
        prev: () => setResultsRound((r) => (r > 1 ? r - 1 : totalRounds)),
        next: () => setResultsRound((r) => (r < totalRounds ? r + 1 : 1)),
      };
    }
    if (page === 202) {
      const names = ['GRAL', 'LOCAL', 'VISIT'];
      return {
        enabled: true,
        label: `${standingsSubpage}/3 ${names[standingsSubpage - 1]}`,
        prev: () => setStandingsSubpage((s) => (s === 1 ? 3 : ((s - 1) as 1 | 2 | 3))),
        next: () => setStandingsSubpage((s) => (s === 3 ? 1 : ((s + 1) as 1 | 2 | 3))),
      };
    }
    if (page === 203) {
      return {
        enabled: true,
        label: `J.${upcomingRound}/${totalRounds}`,
        prev: () => setUpcomingRound((r) => (r > 1 ? r - 1 : totalRounds)),
        next: () => setUpcomingRound((r) => (r < totalRounds ? r + 1 : 1)),
      };
    }
    if (page >= 251 && page <= 268 && data) {
      const pos = page - 250;
      return {
        enabled: true,
        label: `${pos}/${data.standings.length}`,
        prev: goPrevPage,
        next: goNextPage,
      };
    }
    return {
      enabled: false,
      label: '1',
      prev: () => {},
      next: () => {},
    };
  }, [page, resultsRound, upcomingRound, totalRounds, standingsSubpage, data, goPrevPage, goNextPage]);

  // Global keyboard shortcuts (0-9, arrows, R/G/Y/B)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        pushDigit(e.key);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrevPage();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNextPage();
      } else if (e.key === 'ArrowUp' && subpageInfo.enabled) {
        e.preventDefault();
        subpageInfo.prev();
      } else if (e.key === 'ArrowDown' && subpageInfo.enabled) {
        e.preventDefault();
        subpageInfo.next();
      } else if (e.key.toLowerCase() === 'r') {
        goToPage(201);
      } else if (e.key.toLowerCase() === 'g') {
        goToPage(202);
      } else if (e.key.toLowerCase() === 'y') {
        goToPage(203);
      } else if (e.key.toLowerCase() === 'b' || e.key.toLowerCase() === 'c') {
        goToPage(100);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pushDigit, goPrevPage, goNextPage, subpageInfo, goToPage]);

  // Resolve current team / fixture for sub-pages
  const activeTeam = useMemo(() => {
    if (!data) return null;
    if (selectedTeamId) {
      const found = data.standings.find((s) => s.teamId === selectedTeamId);
      if (found) return found;
    }
    if (page >= 251 && page <= 268) {
      return data.standings[page - 251] ?? null;
    }
    return null;
  }, [data, selectedTeamId, page]);

  const activeFixture = useMemo(() => {
    if (!data) return null;
    if (selectedFixture) {
      return data.fixtures.find((f) => f.id === selectedFixture.id) ?? selectedFixture;
    }
    if (page >= 211 && page <= 219) {
      const roundFixtures = data.fixtures.filter((f) => f.round === resultsRound);
      return roundFixtures[page - 211] ?? null;
    }
    return null;
  }, [data, selectedFixture, page, resultsRound]);

  const renderPageBody = () => {
    if (!data) {
      return (
        <div style={{ padding: '40px 12px', textAlign: 'center' }}>
          <div className="ttx-double c-red">SIN SEÑAL DE DATOS</div>
          <p className="c-yellow" style={{ marginTop: '12px' }}>
            {error || 'No se pudo conectar con GOAL API.'}
          </p>
          <button
            type="button"
            className="ttx-strip-link bg-blue c-yellow"
            style={{ marginTop: '20px', justifyContent: 'center' }}
            onClick={() => fetchLatest('light')}
          >
            REINTENTAR CONEXIÓN
          </button>
        </div>
      );
    }

    if (page === 100) {
      return <Page100Index data={data} onGoPage={goToPage} onOpenTeam={openTeam} />;
    }
    if (page === 201) {
      return (
        <Page201Results
          data={data}
          round={resultsRound}
          onSelectMatch={openMatch}
          onGoPage={goToPage}
        />
      );
    }
    if (page === 202) {
      return (
        <Page202Standings
          data={data}
          subpage={standingsSubpage}
          onOpenTeam={openTeam}
        />
      );
    }
    if (page === 203) {
      return (
        <Page203Upcoming
          data={data}
          round={upcomingRound}
          onSelectMatch={openMatch}
          onGoPage={goToPage}
        />
      );
    }
    if (page === 204) {
      return (
        <Page204Live
          data={data}
          onSelectMatch={openMatch}
          onRefresh={() => fetchLatest('light')}
          isRefreshing={isRefreshing}
        />
      );
    }
    if (page === 205) {
      return <Page205Stats data={data} onOpenTeam={openTeam} />;
    }
    if (page >= 211 && page <= 219 && activeFixture) {
      return (
        <PageMatchDetail
          fixture={activeFixture}
          isProvisional={isRoundProvisional(activeFixture.round, data.fixtures)}
          onBackToRound={() => goToPage(201)}
          onOpenTeam={openTeam}
        />
      );
    }
    if (page >= 251 && page <= 268 && activeTeam) {
      return (
        <PageTeamDetail
          data={data}
          team={activeTeam}
          onSelectMatch={(fx) => openMatch(fx, 0)}
          onGoPage={goToPage}
        />
      );
    }

    // Classic Teletexto "Page not found"
    return (
      <div style={{ padding: '44px 12px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="ttx-double c-yellow">PÁGINA {page} NO DISPONIBLE</div>
        <div className="c-cyan">
          PÁGINAS ACTIVAS: 100 (ÍNDICE) · 201 (RESULTADOS) · 202 (CLASIFICACIÓN) · 203 (PRÓXIMA) · 204 (DIRECTO) · 205 (ESTADÍSTICAS)
        </div>
        <button
          type="button"
          className="ttx-strip-link bg-blue c-yellow"
          style={{ justifyContent: 'center', marginTop: '10px' }}
          onClick={() => goToPage(100)}
        >
          IR AL ÍNDICE TELETEXTO · P.100
        </button>
      </div>
    );
  };

  const displayPageCode = digitBuffer
    ? `P.${digitBuffer.padEnd(3, '_')}`
    : String(page);

  return (
    <main className="tv-stage">
      <section className="tv-bezel" aria-label="Pantalla Teletexto Tercera RFEF Grupo 10">
        <div className={`ttx-screen ${crtOn ? 'crt-on' : ''}`}>
          {/* Top Teletexto Header matching Image 1 */}
          <header className="ttx-top-bar">
            <div
              className="ttx-brand"
              role="button"
              tabIndex={0}
              onClick={() => goToPage(100)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') goToPage(100);
              }}
              title="Ir a Portada P.100"
            >
              <span>TELETEXTO</span>
              <span className="ttx-brand-sub">3ª RFEF G.10</span>
            </div>

            <div className="ttx-center-meta">
              {digitBuffer ? (
                <span className="ttx-page-input-indicator">
                  BUSCANDO PÁGINA {digitBuffer.padEnd(3, '_')}
                </span>
              ) : (
                <span>
                  <span className="c-white">FÚTBOL ANDALUCÍA OCC.</span>
                  {data?.liveCount ? (
                    <span className="c-red ttx-blink"> · LIVE ({data.liveCount})</span>
                  ) : null}
                </span>
              )}
            </div>

            <div className="ttx-page-badge">
              <span className={digitBuffer ? 'c-yellow' : 'c-white'}>{displayPageCode}</span>
              <span className="ttx-clock">{clockText || '--- -- --- --:--:--'}</span>
            </div>
          </header>

          {/* Main Page Content */}
          <div className="ttx-body">{renderPageBody()}</div>

          {/* Bottom Fastext + Anterior/Siguiente + Subpáginas (EXACT Image 1 style) */}
          <footer className="ttx-footer">
            <nav className="ttx-fastext" aria-label="Accesos rápidos Teletexto">
              <button
                type="button"
                className="ttx-fastext-btn c-red"
                onClick={() => goToPage(201)}
                title="Tecla R · Página 201"
              >
                RES. J{resultsRound}
              </button>
              <button
                type="button"
                className="ttx-fastext-btn c-green"
                onClick={() => goToPage(202)}
                title="Tecla G · Página 202"
              >
                CLASIF.
              </button>
              <button
                type="button"
                className="ttx-fastext-btn c-yellow"
                onClick={() => goToPage(203)}
                title="Tecla Y · Página 203"
              >
                PRÓXIMA
              </button>
              <button
                type="button"
                className="ttx-fastext-btn c-cyan"
                onClick={() => goToPage(100)}
                title="Tecla B · Página 100"
              >
                ÍNDICE
              </button>
            </nav>

            <div className="ttx-nav-arrows">
              <button type="button" className="ttx-arrow-btn" onClick={goPrevPage}>
                <span>Anterior</span>
                <span className="c-red">◄</span>
              </button>
              <button type="button" className="ttx-arrow-btn" onClick={goNextPage}>
                <span className="c-red">►</span>
                <span>Siguiente</span>
              </button>
            </div>

            <div className="ttx-subpages-row">
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <span>Subpáginas</span>
                <button
                  type="button"
                  className="ttx-arrow-btn"
                  onClick={subpageInfo.prev}
                  disabled={!subpageInfo.enabled}
                  aria-label="Subpágina anterior"
                >
                  <span className="c-red">◄◄</span>
                </button>
                <button
                  type="button"
                  className="ttx-arrow-btn"
                  onClick={subpageInfo.next}
                  disabled={!subpageInfo.enabled}
                  aria-label="Subpágina siguiente"
                >
                  <span className="c-red">►►</span>
                </button>
                <span style={{ color: '#4d7cff' }}>{subpageInfo.label}</span>
              </div>

              <div style={{ display: 'inline-flex', gap: '10px', fontSize: '0.9em' }}>
                <button
                  type="button"
                  className="ttx-arrow-btn c-cyan"
                  onClick={() => goToPage(204)}
                >
                  204 DIRECTO
                </button>
                <button
                  type="button"
                  className="ttx-arrow-btn c-yellow"
                  onClick={() => goToPage(205)}
                >
                  205 RACHAS
                </button>
              </div>
            </div>
          </footer>
        </div>

        {/* TV Bezel Controls */}
        <div className="bezel-bottom">
          <div className="bezel-led-group">
            <span className={`bezel-led ${isRefreshing ? 'loading' : ''}`} />
            <span>
              TELETEXTO RFEF10 · Temp. {data?.season ?? '2026/2027'}
              {data ? ` · ${data.source === 'cache' ? 'Caché (0 req)' : 'API Live'}` : ''}
              {data?.rateLimitRemaining != null ? ` · Cuota: ${data.rateLimitRemaining}/1000` : ''}
            </span>
          </div>

          <div className="bezel-controls">
            <button
              type="button"
              className={`bezel-btn ${crtOn ? 'active' : ''}`}
              onClick={() => setCrtOn((v) => !v)}
            >
              CRT {crtOn ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className={`bezel-btn ${showRemote ? 'active' : ''}`}
              onClick={() => setShowRemote((v) => !v)}
            >
              MANDO {showRemote ? '▲' : '▼'}
            </button>
            <button
              type="button"
              className="bezel-btn"
              onClick={() => fetchLatest('light')}
              disabled={isRefreshing}
              title="Refresco ligero (1-2 peticiones API)"
            >
              {isRefreshing ? 'ACTUALIZANDO...' : 'ACTUALIZAR'}
            </button>
          </div>
        </div>
      </section>

      {/* Optional Compact TV Remote Bar */}
      {showRemote && (
        <aside className="remote-bar" aria-label="Mando a distancia Teletexto">
          <div className="remote-digits">
            <span style={{ fontSize: '12px', color: '#9aa0ab', marginRight: '4px' }}>PÁGINA:</span>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => (
              <button
                key={d}
                type="button"
                className="remote-key"
                onClick={() => pushDigit(d)}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="remote-fastext-dots">
            <button
              type="button"
              className="fastext-pill bg-red"
              onClick={() => goToPage(201)}
              title="Resultados (201)"
              aria-label="Rojo: Resultados 201"
            />
            <button
              type="button"
              className="fastext-pill bg-green"
              onClick={() => goToPage(202)}
              title="Clasificación (202)"
              aria-label="Verde: Clasificación 202"
            />
            <button
              type="button"
              className="fastext-pill bg-yellow"
              onClick={() => goToPage(203)}
              title="Próxima Jornada (203)"
              aria-label="Amarillo: Próxima Jornada 203"
            />
            <button
              type="button"
              className="fastext-pill bg-cyan"
              onClick={() => goToPage(100)}
              title="Índice (100)"
              aria-label="Cian: Índice 100"
            />
          </div>
        </aside>
      )}
    </main>
  );
}
