import Link from 'next/link'
import type { Metadata } from 'next'
import Window from '@/components/Window'
import PieceTile from '@/components/PieceTile'
import { getSiteData } from '@/lib/server/site-data'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'Gallery',
  description: 'Every published piece by Kourtney Shamwell.',
}

/**
 * The medium filter is plain links, so the filter lives in the URL:
 * /gallery?medium=Charcoal is shareable, survives a refresh, and works with the
 * back button. No client JavaScript.
 */
export default async function GalleryPage({
  searchParams,
}: {
  searchParams: Promise<{ medium?: string }>
}) {
  const { medium } = await searchParams
  const { pieces } = await getSiteData()

  const mediums = Array.from(
    new Set(pieces.map((piece) => piece.medium).filter(Boolean))
  ) as string[]

  const active = medium && mediums.includes(medium) ? medium : null
  const visible = active ? pieces.filter((piece) => piece.medium === active) : pieces

  return (
    <Window
      title="gallery"
      sunk={false}
      status={
        <>
          <i>{active ? `gallery / ${active.toLowerCase()}` : 'gallery / everything'}</i>
          <i>
            {visible.length} of {pieces.length}
          </i>
        </>
      }
    >
      {mediums.length > 1 && (
        <nav className="medbar" aria-label="Filter by medium">
          <Link href="/gallery" aria-current={active === null ? 'true' : undefined}>
            everything
          </Link>
          {mediums.map((name) => (
            <Link
              key={name}
              href={`/gallery?medium=${encodeURIComponent(name)}`}
              aria-current={active === name ? 'true' : undefined}
            >
              {name.toLowerCase()}
            </Link>
          ))}
        </nav>
      )}

      <div className="win-sunk">
        {visible.length === 0 ? (
          <p className="empty">
            {pieces.length === 0 ? 'Nothing published yet.' : 'Nothing in this medium yet.'}
          </p>
        ) : (
          <div className="gallery-wall">
            {visible.map((piece, index) => (
              <PieceTile key={piece.id} piece={piece} index={index} priority={index < 5} />
            ))}
          </div>
        )}
      </div>
    </Window>
  )
}
