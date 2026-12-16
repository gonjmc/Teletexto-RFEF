import fs from 'node:fs';
import path from 'node:path';
import type {
  FixtureItem,
  Group10Payload,
  MatchEventItem,
  MatchEventsPayload,
  NormalizedStatus,
  StandingRow,
  TableZone,
} from './types';

const BASE_URL = 'https://api.goal-api.com/v1';
const LEAGUE_ID = 'cmr77dvnt006vrx060c2vb6f4';
const STAGE_NAME = 'Group 10';
const STAGE_KEY = '366';
const SEASON = '2026/2027';

const CACHE_DIR = process.env.VERCEL
  ? path.join('/tmp', 'teletexto-rfef10-cache')
  : path.join(process.cwd(), '.cache');
const STANDINGS_TTL_SEC = 30 * 60; // 30 min (1 req)
const FIXTURES_TTL_SEC = 24 * 60 * 60; // 24 h (auto-invalidates if standings PJ changes!)
const LIVE_TTL_SEC = 2 * 60; // 2 min (1 req, only during match windows)
const FINISHED_EVENTS_TTL_SEC = 7 * 24 * 60 * 60; // 7 days (finished scorers don't change)

const STANDINGS_TTL_MS = STANDINGS_TTL_SEC * 1000;
const FIXTURES_TTL_MS = FIXTURES_TTL_SEC * 1000;
const LIVE_TTL_MS = LIVE_TTL_SEC * 1000;
const FINISHED_EVENTS_TTL_MS = FINISHED_EVENTS_TTL_SEC * 1000;

interface CacheEntry<T> {
  savedAt: number;
  data: T;
}

const memCache = new Map<string, CacheEntry<unknown>>();
let lastRateLimitRemaining: number | null = null;

function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

