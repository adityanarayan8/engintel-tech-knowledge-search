import type { Metadata } from 'next'
import Link from 'next/link'
import { GearMark } from '@/components/Gears'
import './globals.css'

const site = process.env.NEXT_PUBLIC_SITE_URL
const description =
  'Semantic search across 22,559 public NASA engineering and materials reports, ' +
  'filtered by discipline, material, component and failure mode.'

export const metadata: Metadata = {
  metadataBase: site ? new URL(site) : undefined,
  title: {
    default: 'EngIntel | Engineering Design Knowledge Search',
    template: '%s | EngIntel',
  },
  description,
  alternates: site ? { canonical: '/' } : undefined,
  openGraph: {
    type: 'website',
    siteName: 'EngIntel',
    title: 'EngIntel | Engineering Design Knowledge Search',
    description,
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <div className="bar">
            <Link href="/" className="brand">
              <span className="mark"><GearMark /></span>
              <span className="wordmark">EngIntel</span>
              <span className="brandsep">|</span>
              <span className="brandfull">Engineering Design Knowledge Search</span>
            </Link>
            <nav>
              <Link href="/">Search</Link>
              <Link href="/metrics">Performance</Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer>
          <p>
            Created by Aditya Narayan, 2026. Document metadata from the public{' '}
            <a href="https://ntrs.nasa.gov" target="_blank" rel="noreferrer">NASA Technical Reports Server</a>.
          </p>
        </footer>
      </body>
    </html>
  )
}
