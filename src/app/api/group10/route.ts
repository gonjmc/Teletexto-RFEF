import { NextRequest, NextResponse } from 'next/server';
import { getGroup10Data, type RefreshMode } from '@/lib/goal-api';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const rawRefresh = request.nextUrl.searchParams.get('refresh');
    const mode: RefreshMode =
      rawRefresh === 'full'
        ? 'full'
        : rawRefresh === '1' || rawRefresh === 'light'
          ? 'light'
          : 'none';
    const data = await getGroup10Data(mode);
    const cacheHeader =
      mode === 'none'
        ? 'public, s-maxage=120, stale-while-revalidate=600'
        : 'no-store';
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': cacheHeader,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error consultando GOAL API';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