function readCache<T>(key: string, ttlMs: number): T | null {
  const now = Date.now();
  const mem = memCache.get(key) as CacheEntry<T> | undefined;
  if (mem && now - mem.savedAt < ttlMs) {
    return mem.data;
  }
  const filePath = path.join(CACHE_DIR, `${key}.json`);
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as CacheEntry<T>;
      if (parsed && typeof parsed.savedAt === 'number' && now - parsed.savedAt < ttlMs) {
        memCache.set(key, parsed);
        return parsed.data;
      }
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function readStaleCache<T>(key: string): T | null {
  const mem = memCache.get(key) as CacheEntry<T> | undefined;
  if (mem) return mem.data;
  const filePath = path.join(CACHE_DIR, `${key}.json`);
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as CacheEntry<T>;
      if (parsed?.data) return parsed.data;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeCache<T>(key: string, data: T) {
  const entry: CacheEntry<T> = { savedAt: Date.now(), data };
  memCache.set(key, entry);
  try {
    ensureCacheDir();
    fs.writeFileSync(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(entry), 'utf8');
  } catch {
    // non-fatal
  }
}

function getApiKey(): string {
  const fromEnv = (process.env.GOALAPI_KEY || process.env.GOAL_API_KEY || '').trim();
  if (fromEnv) return fromEnv;

  // Support Docker BuildKit secret mounted at /run/secrets/goalapi_key (never persisted in image layers)
  const secretPaths = ['/run/secrets/goalapi_key', '/run/secrets/GOALAPI_KEY'];
  for (const sp of secretPaths) {
    try {
      if (fs.existsSync(sp)) {
        const val = fs.readFileSync(sp, 'utf8').trim();
        if (val) return val;
      }
    } catch {
      // ignore unreadable path
    }
  }

  throw new Error('Falta GOALAPI_KEY / GOAL_API_KEY en el entorno de compilación o en /run/secrets/goalapi_key');
}

async function apiGet<T>(
  endpoint: string,
  options?: { revalidateSeconds?: number; forceNoStore?: boolean }
): Promise<T> {
  const useNoStore = options?.forceNoStore || !options?.revalidateSeconds;
  const fetchInit: RequestInit & { next?: { revalidate: number } } = {
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(15_000),
    ...(useNoStore
      ? { cache: 'no-store' as const }
      : { next: { revalidate: options!.revalidateSeconds! } }),
  };

  const res = await fetch(`${BASE_URL}${endpoint}`, fetchInit);
  const rem = res.headers.get('x-ratelimit-remaining');
  if (rem !== null && !Number.isNaN(Number(rem))) {
    lastRateLimitRemaining = Number(rem);
  }
  if (!res.ok) {
    throw new Error(`GOAL API ${endpoint} respondió HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

function toNum(v: unknown, fallback = 0): number {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function toNullableNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function resolveZone(pos: number, promotionText: string | null): TableZone {
  const promo = (promotionText || '').toLowerCase();
  if (promo.includes('relegation')) return 'relegation';
  if (promo.includes('play off') || promo.includes('play-off')) return 'playoff';
  if (promo.includes('promotion')) return 'promotion';
  if (pos === 1) return 'promotion';
  if (pos >= 2 && pos <= 5) return 'playoff';
  if (pos >= 16) return 'relegation';
  return 'mid';
}

function normalizeStatus(rawStatus: string, matchLive: string | number | boolean | null): NormalizedStatus {
  const s = String(rawStatus || '').toUpperCase();
  if (String(matchLive) === '1' || matchLive === true) return 'LIVE';
  if (s.includes('LIVE') || s.includes('IN_PLAY') || s.includes('HALF') || s === 'HT' || s === '1H' || s === '2H') {
    return 'LIVE';
  }
  if (s.includes('FIN') || s === 'FT' || s === 'AET' || s === 'PEN') return 'FINISHED';
  if (s.includes('POST') || s.includes('CANC') || s.includes('SUSP')) return 'POSTPONED';
  if (s.includes('SCHED') || s.includes('NOT_START') || s === 'NS' || s === '') return 'SCHEDULED';
  return 'OTHER';
}

interface RawStanding {
  teamId: string;
  teamName: string;
  stageName?: string;
  fkStageKey?: string;
  overallPromotion?: string | null;
  overallLeaguePosition?: string | number;
  overallLeaguePlayed?: string | number;
  overallLeagueW?: string | number;
  overallLeagueD?: string | number;
  overallLeagueL?: string | number;
  overallLeagueGF?: string | number;
  overallLeagueGA?: string | number;
  overallLeaguePTS?: string | number;
  homeLeaguePosition?: string | number;
  homeLeaguePlayed?: string | number;
  homeLeagueW?: string | number;
  homeLeagueD?: string | number;
  homeLeagueL?: string | number;
  homeLeagueGF?: string | number;
  homeLeagueGA?: string | number;
  homeLeaguePTS?: string | number;
  awayLeaguePosition?: string | number;
  awayLeaguePlayed?: string | number;
  awayLeagueW?: string | number;
  awayLeagueD?: string | number;
  awayLeagueL?: string | number;
  awayLeagueGF?: string | number;
  awayLeagueGA?: string | number;
  awayLeaguePTS?: string | number;
  updatedAt?: string | null;
}

interface RawFixture {
  id: string;
  leagueId?: string;
  leagueYear?: string;
  stageName?: string;
  fkStageKey?: string;
  matchDate?: string;
  matchTime?: string;
  kickoffUtc?: string | null;
  matchStatus?: string;
  matchLive?: string | number | boolean;
  matchMinute?: string | null;
  matchElapsed?: string | number | null;
  matchRound?: string | number;
  homeTeamId?: string;
  homeTeamName?: string;
  awayTeamId?: string;
  awayTeamName?: string;
  homeTeamScore?: string | number | null;
  awayTeamScore?: string | number | null;
  homeTeamHalftimeScore?: string | number | null;
  awayTeamHalftimeScore?: string | number | null;
}

function mapFixture(raw: RawFixture): FixtureItem {
  const status = normalizeStatus(raw.matchStatus || '', raw.matchLive ?? null);
  const isLive = status === 'LIVE';
  let minute: string | null = null;
  if (isLive) {
    if (raw.matchElapsed !== null && raw.matchElapsed !== undefined && raw.matchElapsed !== '') {
      minute = `${raw.matchElapsed}'`;
    } else if (raw.matchMinute && raw.matchMinute !== 'Not Started') {
      minute = raw.matchMinute;
    } else {
      minute = 'JUG';
    }
  } else if (status === 'FINISHED') {
    minute = 'FIN';
  } else if (status === 'POSTPONED') {
    minute = 'APL';
  } else {
    minute = raw.matchTime || '--:--';
  }

  return {
    id: raw.id,
    round: toNum(raw.matchRound, 0),
    matchDate: raw.matchDate || '',
    matchTime: raw.matchTime || '',
    kickoffUtc: raw.kickoffUtc ?? null,
    status,
    rawStatus: raw.matchStatus || '',
    minute,
    isLive,
    homeTeamId: raw.homeTeamId || '',
    homeTeamName: raw.homeTeamName || 'Local',
    awayTeamId: raw.awayTeamId || '',
    awayTeamName: raw.awayTeamName || 'Visitante',
    homeScore: toNullableNum(raw.homeTeamScore),
    awayScore: toNullableNum(raw.awayTeamScore),
    homeHalftimeScore: toNullableNum(raw.homeTeamHalftimeScore),
    awayHalftimeScore: toNullableNum(raw.awayTeamHalftimeScore),
  };
}

export async function getStandings(forceRefresh = false): Promise<{
  rows: StandingRow[];
  fromCache: boolean;
}> {
  const cacheKey = 'rfef10-standings';
  if (!forceRefresh) {
    const cached = readCache<StandingRow[]>(cacheKey, STANDINGS_TTL_MS);
    if (cached) return { rows: cached, fromCache: true };
  }

  try {
    const payload = await apiGet<{ data?: RawStanding[] }>(`/standings/${LEAGUE_ID}`, {
      revalidateSeconds: STANDINGS_TTL_SEC,
      forceNoStore: forceRefresh,
    });
    const list = Array.isArray(payload.data) ? payload.data : [];
    const g10 = list
      .filter((r) => r.stageName === STAGE_NAME || String(r.fkStageKey) === STAGE_KEY)
      .map((r): StandingRow => {
        const position = toNum(r.overallLeaguePosition, 99);
        const promotionText = r.overallPromotion ?? null;
        return {
          teamId: r.teamId,
          teamName: r.teamName,
          position,
          played: toNum(r.overallLeaguePlayed),
          won: toNum(r.overallLeagueW),
          drawn: toNum(r.overallLeagueD),
          lost: toNum(r.overallLeagueL),
          gf: toNum(r.overallLeagueGF),
          ga: toNum(r.overallLeagueGA),
          points: toNum(r.overallLeaguePTS),
          zone: resolveZone(position, promotionText),
          promotionText,
          home: {
            position: toNum(r.homeLeaguePosition, 99),
            played: toNum(r.homeLeaguePlayed),
            won: toNum(r.homeLeagueW),
            drawn: toNum(r.homeLeagueD),
            lost: toNum(r.homeLeagueL),
            gf: toNum(r.homeLeagueGF),
            ga: toNum(r.homeLeagueGA),
            points: toNum(r.homeLeaguePTS),
          },
          away: {
            position: toNum(r.awayLeaguePosition, 99),
            played: toNum(r.awayLeaguePlayed),
            won: toNum(r.awayLeagueW),
            drawn: toNum(r.awayLeagueD),
            lost: toNum(r.awayLeagueL),
            gf: toNum(r.awayLeagueGF),
            ga: toNum(r.awayLeagueGA),
            points: toNum(r.awayLeaguePTS),
          },
          updatedAt: r.updatedAt ?? null,
        };
      })
      .sort((a, b) => a.position - b.position);

    writeCache(cacheKey, g10);
    return { rows: g10, fromCache: false };
  } catch (err) {
    const stale = readStaleCache<StandingRow[]>(cacheKey);
    if (stale) return { rows: stale, fromCache: true };
    throw err;
  }
}

function hasActiveMatchWindow(fixtures: FixtureItem[]): boolean {
  const now = Date.now();
  const BEFORE_MS = 20 * 60 * 1000; // 20 min before kickoff
  const AFTER_MS = 3.5 * 60 * 60 * 1000; // 3.5 hours after kickoff

  for (const fx of fixtures) {
    if (fx.isLive) return true;
    if (fx.status === 'FINISHED' || fx.status === 'POSTPONED') continue;
    let ts: number | null = null;
    if (fx.kickoffUtc) {
      const parsed = Date.parse(fx.kickoffUtc);
      if (!Number.isNaN(parsed)) ts = parsed;
    } else if (fx.matchDate) {
      const time = fx.matchTime && /^\d{2}:\d{2}/.test(fx.matchTime) ? fx.matchTime : '12:00';
      const parsed = Date.parse(`${fx.matchDate}T${time}:00Z`);
      if (!Number.isNaN(parsed)) ts = parsed;
    }
    if (ts !== null && now >= ts - BEFORE_MS && now <= ts + AFTER_MS) {
      return true;
    }
  }
  return false;
}

async function getLiveGroup10Overlay(
  fixtures: FixtureItem[],
  forceRefresh = false
): Promise<Map<string, FixtureItem>> {
  const cacheKey = 'rfef10-live';
  // Zero-waste guard: skip /fixtures/live outside matchday hours unless explicitly forced
  if (!forceRefresh && !hasActiveMatchWindow(fixtures)) {
    return new Map();
  }
  if (!forceRefresh) {
    const cached = readCache<FixtureItem[]>(cacheKey, LIVE_TTL_MS);
    if (cached) {
      return new Map(cached.map((f) => [f.id, f]));
    }
  }
  try {
    const payload = await apiGet<{ data?: RawFixture[] }>('/fixtures/live', {
      revalidateSeconds: LIVE_TTL_SEC,
      forceNoStore: forceRefresh,
    });
    const list = Array.isArray(payload.data) ? payload.data : [];
    const g10Live = list
      .filter(
        (f) =>
          f.leagueId === LEAGUE_ID &&
          (f.stageName === STAGE_NAME || String(f.fkStageKey) === STAGE_KEY)
      )
      .map(mapFixture);
    writeCache(cacheKey, g10Live);
    return new Map(g10Live.map((f) => [f.id, f]));
  } catch {
    return new Map();
  }
}

async function getSeasonFixtures(
  standings: StandingRow[],
  forceRefresh = false
): Promise<{ fixtures: FixtureItem[]; fromCache: boolean }> {
  const cacheKey = 'rfef10-fixtures-2026-2027';
  if (!forceRefresh) {
    const cached = readCache<FixtureItem[]>(cacheKey, FIXTURES_TTL_MS);
    if (cached && cached.length > 0) {
      return { fixtures: cached, fromCache: true };
    }
  }

  try {
    // Querying all 18 teams guarantees 100% of all 306 matches even if 1 team has an alternate teamId
    const teamIds = standings.map((t) => t.teamId);
    const byId = new Map<string, FixtureItem>();
    const teamIdSet = new Set(teamIds);
    const normName = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]/g, '');
    const idByNormName = new Map(standings.map((t) => [normName(t.teamName), t.teamId]));

    const BATCH_SIZE = 6;
    for (let i = 0; i < teamIds.length; i += BATCH_SIZE) {
      const batch = teamIds.slice(i, i + BATCH_SIZE);
      const results = await Promise.allSettled(
        batch.map((tid) =>
          apiGet<{ data?: RawFixture[] }>(`/fixtures?teamId=${encodeURIComponent(tid)}&limit=100`, {
            revalidateSeconds: FIXTURES_TTL_SEC,
            forceNoStore: forceRefresh,
          })
        )
      );
      for (const res of results) {
        if (res.status !== 'fulfilled') continue;
        const list = Array.isArray(res.value.data) ? res.value.data : [];
        for (const raw of list) {
          if (raw.leagueId !== LEAGUE_ID) continue;
          if (raw.leagueYear !== SEASON) continue;
          if (raw.stageName !== STAGE_NAME && String(raw.fkStageKey) !== STAGE_KEY) continue;
          const mapped = mapFixture(raw);
          if (mapped.round <= 0 || mapped.round > 34) continue;
          // Reconcile any team whose fixture teamId differs from standings teamId (e.g. Linense)
          if (!teamIdSet.has(mapped.homeTeamId)) {
            const matchedId = idByNormName.get(normName(mapped.homeTeamName));
            if (matchedId) mapped.homeTeamId = matchedId;
          }
          if (!teamIdSet.has(mapped.awayTeamId)) {
            const matchedId = idByNormName.get(normName(mapped.awayTeamName));
            if (matchedId) mapped.awayTeamId = matchedId;
          }
          // Only include matches between the 18 active teams in the Group 10 table
          if (teamIdSet.size > 0 && (!teamIdSet.has(mapped.homeTeamId) || !teamIdSet.has(mapped.awayTeamId))) {
            continue;
          }
          byId.set(mapped.id, mapped);
        }
      }
    }

    // Deduplicate also by round+home+away keeping the most informative entry
    const dedup = new Map<string, FixtureItem>();
    for (const fx of byId.values()) {
      const k = `${fx.round}:${fx.homeTeamId}:${fx.awayTeamId}`;
      const existing = dedup.get(k);
      if (!existing || (existing.status === 'SCHEDULED' && fx.status !== 'SCHEDULED')) {
        dedup.set(k, fx);
      }
    }

    const fixtures = [...dedup.values()].sort((a, b) => {
      if (a.round !== b.round) return a.round - b.round;
      if (a.matchDate !== b.matchDate) return a.matchDate.localeCompare(b.matchDate);
      if (a.matchTime !== b.matchTime) return a.matchTime.localeCompare(b.matchTime);
      return a.homeTeamName.localeCompare(b.homeTeamName);
    });

    if (fixtures.length > 0) {
      writeCache(cacheKey, fixtures);
    }
    return { fixtures, fromCache: false };
  } catch (err) {
    const stale = readStaleCache<FixtureItem[]>(cacheKey);
    if (stale) return { fixtures: stale, fromCache: true };
    throw err;
  }
}

