import type { Metadata, Viewport } from 'next'
import './globals.css'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://kourtneyshamwell.vercel.app'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Kourtney Shamwell',
    template: '%s | Kourtney Shamwell',
  },
  description: 'Paintings and drawings by Kourtney Shamwell.',
  openGraph: {
    title: 'Kourtney Shamwell',
    description: 'Paintings and drawings by Kourtney Shamwell.',
    url: SITE_URL,
    siteName: 'Kourtney Shamwell',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Lets the taskbar sit clear of the iPhone home indicator via safe-area insets.
  viewportFit: 'cover',
  // Tints the phone's browser bar to match the site instead of flashing white.
  themeColor: '#231a2c',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/*
          Pixelify Sans, DM Mono and Newsreader are the public site.
          Bebas Neue is still used inline by /admin and /login, so it stays.
        */}
        <link
          href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;500;700&family=DM+Mono:ital,wght@0,300;0,400;0,500;1,400&family=Newsreader:ital,opsz,wght@0,6..72,300..600;1,6..72,300..500&family=Bebas+Neue&display=swap"
          rel="stylesheet"
        />
      </head>
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  )
}
