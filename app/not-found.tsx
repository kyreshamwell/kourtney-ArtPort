import Link from 'next/link'
import Window, { Dots } from '@/components/Window'

/**
 * Root 404 for unmatched top-level URLs (e.g. old routes or typos), styled in
 * the same 1995 window theme so visitors never hit an unstyled dark page.
 */
export default function RootNotFound() {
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
          </div>
        </header>

        <main>
          <Window title="not found">
            <div className="missing">
              <p className="missing-title">This page isn&apos;t here.</p>
              <p>It may have been moved or taken down.</p>
              <Link href="/" className="btn">
                go home
              </Link>
            </div>
          </Window>
        </main>
      </div>
    </div>
  )
}
