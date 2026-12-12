import type { Metadata, Viewport } from 'next';
import { Bebas_Neue, Geist_Mono, Montserrat } from 'next/font/google';
import './globals.css';
import { VagabondProvider } from '@/context/VagabondContext';
import { AppShell } from '@/components/AppShell';

const bebasNeue = Bebas_Neue({
  weight: '400',
  variable: '--font-bebas',
  subsets: ['latin'],
});

const montserrat = Montserrat({
  variable: '--font-montserrat',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'VAGABOND — Train · Track · Transform',
  description:
    'Your personalized fitness & body recomposition companion — become along the way.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon.svg',
    apple: '/icons/icon.svg',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'VAGABOND',
  },
};

export const viewport: Viewport = {
  themeColor: '#15221a',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bebasNeue.variable} ${montserrat.variable} ${geistMono.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-[var(--bg-app)] text-[var(--text-primary)]">
        <VagabondProvider>
          <AppShell>{children}</AppShell>
        </VagabondProvider>
      </body>
    </html>
  );
}
