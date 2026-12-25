import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_EMAIL, DEFAULT_INSTAGRAM, parseInstagram, resolveSocialLinks } from '../lib/social.ts'

describe('lib/social', () => {
  it('normalizes Instagram handles and strips QR tracking parameters', () => {
    assert.deepEqual(
      parseInstagram('https://www.instagram.com/kourtdoesart?knvt=cWVxMXp6YjJzcG1s&utm_source=qr'),
      { href: 'https://www.instagram.com/kourtdoesart', label: '@kourtdoesart' }
    )
    assert.deepEqual(parseInstagram('@kourtdoesart'), {
      href: 'https://www.instagram.com/kourtdoesart',
      label: '@kourtdoesart',
    })
    assert.deepEqual(parseInstagram('kourtdoesart/'), {
      href: 'https://www.instagram.com/kourtdoesart',
      label: '@kourtdoesart',
    })
    assert.equal(parseInstagram(''), null)
    assert.equal(parseInstagram('   '), null)
  })

  it('resolves defaults before migration and respects admin edits/clears after', () => {
    const defaults = resolveSocialLinks({})
    assert.equal(defaults.email, DEFAULT_EMAIL)
    assert.equal(defaults.instagram?.href, DEFAULT_INSTAGRAM)
    assert.equal(defaults.instagram?.label, '@kourtdoesart')

    const custom = resolveSocialLinks({
      email: 'new@example.com',
      instagram: '@newstudio',
    })
    assert.equal(custom.email, 'new@example.com')
    assert.equal(custom.instagram?.href, 'https://www.instagram.com/newstudio')

    const cleared = resolveSocialLinks({ email: '', instagram: '' })
    assert.equal(cleared.email, null)
    assert.equal(cleared.instagram, null)

    const legacy = resolveSocialLinks({ contact: 'legacy@example.com' })
    assert.equal(legacy.email, 'legacy@example.com')
  })
})
