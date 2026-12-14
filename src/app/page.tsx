import { TeletextoApp } from '@/components/TeletextoApp';
import { getGroup10Data } from '@/lib/goal-api';
import type { Group10Payload } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let initialData: Group10Payload | null = null;
  let initialError: string | null = null;

  try {
    initialData = await getGroup10Data('none');
  } catch (err) {
    initialError = err instanceof Error ? err.message : 'No se pudieron cargar los datos de GOAL API';
  }

  return <TeletextoApp initialData={initialData} initialError={initialError} />;
}
