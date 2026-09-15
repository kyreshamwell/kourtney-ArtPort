import { readFileSync } from 'node:fs'

/** Load .env.local without pulling in a dependency. */
export function loadEnv(importMetaUrl) {
  const contents = readFileSync(new URL('../.env.local', importMetaUrl), 'utf8')

  for (const line of contents.split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, '')
    }
  }

  const required = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME',
    'CLOUDINARY_API_KEY',
    'CLOUDINARY_API_SECRET',
  ]
  const missing = required.filter((name) => !process.env[name])

  if (missing.length) {
    console.error(`Missing in .env.local:\n  ${missing.join('\n  ')}`)
    process.exit(1)
  }
}
