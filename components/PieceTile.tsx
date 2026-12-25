import Link from 'next/link'
import { formatPieceDate } from '@/lib/dates'
import type { PieceView } from '@/lib/types'

export function pieceMeta(piece: PieceView) {
  const date = formatPieceDate(piece.month, piece.year)
  return [piece.medium, piece.dimensions, date].filter(Boolean).join(' / ')
}

/**
 * Exact molding pixel slices measured on each 600x600 transparent PNG so the 4
 * baroque corners stay crisp while the side rails adapt to ANY portrait,
 * landscape, or square painting with zero gaps.
 */
const FRAMES = [
  { name: 'gold', src: '/frames/gold.png', slice: 65, width: 20 },
  { name: 'silver', src: '/frames/silver.png', slice: 76, width: 22 },
  { name: 'bronze', src: '/frames/bronze.png', slice: 92, width: 24 },
] as const

/** Deterministic per-piece ornate museum frame so filtering keeps each piece's frame. */
function hashId(id: string) {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return hash
}

/**
 * One framed artwork on the staggered salon gallery wall.
 * Keeps the piece's exact natural aspect ratio inside an adaptive ornate
 * baroque frame; clicking opens /work/[slug] showing only the raw unframed piece.
 */
export default function PieceTile({
  piece,
  index = 0,
  priority = false,
}: {
  piece: PieceView
  index?: number
  priority?: boolean
}) {
  const hash = hashId(piece.id)
  // Cycle evenly across gold, silver, and bronze so neighboring pieces always mix nicely.
  const frame = FRAMES[index % FRAMES.length]
  // Slight organic scale variety independent of frame color.
  const hangVariant = (hash + index) % 4 === 1 ? 'tile-hang-inset' : ''

  return (
    <Link href={`/work/${piece.slug}`} className={`tile ${hangVariant}`.trim()}>
      <span
        className={`salon-frame salon-frame-${frame.name}`}
        style={{
          display: 'block',
          borderStyle: 'solid',
          borderColor: 'transparent',
          borderWidth: `var(--frame-w, ${frame.width}px)`,
          borderImageSource: `url("${frame.src}")`,
          borderImageSlice: frame.slice,
          borderImageRepeat: 'stretch',
        }}
      >
        <img
          className="tile-shot"
          src={piece.thumbUrl}
          alt={piece.title}
          width={piece.width}
          height={piece.height}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          style={{
            position: 'static',
            display: 'block',
            width: '100%',
            height: 'auto',
            aspectRatio: `${piece.width} / ${piece.height}`,
            backgroundImage: `url("${piece.placeholderUrl}")`,
          }}
        />
      </span>
      <div className="tile-caption">
        <b>{piece.title.toLowerCase()}</b>
        <br />
        <em>{pieceMeta(piece)}</em>
      </div>
    </Link>
  )
}
