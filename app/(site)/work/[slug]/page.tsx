import Link from 'next/link'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Window from '@/components/Window'
import ArtworkViewer from '@/components/ArtworkViewer'
import { formatPieceDate } from '@/lib/dates'
import { getSiteHost } from '@/lib/site-url'
import { findBySlug } from '@/lib/server/pieces'
import { getSiteData } from '@/lib/server/site-data'

export const revalidate = 3600

type Props = { params: Promise<{ slug: string }> }

const SITE_HOST = getSiteHost()

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const piece = await findBySlug(slug)
  if (!piece) return { title: 'Not found' }

  const date = formatPieceDate(piece.month, piece.year)
  const description =
    piece.description || [piece.medium, piece.dimensions, date].filter(Boolean).join(', ')

  return {
    title: piece.title,
    description,
    openGraph: {
      title: piece.title,
      description,
      type: 'article',
      images: [{ url: piece.ogUrl, width: 1200, height: 630, alt: piece.title }],
    },
    twitter: { card: 'summary_large_image', images: [piece.ogUrl] },
  }
}

/**
 * Only published pieces are in the list, so an unpublished slug 404s here even
 * though it shows in the dashboard. That is what the publish toggle is for.
 */
export default async function PiecePage({ params }: Props) {
  const { slug } = await params
  const { pieces, error } = await getSiteData()

  // A database hiccup should not masquerade as a missing page.
  if (error) throw new Error(error)

  const index = pieces.findIndex((piece) => piece.slug === slug)
  if (index === -1) notFound()

  const piece = pieces[index]
  const prev = pieces[index - 1]
  const next = pieces[index + 1]

  return (
    <Window
      title={`${piece.slug}.jpg`}
      status={
        <>
          <i>
            {SITE_HOST}/work/{piece.slug}
          </i>
          <i>
            {index + 1} of {pieces.length}
          </i>
        </>
      }
    >
      <article className="piece">
        <div className="piece-hang">
          <ArtworkViewer
            src={piece.displayUrl}
            placeholderUrl={piece.placeholderUrl}
            alt={piece.title}
            width={piece.width}
            height={piece.height}
          />
        </div>

        <div className="piece-info">
          <Link href="/gallery" className="back">
            &larr; gallery
          </Link>

          <h1>{piece.title}</h1>

          <dl className="details">
            {piece.medium && (
              <div>
                <dt>medium</dt>
                <dd>{piece.medium}</dd>
              </div>
            )}
            {piece.dimensions && (
              <div>
                <dt>size</dt>
                <dd>{piece.dimensions}</dd>
              </div>
            )}
            {formatPieceDate(piece.month, piece.year) && (
              <div>
                <dt>date</dt>
                <dd>{formatPieceDate(piece.month, piece.year)}</dd>
              </div>
            )}
          </dl>

          {piece.description && <p className="note">{piece.description}</p>}

          <nav className="pager" aria-label="More pieces">
            {prev ? (
              <Link href={`/work/${prev.slug}`} className="btn" rel="prev">
                &larr; {prev.title.toLowerCase()}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`/work/${next.slug}`} className="btn" rel="next">
                {next.title.toLowerCase()} &rarr;
              </Link>
            )}
          </nav>
        </div>
      </article>
    </Window>
  )
}
