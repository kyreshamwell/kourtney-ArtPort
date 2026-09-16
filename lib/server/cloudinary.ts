import { v2 as cloudinary } from 'cloudinary'

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
const API_KEY = process.env.CLOUDINARY_API_KEY
const API_SECRET = process.env.CLOUDINARY_API_SECRET

let configured = false

/** Configures on first use rather than at import time, so a build without the
    env vars present does not fail while collecting page data. */
function ensureConfigured() {
  if (configured) return

  if (!CLOUD_NAME || !API_KEY || !API_SECRET) {
    throw new Error('Cloudinary env vars are missing')
  }

  cloudinary.config({
    cloud_name: CLOUD_NAME,
    api_key: API_KEY,
    api_secret: API_SECRET,
    secure: true,
  })
  configured = true
}

/** Every asset lives here. Anything outside it is rejected on ingest. */
export const UPLOAD_FOLDER = 'gallery'

/** Longest edge we are willing to hand out publicly. Enough for screen, not print. */
const DISPLAY_MAX = 1600
/** Grid tiles are cropped square here, on Cloudinary, before the watermark
    goes on. Cropping in the browser instead sliced the watermark in half. */
const THUMB_SIZE = 640
const WATERMARK_TEXT = process.env.WATERMARK_TEXT || 'Kourtney Shamwell'

/**
 * A watermark is only real if the un-watermarked original cannot be fetched.
 * Assets are uploaded with access_mode "authenticated", so Cloudinary refuses
 * any delivery URL without a valid signature, and the signature covers the
 * transformation string. Stripping the overlay out of the URL invalidates it.
 */
function watermark(size: 'large' | 'small' = 'large') {
  const small = size === 'small'
  return [
    {
      overlay: {
        font_family: 'Arial',
        font_size: small ? 24 : 44,
        font_weight: 'bold',
        text: WATERMARK_TEXT,
      },
      color: '#FFFFFF',
      opacity: 32,
      gravity: 'south_east',
      x: small ? 14 : 28,
      y: small ? 11 : 22,
    },
  ]
}

type Variant = 'thumb' | 'display' | 'og' | 'placeholder' | 'portrait'

function transformationFor(variant: Variant) {
  switch (variant) {
    case 'thumb':
      // Grid tiles. Small enough that the page stays light with 100+ pieces.
      // Grid tiles: square, sized for a ~300px tile on a 2x screen.
      return [
        { width: THUMB_SIZE, height: THUMB_SIZE, crop: 'fill', gravity: 'auto', quality: 'auto:good', fetch_format: 'auto' },
        ...watermark('small'),
      ]
    case 'display':
      // Lightbox and single-piece pages.
      return [
        { width: DISPLAY_MAX, height: DISPLAY_MAX, crop: 'limit', quality: 'auto:good', fetch_format: 'auto' },
        ...watermark(),
      ]
    case 'og':
      // Link preview card. Fixed size, cropped, watermarked like everything else.
      return [
        { width: 1200, height: 630, crop: 'fill', gravity: 'auto', quality: 'auto:good', fetch_format: 'auto' },
        ...watermark(),
      ]
    case 'portrait':
      // Her photo on the about page. A fixed 4:5 crop that finds her face, so
      // any phone photo she uploads frames itself. No watermark: this is a
      // picture of the artist, not a piece of work.
      return [
        { width: 600, height: 750, crop: 'fill', gravity: 'auto', quality: 'auto:good', fetch_format: 'auto' },
      ]
    case 'placeholder':
      // A blurred smudge of the real image, a few hundred bytes, shown behind
      // the full file while it loads so nothing ever appears as a blank box.
      // No watermark: at 24px there is nothing to protect.
      return [
        { width: 24, crop: 'scale', quality: 'auto:low', effect: 'blur:400', fetch_format: 'auto' },
      ]
  }
}

/** Build a signed delivery URL. Server-only: signing needs the API secret. */
export function imageUrl(cloudinaryId: string, variant: Variant = 'display') {
  ensureConfigured()
  return cloudinary.url(cloudinaryId, {
    secure: true,
    sign_url: true,
    type: 'upload',
    transformation: transformationFor(variant),
  })
}

/**
 * Params the browser needs to POST a file straight to Cloudinary.
 * Vercel caps request bodies at 4.5MB, so the file must never pass through us.
 * The signature pins the folder and access mode, and Cloudinary rejects it
 * roughly an hour after `timestamp`.
 */
export function signUpload() {
  ensureConfigured()
  const timestamp = Math.round(Date.now() / 1000)
  const params = {
    timestamp,
    folder: UPLOAD_FOLDER,
    access_mode: 'authenticated',
  }

  return {
    ...params,
    signature: cloudinary.utils.api_sign_request(params, API_SECRET!),
    apiKey: API_KEY!,
    cloudName: CLOUD_NAME!,
    endpoint: `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
  }
}

/**
 * Confirm an asset the browser claims to have uploaded really exists, sits in
 * our folder, and is access-restricted. Dimensions come from here rather than
 * from the client so the client cannot lie about them.
 */
export async function verifyUploadedAsset(cloudinaryId: string) {
  ensureConfigured()
  if (!cloudinaryId.startsWith(`${UPLOAD_FOLDER}/`)) {
    throw new Error('Asset is outside the gallery folder')
  }

  const asset = await cloudinary.api.resource(cloudinaryId, { type: 'upload' })

  if (asset.access_mode !== 'authenticated') {
    // Uploaded without the restriction, so the original would be world readable.
    await cloudinary.api.update(cloudinaryId, { access_mode: 'authenticated' })
  }

  return {
    cloudinaryId: asset.public_id as string,
    width: asset.width as number,
    height: asset.height as number,
  }
}

export async function deleteAsset(cloudinaryId: string) {
  ensureConfigured()
  await cloudinary.uploader.destroy(cloudinaryId, { type: 'upload', invalidate: true })
}
