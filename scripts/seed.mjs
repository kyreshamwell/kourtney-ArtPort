/**
 * Sample data, so you can see the public page and the dashboard with real
 * content before doing any design work.
 *
 * Images are fetched by Cloudinary from a placeholder service and uploaded with
 * the same access_mode: authenticated as real work, so watermarking and signed
 * delivery behave exactly as they will in production.
 *
 *   node scripts/seed.mjs          add the sample pieces
 *   node scripts/seed.mjs --clear  remove them again
 *
 * Everything it creates is prefixed "gallery/seed-", so --clear can never touch
 * a real piece.
 */

import { createClient } from '@supabase/supabase-js'
import { v2 as cloudinary } from 'cloudinary'
import { loadEnv } from './_env.mjs'

loadEnv(import.meta.url)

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

const SEED_PREFIX = 'gallery/seed-'

// Deliberately mixed aspect ratios: a real portfolio is not all squares, and
// the grid needs to look right when it is not.
const SAMPLES = [
  { slug: 'morning-window',   title: 'Morning Window',    medium: 'Oil on canvas',   year: 2026, dimensions: '24" x 36"', w: 1200, h: 1600, description: 'Light study done over three sittings in early spring.' },
  { slug: 'study-in-ochre',   title: 'Study in Ochre',    medium: 'Acrylic',         year: 2026, dimensions: '18" x 18"', w: 1400, h: 1400, description: 'A limited palette exercise, warm tones only.' },
  { slug: 'the-long-hallway', title: 'The Long Hallway',  medium: 'Charcoal',        year: 2025, dimensions: '11" x 17"', w: 1600, h: 1100, description: 'Perspective drawing from the school corridor.' },
  { slug: 'blue-hour',        title: 'Blue Hour',         medium: 'Digital',         year: 2026, dimensions: null,        w: 1600, h: 900,  description: 'Painted in Procreate over about six hours.' },
  { slug: 'hands-i',          title: 'Hands I',           medium: 'Graphite',        year: 2025, dimensions: '9" x 12"',  w: 1100, h: 1500, description: 'First in an ongoing series of hand studies.' },
  { slug: 'hands-ii',         title: 'Hands II',          medium: 'Graphite',        year: 2025, dimensions: '9" x 12"',  w: 1100, h: 1500, description: 'Second in the series.' },
  { slug: 'still-life-pears', title: 'Still Life, Pears', medium: 'Oil on canvas',   year: 2025, dimensions: '16" x 20"', w: 1500, h: 1200, description: 'Classic setup, north-facing light.' },
  { slug: 'untitled-draft',   title: 'Untitled (draft)',  medium: 'Acrylic',         year: 2026, dimensions: null,        w: 1300, h: 1300, description: 'Unfinished. Left hidden to show the publish toggle.', hidden: true },
]

const SAMPLE_PORTRAIT_ID = `${SEED_PREFIX}portrait`

/** The old site's photo of her, so the about page shows something real. */
async function seedPortrait() {
  const photo = new URL('../public/thePhoto.jpeg', import.meta.url).pathname
  const asset = await cloudinary.uploader.upload(photo, {
    public_id: SAMPLE_PORTRAIT_ID,
    access_mode: 'authenticated',
    overwrite: true,
  })
  const { error } = await supabase
    .from('site_content')
    .upsert({ key: 'portrait', value: asset.public_id }, { onConflict: 'key' })
  if (error) throw error
  console.log(`  added sample photo (${asset.width}x${asset.height})`)
}

async function clear() {
  const { data, error } = await supabase
    .from('pieces')
    .delete()
    .like('cloudinary_id', `${SEED_PREFIX}%`)
    .select('cloudinary_id, title')

  if (error) throw error

  for (const row of data || []) {
    try {
      await cloudinary.uploader.destroy(row.cloudinary_id, { type: 'upload', invalidate: true })
    } catch {
      console.warn(`  could not delete asset ${row.cloudinary_id}`)
    }
    console.log(`  removed "${row.title}"`)
  }

  // Only unset the photo if it is still the sample one; never touch a real upload.
  const { data: photo } = await supabase.from('site_content').select('value').eq('key', 'portrait').maybeSingle()
  if (photo?.value === SAMPLE_PORTRAIT_ID) {
    await supabase.from('site_content').upsert({ key: 'portrait', value: '' }, { onConflict: 'key' })
    try {
      await cloudinary.uploader.destroy(SAMPLE_PORTRAIT_ID, { type: 'upload', invalidate: true })
    } catch {}
    console.log('  removed sample photo')
  }

  console.log(`\nCleared ${data?.length ?? 0} sample pieces.`)
}

async function seed() {
  console.log(`Seeding ${SAMPLES.length} sample pieces...\n`)

  let order = 0
  let added = 0

  for (const sample of SAMPLES) {
    const publicId = `${SEED_PREFIX}${sample.slug}`

    const { data: existing } = await supabase
      .from('pieces')
      .select('id')
      .eq('cloudinary_id', publicId)
      .maybeSingle()

    if (existing) {
      console.log(`  skip "${sample.title}": already seeded`)
      order++
      continue
    }

    // Cloudinary fetches the remote file itself, so nothing streams through here.
    const asset = await cloudinary.uploader.upload(
      `https://picsum.photos/seed/${sample.slug}/${sample.w}/${sample.h}`,
      {
        public_id: publicId,
        access_mode: 'authenticated',
        overwrite: true,
      }
    )

    const { error } = await supabase.from('pieces').insert({
      slug: sample.slug,
      title: sample.title,
      medium: sample.medium,
      year: sample.year,
      dimensions: sample.dimensions,
      description: sample.description,
      cloudinary_id: asset.public_id,
      width: asset.width,
      height: asset.height,
      sort_order: order++,
      is_published: !sample.hidden,
    })

    if (error) {
      console.error(`  FAILED "${sample.title}": ${error.message}`)
      continue
    }

    console.log(`  added "${sample.title}" (${asset.width}x${asset.height})${sample.hidden ? ' [hidden]' : ''}`)
    added++
  }

  // Give the about page something to render too.
  await supabase.from('site_content').upsert(
    [
      {
        key: 'bio',
        value:
          'Kourtney Shamwell is a senior in high school pursuing a degree in art.\nShe works mainly in oil, acrylic, and graphite, with occasional digital pieces.',
      },
      {
        key: 'statement',
        value:
          'I am interested in ordinary light and ordinary rooms, and in what happens when you look at them long enough to stop seeing them as ordinary.',
      },
      { key: 'contact', value: 'hello@example.com' },
    ],
    { onConflict: 'key' }
  )

  await seedPortrait()

  console.log(`\nDone. ${added} added.`)
  console.log('Run "npm run dev", then open http://localhost:3000 and /admin.')
}

if (process.argv.includes('--clear')) {
  await clear()
} else if (process.argv.includes('--portrait')) {
  await seedPortrait()
} else {
  await seed()
}
