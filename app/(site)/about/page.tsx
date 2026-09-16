import Link from 'next/link'
import type { Metadata } from 'next'
import Window from '@/components/Window'
import { getSiteData } from '@/lib/server/site-data'
import { PORTRAIT_KEY, portraitView } from '@/lib/server/portrait'

export const revalidate = 3600

export const metadata: Metadata = {
  title: 'About',
  description: 'About Kourtney Shamwell.',
}

const paragraphs = (value?: string) => (value || '').split('\n').filter((line) => line.trim())

export default async function AboutPage() {
  const { pieces, content } = await getSiteData()

  const statement = paragraphs(content.statement)
  const bio = paragraphs(content.bio)
  const contact = (content.contact || '').trim()
  const portrait = portraitView(content[PORTRAIT_KEY])

  // The facts panel is derived from the published work, so it can never drift
  // out of date or say something she did not put there.
  const mediums = Array.from(new Set(pieces.map((piece) => piece.medium).filter(Boolean)))
  const years = pieces.map((piece) => piece.year).filter((year): year is number => Boolean(year))
  const span = years.length
    ? Math.min(...years) === Math.max(...years)
      ? String(years[0])
      : `${Math.min(...years)}–${Math.max(...years)}`
    : null

  const isEmail = contact.includes('@') && !contact.includes(' ')

  return (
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
              <dt>pieces</dt>
              <dd>
                <Link href="/gallery">{pieces.length}</Link>
              </dd>
            </div>
            {span && (
              <div>
                <dt>years</dt>
                <dd>{span}</dd>
              </div>
            )}
            {mediums.length > 0 && (
              <div>
                <dt>works in</dt>
                <dd>{mediums.join(', ')}</dd>
              </div>
            )}
            {contact && (
              <div>
                <dt>contact</dt>
                <dd>{isEmail ? <a href={`mailto:${contact}`}>{contact}</a> : contact}</dd>
              </div>
            )}
          </dl>
        </aside>
      </div>
    </Window>
  )
}
