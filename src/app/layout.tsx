import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Geist_Mono, Inter } from 'next/font/google';
import './globals.css';
import { VagabondProvider } from '@/context/VagabondContext';
import { AppShell } from '@/components/AppShell';

const bricolage = Bricolage_Grotesque({
  weight: ['500', '600', '700', '800'],
  variable: '--font-bricolage',
  subsets: ['latin'],
});

const inter = Inter({
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'VAGABOND — Field Log · Train · Track · Transform',
  description:
    'Your personalized fitness & body recomposition companion — become along the way.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'VAGABOND',
  },
};

export const viewport: Viewport = {
  themeColor: '#0A0D0B',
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
      className={`${bricolage.variable} ${inter.variable} ${geistMono.variable} dark h-full antialiased`}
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