export type RefreshMode = 'none' | 'light' | 'full';

export async function getGroup10Data(refreshMode: RefreshMode = 'none'): Promise<Group10Payload> {
  const forceStandings = refreshMode === 'light' || refreshMode === 'full';
  const prevStandings = readStaleCache<StandingRow[]>('rfef10-standings');
  const prevTotalPlayed = prevStandings
    ? prevStandings.reduce((acc, s) => acc + s.played, 0)
    : null;

  const { rows: standings, fromCache: standingsCached } = await getStandings(forceStandings);
  const newTotalPlayed = standings.reduce((acc, s) => acc + s.played, 0);

  // Only re-fetch the 18-request season calendar on explicit 'full' OR if standings PJ actually changed!
  const standingsChanged =
    prevTotalPlayed !== null && newTotalPlayed !== prevTotalPlayed;
  const forceFixtures = refreshMode === 'full' || standingsChanged;

  const { fixtures: baseFixtures, fromCache: fixturesCached } = await getSeasonFixtures(
    standings,
    forceFixtures
  );
  const liveMap = await getLiveGroup10Overlay(baseFixtures, forceStandings);

  const fixtures = baseFixtures.map((fx) => liveMap.get(fx.id) ?? fx);
  const liveCount = fixtures.filter((f) => f.isLive).length;

  const rounds = [...new Set(fixtures.map((f) => f.round))].sort((a, b) => a - b);
  const totalRounds = rounds.length > 0 ? rounds[rounds.length - 1] : 34;

  // Current round = highest round with LIVE or FINISHED matches
  const activeRounds = rounds.filter((r) =>
    fixtures.some((f) => f.round === r && (f.isLive || f.status === 'FINISHED'))
  );
  const currentRound = activeRounds.length > 0 ? activeRounds[activeRounds.length - 1] : 1;

  // Next round = lowest round > currentRound (or with scheduled matches)
  const upcomingRounds = rounds.filter(
    (r) => r > currentRound && fixtures.some((f) => f.round === r && f.status === 'SCHEDULED')
  );
  const nextRound = upcomingRounds.length > 0 ? upcomingRounds[0] : null;

  return {
    season: SEASON,
    leagueId: LEAGUE_ID,
    leagueName: 'Tercera División RFEF — Grupo 10',
    fetchedAt: new Date().toISOString(),
    currentRound,
    nextRound,
    totalRounds,
    liveCount,
    standings,
    fixtures,
    source: standingsCached && fixturesCached ? 'cache' : 'live-api',
    rateLimitRemaining: lastRateLimitRemaining,
  };
}

