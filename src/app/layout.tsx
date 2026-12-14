import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Mono, VT323 } from 'next/font/google';
import './globals.css';

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-ttx-mono',
  display: 'swap',
});

const vt323 = VT323({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-ttx-double',
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'TELETEXTO · Tercera RFEF Grupo 10',
  description:
    'Resultados, clasificación, goleadores y calendario de Tercera División RFEF Grupo 10 en formato Teletexto clásico.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black',
    title: 'Teletexto G10',
  },
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${ibmPlexMono.variable} ${vt323.variable}`}>
      <body>{children}</body>
    </html>
  );
}
