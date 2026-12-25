import Link from 'next/link'
import Window from '@/components/Window'
import { pieceMeta } from '@/components/PieceTile'
import { getSiteData } from '@/lib/server/site-data'
import { listPublishedPosts } from '@/lib/server/posts'

export const revalidate = 3600

function formatPostDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

/**
 * Home is an introduction, her newest piece, and her studio message board.
 * The full gallery is one click away in the nav.
 */
export default async function HomePage() {
  const [{ pieces, content }, posts] = await Promise.all([
    getSiteData(),
    listPublishedPosts(6),
  ])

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

      {posts.length > 0 && (
        <Window
          title="message board"
          status={
            <>
              <i>studio notes &amp; updates</i>
              <i>
                {posts.length} {posts.length === 1 ? 'post' : 'posts'}
              </i>
            </>
          }
        >
          <div className="board">
            {posts.map((post) => (
              <article key={post.id} className="board-post">
                <div className="board-head">
                  {post.title ? <h3>{post.title}</h3> : <span className="label">update</span>}
                  <time className="board-date" dateTime={post.createdAt}>
                    {formatPostDate(post.createdAt)}
                  </time>
                </div>
                <p className="board-body">{post.body}</p>
              </article>
            ))}
          </div>
        </Window>
      )}
    </>
  )
}
