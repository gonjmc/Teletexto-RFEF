import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env.local');

function loadEnvKey() {
  if (process.env.GOAL_API_KEY) return process.env.GOAL_API_KEY.trim();
  if (!fs.existsSync(envPath)) return '';
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const value = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key === 'GOAL_API_KEY') return value;
  }
  return '';
}

const API_KEY = loadEnvKey();
if (!API_KEY || API_KEY === 'tu_api_key_aqui') {
  console.error('❌ No se encontró GOAL_API_KEY en .env.local.');
  console.error('   Pega tu clave en .env.local así: GOAL_API_KEY=tu_clave');
  process.exit(1);
}

const BASE_URL = 'https://api.goal-api.com/v1';

async function apiGet(endpoint) {
  const url = `${BASE_URL}${endpoint}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      Accept: 'application/json',
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text.slice(0, 500) };
  }
  return { ok: res.ok, status: res.status, url, data: json };
}

function extractArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const key of ['data', 'leagues', 'items', 'results', 'fixtures', 'matches', 'standings', 'events', 'table']) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  if (payload.data && typeof payload.data === 'object') {
    for (const key of ['leagues', 'items', 'results', 'fixtures', 'matches', 'standings', 'events', 'table']) {
      if (Array.isArray(payload.data[key])) return payload.data[key];
    }
  }
  return [];
}

async function main() {
  const report = {
    checkedAt: new Date().toISOString(),
    leagueSearches: {},
    selectedLeague: null,
    standings: null,
    fixtures: null,
    sampleEvents: null,
  };

  console.log('🔎 Buscando Tercera RFEF Grupo 10 en GOAL API...\n');

  const queries = [
    '/leagues?search=Tercera&limit=50',
    '/leagues?search=Group%2010&limit=50',
    '/leagues?search=Grupo%2010&limit=50',
  ];

  const allLeagues = new Map();
  for (const q of queries) {
    const res = await apiGet(q);
    console.log(`GET ${q} -> HTTP ${res.status}`);
    report.leagueSearches[q] = { status: res.status, sample: res.data };
    if (res.ok) {
      const list = extractArray(res.data);
      for (const item of list) {
        const id = item.id ?? item.leagueId ?? item._id ?? JSON.stringify(item);
        allLeagues.set(String(id), item);
      }
    }
  }

  const leagues = [...allLeagues.values()];
  console.log(`\n📋 Ligas únicas encontradas: ${leagues.length}`);
  for (const l of leagues.slice(0, 25)) {
    const id = l.id ?? l.leagueId ?? l._id;
    const name = l.name ?? l.title ?? JSON.stringify(l);
    const country = l.country?.name ?? l.country ?? '';
    console.log(`  - [${id}] ${name}${country ? ` (${country})` : ''}`);
  }

  const group10 = leagues.find((l) => {
    const text = JSON.stringify(l).toLowerCase();
    return (
      (text.includes('tercera') || text.includes('rfef')) &&
      (text.includes('group 10') || text.includes('grupo 10') || text.includes('gr. 10') || text.includes('g10'))
    );
  }) || leagues.find((l) => {
    const text = JSON.stringify(l).toLowerCase();
    return text.includes('tercera') && text.includes('rfef');
  }) || leagues.find((l) => {
    const text = JSON.stringify(l).toLowerCase();
    return text.includes('tercera') && text.includes('10');
  });

  if (!group10) {
    console.log('\n⚠️ No se identificó automáticamente el Grupo 10. Guardando resultado completo en scripts/last-api-check.json para revisarlo.');
    fs.writeFileSync(path.join(__dirname, 'last-api-check.json'), JSON.stringify(report, null, 2));
    return;
  }

  const leagueId = group10.id ?? group10.leagueId ?? group10._id;
  report.selectedLeague = group10;
  console.log(`\n✅ Liga seleccionada: [${leagueId}] ${group10.name ?? ''}\n`);

  // 1. Probar clasificación
  let standingsRes = await apiGet(`/standings/${encodeURIComponent(leagueId)}`);
  console.log(`GET /standings/${leagueId} -> HTTP ${standingsRes.status}`);
  if (!standingsRes.ok) {
    standingsRes = await apiGet(`/leagues/${encodeURIComponent(leagueId)}/standings`);
    console.log(`GET /leagues/${leagueId}/standings -> HTTP ${standingsRes.status}`);
  }
  report.standings = { status: standingsRes.status, data: standingsRes.data };

  // 2. Probar partidos / fixtures (filtrando Grupo 10 / fechas recientes)
  const fixtureQueries = [
    `/fixtures?leagueId=${encodeURIComponent(leagueId)}&date=2026-12-13&limit=200`,
    `/fixtures?leagueId=${encodeURIComponent(leagueId)}&from=2026-12-10&to=2026-12-21&limit=200`,
    `/fixtures?leagueId=${encodeURIComponent(leagueId)}&stageName=Group%2010&limit=50`,
    `/fixtures?leagueId=${encodeURIComponent(leagueId)}&status=FINISHED&limit=50`,
  ];

  let g10Fixtures = [];
  report.fixtureProbes = {};
  for (const fq of fixtureQueries) {
    const res = await apiGet(fq);
    const list = extractArray(res.data);
    const g10 = list.filter((f) => f.stageName === 'Group 10' || f.fkStageKey === '366');
    console.log(`GET ${fq} -> HTTP ${res.status} (total=${list.length}, g10=${g10.length})`);
    report.fixtureProbes[fq] = {
      status: res.status,
      total: list.length,
      g10Count: g10.length,
      pagination: res.data?.pagination ?? null,
      g10Sample: g10.slice(0, 5),
    };
    if (g10.length > g10Fixtures.length) {
      g10Fixtures = g10;
    }
  }
  report.fixtures = { g10Count: g10Fixtures.length, sample: g10Fixtures.slice(0, 10) };

  // 3. Probar eventos de un partido finalizado del Grupo 10
  const sampleFixture = g10Fixtures.find((f) => {
    const st = String(f.matchStatus ?? f.status ?? f.state ?? '').toUpperCase();
    return st.includes('FIN') || st.includes('FT') || st.includes('LIVE');
  }) || g10Fixtures[0];

  if (sampleFixture) {
    const fixtureId = sampleFixture.id ?? sampleFixture.fixtureId ?? sampleFixture._id;
    console.log(`\n⚽ Partido muestra G10: [${fixtureId}] ${sampleFixture.homeTeamName} ${sampleFixture.homeTeamScore}-${sampleFixture.awayTeamScore} ${sampleFixture.awayTeamName} (J${sampleFixture.matchRound}, ${sampleFixture.matchDate}, ${sampleFixture.matchStatus})`);
    if (fixtureId) {
      const eventsRes = await apiGet(`/fixtures/${encodeURIComponent(fixtureId)}/events`);
      const eventsList = extractArray(eventsRes.data);
      console.log(`GET /fixtures/${fixtureId}/events -> HTTP ${eventsRes.status} (eventos=${eventsList.length})`);
      report.sampleEvents = { fixtureId, match: `${sampleFixture.homeTeamName} vs ${sampleFixture.awayTeamName}`, status: eventsRes.status, data: eventsRes.data };
    }
  }

  const outPath = path.join(__dirname, 'last-api-check.json');
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(`\n💾 Reporte completo guardado en: ${outPath}`);
}

main().catch((err) => {
  console.error('❌ Error ejecutando prueba:', err);
  process.exit(1);
});