interface RawEvent {
  id: string;
  time?: string | number;
  timeNum?: number;
  type?: string;
  homeScorer?: string | null;
  awayScorer?: string | null;
  homeAssist?: string | null;
  awayAssist?: string | null;
  score?: string | null;
  info?: string | null;
  scoreInfoTime?: string | null;
  card?: string | null;
  homeFault?: string | null;
  awayFault?: string | null;
}

export async function getRoundEventsMap(
  fixtures: FixtureItem[],
  round: number
): Promise<Record<string, MatchEventItem[]>> {
  const targetFixtures = fixtures.filter(
    (f) => f.round === round && (f.status === 'FINISHED' || f.isLive)
  );
  const eventsByMatch: Record<string, MatchEventItem[]> = {};
  const BATCH_SIZE = 5;

  for (let i = 0; i < targetFixtures.length; i += BATCH_SIZE) {
    const batch = targetFixtures.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map((fx) => getMatchEvents(fx.id, fx.status === 'FINISHED', false))
    );
    results.forEach((res, idx) => {
      const fx = batch[idx];
      if (res.status === 'fulfilled') {
        eventsByMatch[fx.id] = res.value.events;
      } else {
        eventsByMatch[fx.id] = [];
      }
    });
  }

  return eventsByMatch;
}

