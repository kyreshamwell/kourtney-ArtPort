import Link from 'next/link'
import Window from '@/components/Window'
import { pieceMeta } from '@/components/PieceTile'
import { getSiteData } from '@/lib/server/site-data'

export const revalidate = 3600

/**
 * Home is an introduction and one piece, nothing more. The gallery is one click
 * away in the nav, so repeating a grid of work here would just be a worse copy
 * of it.
 */
export default async function HomePage() {
  const { pieces, content } = await getSiteData()

  const featured = pieces[0]
  // First paragraph only; the rest of the bio lives on the about page.
  const intro = (content.bio || '').split('\n').find((line) => line.trim())

  return (
    <>
      {intro && (
        <Window title="welcome">
          <p className="intro">{intro}</p>
        </Window>
      )}

      {featured ? (
        <Window title="newest work">
          <div className="feature">
            <Link href={`/work/${featured.slug}`} className="feature-hang">
              <img
                src={featured.displayUrl}
                alt={featured.title}
                width={featured.width}
                height={featured.height}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                style={{ backgroundImage: `url("${featured.placeholderUrl}")` }}
              />
            </Link>
            <div className="feature-info">
              <span className="label">latest</span>
              <h2>{featured.title}</h2>
              <div className="meta">{pieceMeta(featured)}</div>
              {featured.description && <p className="note">{featured.description}</p>}
              <Link href={`/work/${featured.slug}`} className="btn">
                open this piece
              </Link>
            </div>
          </div>
        </Window>
      ) : (
        <Window title="welcome">
          <p className="empty">Nothing published yet. Work added from the dashboard shows up here.</p>
        </Window>
      )}
    </>
  )
}
