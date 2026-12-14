import { NextRequest, NextResponse } from 'next/server';
import { getMatchEvents } from '@/lib/goal-api';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const isFinished = request.nextUrl.searchParams.get('finished') !== '0';
    const refresh = request.nextUrl.searchParams.get('refresh') === '1';
    const data = await getMatchEvents(id, isFinished, refresh);
    const cacheHeader = refresh
      ? 'no-store'
      : isFinished
        ? 'public, s-maxage=86400, stale-while-revalidate=604800'
        : 'public, s-maxage=90, stale-while-revalidate=180';
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': cacheHeader,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error consultando eventos del partido';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
