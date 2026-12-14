export type TableZone = 'promotion' | 'playoff' | 'mid' | 'relegation';

export interface SplitStats {
  position: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface StandingRow extends SplitStats {
  teamId: string;
  teamName: string;
  zone: TableZone;
  promotionText: string | null;
  home: SplitStats;
  away: SplitStats;
  updatedAt: string | null;
}

export type NormalizedStatus = 'FINISHED' | 'LIVE' | 'SCHEDULED' | 'POSTPONED' | 'OTHER';

export interface FixtureItem {
  id: string;
  round: number;
  matchDate: string; // YYYY-MM-DD
  matchTime: string; // HH:mm
  kickoffUtc: string | null;
  status: NormalizedStatus;
  rawStatus: string;
  minute: string | null;
  isLive: boolean;
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
  homeScore: number | null;
  awayScore: number | null;
  homeHalftimeScore: number | null;
  awayHalftimeScore: number | null;
}

export interface MatchEventItem {
  id: string;
  time: string;
  timeNum: number;
  type: 'GOAL' | 'CARD' | 'SUB' | 'OTHER';
  side: 'home' | 'away' | 'neutral';
  player: string;
  assist: string | null;
  score: string | null;
  info: string | null;
  half: string | null;
}

export interface MatchEventsPayload {
  fixtureId: string;
  fetchedAt: string;
  events: MatchEventItem[];
  source: 'live-api' | 'cache';
}

export interface Group10Payload {
  season: string;
  leagueId: string;
  leagueName: string;
  fetchedAt: string;
  currentRound: number;
  nextRound: number | null;
  totalRounds: number;
  liveCount: number;
  standings: StandingRow[];
  fixtures: FixtureItem[];
  source: 'live-api' | 'cache';
  rateLimitRemaining?: number | null;
}
