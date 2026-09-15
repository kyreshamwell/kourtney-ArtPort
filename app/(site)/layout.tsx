import Link from 'next/link'
import SiteNav from '@/components/SiteNav'
import { Dots } from '@/components/Window'
import { getSiteData } from '@/lib/server/site-data'

/**
 * The frame the whole public site lives in: name, nav, and a taskbar footer.
 * Only the main column changes between routes.
 *
 * Nothing in here is hardcoded copy. The name is hers, the count is live, and
 * everything with actual words in it comes from the dashboard.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { pieces, error } = await getSiteData()

  return (
    <div className="site">
      <div className="shell">
        <header className="win">
          <div className="win-bar">
            <b>Kourtney Shamwell</b>
            <Dots />
          </div>
          <div className="win-pad mast">
            <Link href="/" className="mast-sig">
              Kourtney <em>Shamwell</em>
            </Link>
            <span className="mast-stat">
              {pieces.length} {pieces.length === 1 ? 'PIECE' : 'PIECES'}
            </span>
          </div>
        </header>

        <div className="win">
          <SiteNav />
        </div>

        <main>{children}</main>

        {error && (
          <div className="win">
            <div className="status">
              <i className="status-warn">
                The gallery could not be loaded just now. Try refreshing in a minute.
              </i>
            </div>
          </div>
        )}

        <footer className="site-foot">all work &copy; Kourtney Shamwell</footer>
      </div>

      {/* A footer in costume. Site links and nothing else. */}
      <div className="taskbar">
        <div className="taskbar-brand">
          <i aria-hidden="true" />
          Kourtney
        </div>
        <nav className="taskbar-links" aria-label="Footer">
          <Link href="/">home</Link>
          <Link href="/gallery">gallery</Link>
          <Link href="/about">about</Link>
        </nav>
        <div className="taskbar-clock">
          {pieces.length} {pieces.length === 1 ? 'ITEM' : 'ITEMS'}
        </div>
      </div>
    </div>
  )
}
