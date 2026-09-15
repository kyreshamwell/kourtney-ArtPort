/**
 * Create an admin account.
 *
 * Public signups are off, so the only way an account can exist is for someone
 * with the service role key to make it. That is you, here.
 *
 *   node scripts/create-user.mjs you@example.com yourpassword
 *   node scripts/create-user.mjs you@example.com yourpassword --reset
 *   node scripts/create-user.mjs --list
 *
 * The account is created pre-confirmed, so no email is ever sent and none needs
 * to arrive. Any account made this way can sign in at /login.
 */

import { createClient } from '@supabase/supabase-js'
import { loadEnv } from './_env.mjs'

loadEnv(import.meta.url)

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
)

async function list() {
  const { data, error } = await supabase.auth.admin.listUsers()
  if (error) throw error

  if (data.users.length === 0) {
    console.log('No accounts yet. Create one:')
    console.log('  node scripts/create-user.mjs you@example.com yourpassword')
    return
  }

  console.log(`${data.users.length} account(s):\n`)
  for (const user of data.users) {
    const confirmed = user.email_confirmed_at ? 'confirmed' : 'UNCONFIRMED'
    const seen = user.last_sign_in_at
      ? `last signed in ${new Date(user.last_sign_in_at).toLocaleString()}`
      : 'never signed in'
    console.log(`  ${user.email}  (${confirmed}, ${seen})`)
  }
}

async function createOrReset(email, password, reset) {
  const { data: existing, error: listError } = await supabase.auth.admin.listUsers()
  if (listError) throw listError

  const match = existing.users.find(
    (user) => user.email?.toLowerCase() === email.toLowerCase()
  )

  if (match) {
    if (!reset) {
      console.error(`${email} already exists.`)
      console.error('To change its password, re-run with --reset')
      process.exit(1)
    }

    const { error } = await supabase.auth.admin.updateUserById(match.id, {
      password,
      email_confirm: true,
    })
    if (error) throw error

    console.log(`Password reset for ${email}`)
  } else {
    const { error } = await supabase.auth.admin.createUser({
      email,
      password,
      // Skips the confirmation email entirely. Supabase's built-in mail sender
      // is rate limited and not meant for production, so we never rely on it.
      email_confirm: true,
    })
    if (error) throw error

    console.log(`Created ${email}`)
  }

  console.log('\nSign in at http://localhost:3000/login')
}

const args = process.argv.slice(2)

if (args.includes('--list')) {
  await list()
} else {
  const [email, password] = args.filter((arg) => !arg.startsWith('--'))

  if (!email || !password) {
    console.error('Usage: node scripts/create-user.mjs <email> <password> [--reset]')
    console.error('       node scripts/create-user.mjs --list')
    process.exit(1)
  }
  if (password.length < 6) {
    console.error('Supabase requires at least 6 characters.')
    process.exit(1)
  }

  await createOrReset(email, password, args.includes('--reset'))
}
