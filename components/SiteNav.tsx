'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/', label: 'home', icon: '\u{1F3E0}' },
  { href: '/gallery', label: 'gallery', icon: '\u{1F3A8}' },
  { href: '/about', label: 'about', icon: '\u{1F464}' },
]

/**
 * The only client component on the public site, and only because Next does not
 * hand a pathname to a server layout. Everything else renders on the server.
 */
export default function SiteNav() {
  const pathname = usePathname()

  return (
    <nav className="nav">
      {LINKS.map((link) => {
        // /work/<slug> belongs to the gallery as far as the nav is concerned.
        const active =
          link.href === '/'
            ? pathname === '/'
            : pathname.startsWith(link.href) ||
              (link.href === '/gallery' && pathname.startsWith('/work'))

        return (
          <Link key={link.href} href={link.href} aria-current={active ? 'page' : undefined}>
            <span aria-hidden="true">{link.icon}</span>
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}