export async function getMatchEvents(
  fixtureId: string,
  isFinished = true,
  forceRefresh = false
): Promise<MatchEventsPayload> {
  const safeId = fixtureId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) {
    throw new Error('Invalid fixtureId');
  }
  const cacheKey = `rfef10-events-${safeId}`;
  const ttl = isFinished ? FINISHED_EVENTS_TTL_MS : LIVE_TTL_MS;

  if (!forceRefresh) {
    const cached = readCache<MatchEventItem[]>(cacheKey, ttl);
    if (cached) {
      return {
        fixtureId: safeId,
        fetchedAt: new Date().toISOString(),
        events: cached,
        source: 'cache',
      };
    }
  }

  try {
    const payload = await apiGet<{ data?: RawEvent[] }>(
      `/fixtures/${encodeURIComponent(safeId)}/events`,
      {
        revalidateSeconds: isFinished ? FINISHED_EVENTS_TTL_SEC : LIVE_TTL_SEC,
        forceNoStore: forceRefresh,
      }
    );
    const list = Array.isArray(payload.data) ? payload.data : [];

    const events: MatchEventItem[] = list
      .map((ev): MatchEventItem => {
        const rawType = String(ev.type || '').toUpperCase();
        const type: MatchEventItem['type'] = rawType.includes('GOAL')
          ? 'GOAL'
          : rawType.includes('CARD') || ev.card
            ? 'CARD'
            : rawType.includes('SUB')
              ? 'SUB'
              : 'OTHER';

        const homePlayer = ev.homeScorer || ev.homeFault || null;
        const awayPlayer = ev.awayScorer || ev.awayFault || null;
        const side: MatchEventItem['side'] = homePlayer ? 'home' : awayPlayer ? 'away' : 'neutral';
        const player = homePlayer || awayPlayer || ev.info || 'Evento';
        const assist = homePlayer ? ev.homeAssist || null : awayPlayer ? ev.awayAssist || null : null;
        const timeStr = String(ev.time ?? ev.timeNum ?? '').trim();
        const timeNum = toNum(ev.timeNum ?? parseInt(timeStr, 10), 0);

        return {
          id: ev.id,
          time: timeStr ? `${timeStr}'` : '',
          timeNum,
          type,
          side,
          player,
          assist,
          score: ev.score || null,
          info: ev.info || ev.card || null,
          half: ev.scoreInfoTime || null,
        };
      })
      .sort((a, b) => a.timeNum - b.timeNum);

    writeCache(cacheKey, events);
    return {
      fixtureId: safeId,
      fetchedAt: new Date().toISOString(),
      events,
      source: 'live-api',
    };
  } catch (err) {
    const stale = readStaleCache<MatchEventItem[]>(cacheKey);
    if (stale) {
      return {
        fixtureId: safeId,
        fetchedAt: new Date().toISOString(),
        events: stale,
        source: 'cache',
      };
    }
    throw err;
  }
}
