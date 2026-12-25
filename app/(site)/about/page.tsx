import Link from 'next/link'
import type { Metadata } from 'next'
import Window from '@/components/Window'
import { getSiteData } from '@/lib/server/site-data'
import { PORTRAIT_KEY, portraitView } from '@/lib/server/portrait'
import { listPublishedJourney } from '@/lib/server/journey'
import { resolveSocialLinks } from '@/lib/social'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'About',
  description: 'About Kourtney Shamwell.',
}

const paragraphs = (value?: string) => (value || '').split('\n').filter((line) => line.trim())

export default async function AboutPage() {
  const [{ pieces, content }, journey] = await Promise.all([
    getSiteData(),
    listPublishedJourney(),
  ])

  const statement = paragraphs(content.statement)
  const bio = paragraphs(content.bio)
  const portrait = portraitView(content[PORTRAIT_KEY])
  const { email, instagram } = resolveSocialLinks(content)
  const location = (content.location || '').trim()
  const commissions = (content.commissions || '').trim()

  return (
    <>
      <Window title="about">
        <div className="about">
          <div className="about-text">
            {statement.length === 0 && bio.length === 0 ? (
              <p className="empty">Nothing written here yet.</p>
            ) : (
              <>
                {statement.length > 0 && (
                  <div className="statement">
                    {statement.map((line, index) => (
                      <p key={`s-${index}`}>{line}</p>
                    ))}
                  </div>
                )}
                {bio.map((line, index) => (
                  <p key={`b-${index}`}>{line}</p>
                ))}
              </>
            )}
          </div>

          <aside className="facts" aria-label="At a glance">
            {portrait && (
              <img
                className="portrait"
                src={portrait.url}
                alt="Kourtney Shamwell"
                width={600}
                height={750}
                decoding="async"
                style={{ backgroundImage: `url("${portrait.placeholderUrl}")` }}
              />
            )}
            <span className="label">at a glance</span>
            <dl>
              <div>
                <dt>gallery</dt>
                <dd>
                  <Link href="/gallery">
                    {pieces.length} {pieces.length === 1 ? 'piece' : 'pieces'}
                  </Link>
                </dd>
              </div>
              {location && (
                <div>
                  <dt>based in</dt>
                  <dd>{location}</dd>
                </div>
              )}
              {commissions && (
                <div>
                  <dt>commissions</dt>
                  <dd>{commissions}</dd>
                </div>
              )}
              {instagram && (
                <div>
                  <dt>instagram</dt>
                  <dd>
                    <a href={instagram.href} target="_blank" rel="noopener noreferrer">
                      {instagram.label}
                    </a>
                  </dd>
                </div>
              )}
              {email && (
                <div>
                  <dt>email</dt>
                  <dd>
                    <a href={`mailto:${email}`}>{email}</a>
                  </dd>
                </div>
              )}
            </dl>
          </aside>
        </div>
      </Window>

      {journey.length > 0 && (
        <Window title="my art journey">
          <div className="journey-grid">
            {journey.map((item) => (
              <figure key={item.id} className="journey-card" style={{ margin: 0 }}>
                <img
                  className="journey-photo"
                  src={item.imageUrl}
                  alt={item.title}
                  width={item.width}
                  height={item.height}
                  loading="lazy"
                  decoding="async"
                  style={{ backgroundImage: `url("${item.placeholderUrl}")` }}
                />
                {item.era && <span className="journey-era">{item.era}</span>}
                <h3>{item.title}</h3>
                {item.caption && <p>{item.caption}</p>}
              </figure>
            ))}
          </div>
        </Window>
      )}
    </>
  )
}
