import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';

export const size = {
  width: 512,
  height: 512,
};
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: '#000000',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '44px',
          fontFamily: 'monospace',
        }}
      >
        {/* Top blue Teletexto bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#0000ff',
            color: '#ffffff',
            padding: '16px 24px',
            fontSize: 42,
            fontWeight: 700,
          }}
        >
          <span>TXT</span>
          <span style={{ color: '#ffff00' }}>G.10</span>
        </div>

        {/* Center iconic page number */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
          }}
        >
          <div
            style={{
              fontSize: 158,
              fontWeight: 700,
              color: '#ffff00',
              lineHeight: 1,
              letterSpacing: '4px',
            }}
          >
            201
          </div>
          <div
            style={{
              fontSize: 38,
              fontWeight: 700,
              color: '#00ffff',
              letterSpacing: '3px',
            }}
          >
            3ª RFEF
          </div>
        </div>

        {/* 4 Fastext color bars */}
        <div style={{ display: 'flex', gap: '12px', height: '34px' }}>
          <div style={{ flex: 1, background: '#ff0000' }} />
          <div style={{ flex: 1, background: '#00ff00' }} />
          <div style={{ flex: 1, background: '#ffff00' }} />
          <div style={{ flex: 1, background: '#00ffff' }} />
        </div>
      </div>
    ),
    { ...size }
  );
}
