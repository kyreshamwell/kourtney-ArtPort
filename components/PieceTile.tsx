import Link from 'next/link'
import type { PieceView } from '@/lib/types'

export function pieceMeta(piece: PieceView) {
  return [piece.medium, piece.dimensions, piece.year].filter(Boolean).join(' / ')
}

/**
 * One tile, used by the gallery. The thumbnail arrives already square from
 * Cloudinary, with the watermark placed after the crop so it is never cut.
 *
 * The blurred placeholder is painted as the img's own background, so while the
 * real file loads the tile shows a soft smudge of the painting instead of a
 * blank white square. No JavaScript needed: the real image simply covers it.
 */
export default function PieceTile({ piece, priority = false }: { piece: PieceView; priority?: boolean }) {
  return (
    <Link href={`/work/${piece.slug}`} className="tile">
      <img
        className="tile-shot"
        src={piece.thumbUrl}
        alt={piece.title}
        width={640}
        height={640}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
        style={{ backgroundImage: `url("${piece.placeholderUrl}")` }}
      />
      <div>
        <b>{piece.title.toLowerCase()}</b>
        <br />
        <em>{pieceMeta(piece)}</em>
      </div>
    </Link>
  )
}
