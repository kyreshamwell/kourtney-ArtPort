/**
 * One-time migration: gallery_items -> pieces.
 *
 * For each old row it recovers the Cloudinary public_id out of the stored URL,
 * flips the asset to access_mode "authenticated" so the un-watermarked original
 * stops being publicly fetchable, reads the real dimensions, and writes a new
 * row. Safe to re-run: rows already migrated are skipped.
 *
 *   node scripts/migrate-to-pieces.mjs --dry-run
 *   node scripts/migrate-to-pieces.mjs
 */

import { createClient } from '@supabase/supabase-js'
import { v2 as cloudinary } from 'cloudinary'
import { loadEnv } from './_env.mjs'

loadEnv(import.meta.url)

const dryRun = process.argv.includes('--dry-run')

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
})

/**
 * Old URLs look like
 *   https://res.cloudinary.com/<cloud>/image/upload/<transforms>/gallery/abc.jpg
 * so take everything from the "gallery" folder segment onward and drop the
 * extension. Falls back to skipping transformation-looking segments.
 */
function publicIdFromUrl(url) {
  const afterUpload = url.split('/image/upload/')[1]
  if (!afterUpload) return null

  const segments = afterUpload.split('/')
  let start = segments.indexOf('gallery')

  if (start === -1) {
    start = 0
    while (
      start < segments.length - 1 &&
      (/^v\d+$/.test(segments[start]) || /^[a-z]{1,3}_/.test(segments[start]))
    ) {
      start++
    }
  }

  return segments.slice(start).join('/').replace(/\.[a-z0-9]+$/i, '')
}

function slugify(value) {
  return (
    value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'untitled'
  )
}

const { data: oldRows, error } = await supabase
  .from('gallery_items')
  .select('*')
  .order('created_at', { ascending: false })

if (error) throw error
console.log(`Found ${oldRows.length} rows in gallery_items`)

const { data: existing } = await supabase.from('pieces').select('slug, cloudinary_id')
const takenSlugs = new Set((existing || []).map((row) => row.slug))
const migratedIds = new Set((existing || []).map((row) => row.cloudinary_id))

let order = 0
let migrated = 0
let skipped = 0

for (const row of oldRows) {
  const publicId = publicIdFromUrl(row.image_url)

  if (!publicId) {
    console.warn(`  skip "${row.title}": could not parse a public_id from its URL`)
    skipped++
    continue
  }
  if (migratedIds.has(publicId)) {
    console.log(`  skip "${row.title}": already migrated`)
    skipped++
    continue
  }

  let asset
  try {
    asset = await cloudinary.api.resource(publicId, { type: 'upload' })
  } catch {
    console.warn(`  skip "${row.title}": no Cloudinary asset at ${publicId}`)
    skipped++
    continue
  }

  let slug = slugify(row.title)
  let n = 2
  while (takenSlugs.has(slug)) slug = `${slugify(row.title)}-${n++}`
  takenSlugs.add(slug)

  const piece = {
    slug,
    title: row.title,
    medium: row.category || null,
    description: row.description || null,
    cloudinary_id: asset.public_id,
    width: asset.width,
    height: asset.height,
    sort_order: order++,
    is_published: true,
    created_at: row.created_at,
  }

  if (dryRun) {
    console.log(`  would migrate "${row.title}" -> ${slug} (${asset.width}x${asset.height})`)
    continue
  }

  // Close the hole: the clean original stops resolving without a signature.
  if (asset.access_mode !== 'authenticated') {
    await cloudinary.api.update(asset.public_id, { access_mode: 'authenticated' })
  }

  const { error: insertError } = await supabase.from('pieces').insert(piece)
  if (insertError) {
    console.error(`  FAILED "${row.title}":`, insertError.message)
    skipped++
    continue
  }

  console.log(`  migrated "${row.title}" -> /work/${slug}`)
  migrated++
}

console.log(`\nDone. ${migrated} migrated, ${skipped} skipped.`)
if (dryRun) console.log('Dry run: nothing was written.')
else console.log('Verify the site, then drop the old table: drop table gallery_items;')
