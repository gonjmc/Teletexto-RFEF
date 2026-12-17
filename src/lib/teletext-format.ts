import type { FixtureItem } from './types';

const MONTHS_ES = [
  'ENE',
  'FEB',
  'MAR',
  'ABR',
  'MAY',
  'JUN',
  'JUL',
  'AGO',
  'SEP',
  'OCT',
  'NOV',
  'DIC',
];

const DAYS_ES = ['DOM', 'LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'];

export function getMadridDateTime(
  kickoffUtc: string | null,
  fallbackDate: string,
  fallbackTime: string
): { isoDate: string; time: string } {
  if (kickoffUtc) {
    const d = new Date(kickoffUtc);
    if (!Number.isNaN(d.getTime())) {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Madrid',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(d);
      const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
      const year = get('year');
      const month = get('month');
      const day = get('day');
      const hour = get('hour') === '24' ? '00' : get('hour');
      const minute = get('minute');
      if (year && month && day && hour && minute) {
        return {
          isoDate: `${year}-${month}-${day}`,
          time: `${hour}:${minute}`,
        };
      }
    }
  }
  return { isoDate: fallbackDate, time: fallbackTime || '--:--' };
}

export function formatTeletextDate(isoDate: string): string {
  if (!isoDate) return '--/---/----';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, monthStr, dayStr] = parts;
  const monthIdx = Number(monthStr) - 1;
  const month = MONTHS_ES[monthIdx] ?? monthStr;
  return `${dayStr.padStart(2, '0')}/${month}/${year}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '--/--';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [, monthStr, dayStr] = parts;
  const monthIdx = Number(monthStr) - 1;
  const month = MONTHS_ES[monthIdx] ?? monthStr;
  return `${dayStr.padStart(2, '0')}/${month}`;
}

export function formatLiveClock(date: Date): string {
  const dayName = DAYS_ES[date.getDay()] ?? '---';
  const day = String(date.getDate()).padStart(2, '0');
  const month = MONTHS_ES[date.getMonth()] ?? '---';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${dayName} ${day} ${month} ${hh}:${mm}:${ss}`;
}

export function padRight(str: string, width: number): string {
  if (str.length >= width) return str.slice(0, width);
  return str + ' '.repeat(width - str.length);
}

export function padLeft(str: string, width: number): string {
  if (str.length >= width) return str.slice(0, width);
  return ' '.repeat(width - str.length) + str;
}

export function normalizeTeamDisplayName(name: string): string {
  const trimmed = name.trim();
  if (/^portuense$/i.test(trimmed)) return 'RC Portuense';
  return trimmed;
}

export function formatTeamTeletext(name: string, maxLen = 14): string {
  const clean = normalizeTeamDisplayName(name)
    .replace(/^Atletico\b/i, 'Atl.')
    .replace(/^Atlético\b/i, 'Atl.')
    .replace(/^Recreativo\b/i, 'Recre.')
    .replace(/^Deportivo\b/i, 'Dep.')
    .trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1) + '.';
}

export function isRoundProvisional(round: number, fixtures: FixtureItem[]): boolean {
  const roundFixtures = fixtures.filter((f) => f.round === round);
  if (roundFixtures.length < 6) return false;
  if (!roundFixtures.every((f) => f.status === 'SCHEDULED')) return false;
  const uniqueKickoffs = new Set(
    roundFixtures.map((f) => {
      const m = getMadridDateTime(f.kickoffUtc, f.matchDate, f.matchTime);
      return `${m.isoDate} ${m.time}`;
    })
  );
  return uniqueKickoffs.size === 1;
}

/**
 * Determines per-fixture whether a match's kickoff is still an unconfirmed
 * placeholder in GOAL API (e.g. default Sunday 17:00 Europe/Madrid).
 *
 * - If all matches in the round share 1 identical SCHEDULED kickoff -> true.
 * - If a round is partially updated (some matches moved to confirmed slots,
 *   while >= 7 SCHEDULED matches remain on the single dominant placeholder slot),
 *   only the matches still on that placeholder slot return true (`PEND. / S/H`);
 *   already-updated matches return false and display their confirmed kickoff.
 */
export function isFixtureProvisional(fixture: FixtureItem, fixtures: FixtureItem[]): boolean {
  if (fixture.status !== 'SCHEDULED') return false;
  if (!fixture.kickoffUtc && (!fixture.matchTime || fixture.matchTime === '--:--')) {
    return true;
  }

  const roundFixtures = fixtures.filter((f) => f.round === fixture.round);
  if (roundFixtures.length < 6) return false;
  if (!roundFixtures.every((f) => f.status === 'SCHEDULED')) return false;

  const slotCounts = new Map<string, number>();
  for (const f of roundFixtures) {
    const m = getMadridDateTime(f.kickoffUtc, f.matchDate, f.matchTime);
    const slot = `${m.isoDate} ${m.time}`;
    slotCounts.set(slot, (slotCounts.get(slot) ?? 0) + 1);
  }

  let dominantSlot = '';
  let dominantCount = 0;
  for (const [slot, count] of slotCounts.entries()) {
    if (count > dominantCount) {
      dominantSlot = slot;
      dominantCount = count;
    }
  }

  const threshold = Math.min(roundFixtures.length, 7);
  if (dominantCount < threshold) return false;

  const fxMadrid = getMadridDateTime(fixture.kickoffUtc, fixture.matchDate, fixture.matchTime);
  return `${fxMadrid.isoDate} ${fxMadrid.time}` === dominantSlot;
}

export type FormResult = 'G' | 'E' | 'P';

export function getTeamForm(teamId: string, fixtures: FixtureItem[], limit = 5): FormResult[] {
  const played = fixtures
    .filter(
      (f) =>
        f.status === 'FINISHED' &&
        f.homeScore !== null &&
        f.awayScore !== null &&
        (f.homeTeamId === teamId || f.awayTeamId === teamId)
    )
    .sort((a, b) => {
      if (a.round !== b.round) return b.round - a.round;
      return b.matchDate.localeCompare(a.matchDate);
    })
    .slice(0, limit)
    .reverse();

  return played.map((f): FormResult => {
    const isHome = f.homeTeamId === teamId;
    const gf = isHome ? f.homeScore! : f.awayScore!;
    const ga = isHome ? f.awayScore! : f.homeScore!;
    if (gf > ga) return 'G';
    if (gf < ga) return 'P';
    return 'E';
  });
}

export function getRoundPrimaryDate(fixtures: FixtureItem[]): string {
  if (fixtures.length === 0) return '';
  const counts = new Map<string, number>();
  for (const f of fixtures) {
    if (!f.matchDate) continue;
    counts.set(f.matchDate, (counts.get(f.matchDate) ?? 0) + 1);
  }
  let bestDate = fixtures[0].matchDate;
  let bestCount = -1;
  for (const [d, c] of counts.entries()) {
    if (c > bestCount) {
      bestDate = d;
      bestCount = c;
    }
  }
  return bestDate;
}
