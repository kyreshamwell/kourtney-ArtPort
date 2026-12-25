import { describe, it } from 'node:test'
import assert from 'node:assert/strict'

// Provide test credentials before importing cloudinary helper.
process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ||= 'test-cloud'
process.env.CLOUDINARY_API_KEY ||= 'test-key'
process.env.CLOUDINARY_API_SECRET ||= 'test-secret'
process.env.WATERMARK_TEXT ||= 'Kourtney Shamwell'

const { imageUrl, signUpload, verifyUploadedAsset } = await import('../lib/server/cloudinary.ts')

describe('lib/server/cloudinary', () => {
  it('signs art variants with a light diagonal tiled watermark', () => {
    for (const variant of ['thumb', 'display', 'og'] as const) {
      const url = imageUrl('gallery/sample-art', variant)
      assert.match(url, /^https:\/\/res\.cloudinary\.com\//)
      assert.match(url, /\/s--[^/]+--\//, `${variant} must be signed`)
      assert.match(url, /fl_tiled/, `${variant} must tile the watermark`)
      assert.match(url, /a_-30/, `${variant} must angle the watermark diagonally`)
      assert.match(url, /o_20/, `${variant} must use light 20% opacity`)
      assert.match(url, /l_text:/, `${variant} must include text watermark`)
    }
    // Thumbnails must preserve true aspect ratio (c_limit), never square-cropping (c_fill).
    const thumb = imageUrl('gallery/sample-art', 'thumb')
    assert.match(thumb, /c_limit/, 'thumb must preserve original aspect ratio')
    assert.doesNotMatch(thumb, /c_fill/, 'thumb must not crop artwork to a square')
  })

  it('keeps portrait, journey, and placeholder variants signed without watermarks', () => {
    for (const variant of ['portrait', 'journey', 'placeholder'] as const) {
      const url = imageUrl('gallery/sample-photo', variant)
      assert.match(url, /\/s--[^/]+--\//, `${variant} must be signed`)
      assert.doesNotMatch(url, /l_text:/, `${variant} must not be watermarked`)
    }
  })

  it('signs direct uploads restricted to authenticated gallery folder', () => {
    const signed = signUpload()
    assert.equal(signed.folder, 'gallery')
    assert.equal(signed.access_mode, 'authenticated')
    assert.ok(signed.signature.length > 10)
    assert.match(signed.endpoint, /\/image\/upload$/)
  })

  it('rejects uploaded asset ids outside the gallery folder', async () => {
    await assert.rejects(() => verifyUploadedAsset('other/hack'), /outside the gallery folder/)
    await assert.rejects(() => verifyUploadedAsset('../gallery/hack'), /outside the gallery folder/)
  })
})
