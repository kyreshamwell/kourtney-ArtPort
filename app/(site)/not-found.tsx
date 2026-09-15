import Link from 'next/link'
import Window from '@/components/Window'

/**
 * Shown when a piece does not exist, most often an old link to something she
 * has since deleted or unpublished. Next's built-in 404 renders dark grey text
 * straight onto the purple room, which is close to invisible, so this puts the
 * message in a window like everything else.
 */
export default function NotFound() {
  return (
    <Window title="not found">
      <div className="missing">
        <p className="missing-title">This piece isn&apos;t here.</p>
        <p>It may have been moved or taken down.</p>
        <Link href="/gallery" className="btn">
          see the gallery
        </Link>
      </div>
    </Window>
  )
}
