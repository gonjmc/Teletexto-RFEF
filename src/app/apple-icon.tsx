import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';

export const size = {
  width: 180,
  height: 180,
};
export const contentType = 'image/png';

export default function AppleIcon() {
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
          padding: '16px',
          fontFamily: 'monospace',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: '#0000ff',
            color: '#ffffff',
            padding: '6px 10px',
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          <span>TXT</span>
          <span style={{ color: '#ffff00' }}>G.10</span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              fontSize: 58,
              fontWeight: 700,
              color: '#ffff00',
              lineHeight: 1,
            }}
          >
            201
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: '#00ffff',
              marginTop: '4px',
            }}
          >
            3ª RFEF
          </div>
        </div>

        <div style={{ display: 'flex', gap: '5px', height: '14px' }}>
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
