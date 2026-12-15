import { TeletextoApp } from '@/components/TeletextoApp';
import { getGroup10Data, getRoundEventsMap } from '@/lib/goal-api';
import type { Group10Payload, MatchEventItem } from '@/lib/types';

export const dynamic = 'force-static';

export default async function HomePage() {
  let initialData: Group10Payload | null = null;
  let initialEventsByMatch: Record<string, MatchEventItem[]> = {};
  let initialError: string | null = null;

  try {
    initialData = await getGroup10Data('none');
    if (initialData) {
      initialEventsByMatch = await getRoundEventsMap(
        initialData.fixtures,
        initialData.currentRound
      );
    }
  } catch (err) {
    initialError =
      err instanceof Error ? err.message : 'No se pudieron cargar los datos de GOAL API';
  }

  return (
    <TeletextoApp
      initialData={initialData}
      initialEventsByMatch={initialEventsByMatch}
      initialError={initialError}
    />
  );
}
