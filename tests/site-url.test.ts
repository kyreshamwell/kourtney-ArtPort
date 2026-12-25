import { describe, it, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { getSiteUrl, getSiteHost } from '../lib/site-url.ts'
import { safeRedirectPath } from '../lib/safe-redirect.ts'

const ORIGINAL_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL

afterEach(() => {
  if (ORIGINAL_SITE_URL === undefined) delete process.env.NEXT_PUBLIC_SITE_URL
  else process.env.NEXT_PUBLIC_SITE_URL = ORIGINAL_SITE_URL
})

describe('lib/site-url', () => {
  it('normalizes bare domains without crashing', () => {
    process.env.NEXT_PUBLIC_SITE_URL = 'kourtneyshamwell.com'
    assert.equal(getSiteUrl(), 'https://kourtneyshamwell.com')
    assert.equal(getSiteHost(), 'kourtneyshamwell.com')
  })

  it('falls back cleanly when unset or malformed', () => {
    delete process.env.NEXT_PUBLIC_SITE_URL
    assert.equal(getSiteUrl(), 'https://kourtneyshamwell.vercel.app')

    process.env.NEXT_PUBLIC_SITE_URL = 'not a valid url :///'
    assert.equal(getSiteUrl(), 'https://kourtneyshamwell.vercel.app')
  })
})

describe('lib/safe-redirect', () => {
  it('allows relative paths and blocks open redirects', () => {
    assert.equal(safeRedirectPath('/admin'), '/admin')
    assert.equal(safeRedirectPath('/gallery?medium=Oil'), '/gallery?medium=Oil')
    assert.equal(safeRedirectPath('https://evil.com'), '/admin')
    assert.equal(safeRedirectPath('//evil.com'), '/admin')
    assert.equal(safeRedirectPath('/\\evil.com'), '/admin')
    assert.equal(safeRedirectPath(null), '/admin')
  })
})
