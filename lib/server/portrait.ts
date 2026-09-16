import { imageUrl } from './cloudinary'

/** site_content key holding the Cloudinary id of her photo. Empty means none. */
export const PORTRAIT_KEY = 'portrait'

export function portraitView(cloudinaryId?: string | null) {
  if (!cloudinaryId) return null
  return {
    url: imageUrl(cloudinaryId, 'portrait'),
    placeholderUrl: imageUrl(cloudinaryId, 'placeholder'),
  }
}
