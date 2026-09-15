# Setup

Work top to bottom. Each step is checkable before you move on.

Your Supabase project ref is in `NEXT_PUBLIC_SUPABASE_URL`, the part before
`.supabase.co`. Everywhere below, `<ref>` means that value.

---

## Step 1. Get the service role key

Open **https://supabase.com/dashboard/project/_/settings/api-keys**

Copy the `service_role` key and put it in `.env.local`:

```
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

This key bypasses row level security. It is only ever imported by files under
`lib/server/`. It must never get a `NEXT_PUBLIC_` prefix, because that would
ship full database access to every visitor.

While you are on that page, confirm `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` match what is already in `.env.local`.

---

## Step 2. Create the tables

Open **https://supabase.com/dashboard/project/_/sql/new**

Paste the entire contents of `db/schema.sql` and hit run. It creates `pieces`
and `site_content`, adds the `updated_at` triggers, and sets row level security.

Verify it worked:

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
order by table_name;
```

You want exactly `pieces` and `site_content` (plus `gallery_items` until you
drop it in step 6).

Then confirm RLS is on and the policies are read-only:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public';

select tablename, policyname, cmd
from pg_policies
where schemaname = 'public'
order by tablename;
```

`rowsecurity` must be `true` for both tables, and every policy's `cmd` must be
`SELECT`. If you see an INSERT, UPDATE, or DELETE policy, something is wrong:
there are deliberately none. Writes only happen through route handlers using
the service role key, behind `requireAdmin()`.

---

## Step 3. Turn off public signups

**This is the step that makes the auth model work, so do not skip it.**

Open **https://supabase.com/dashboard/project/_/auth/providers**

Under **Email**, turn **Allow new users to sign up** OFF. Leave Confirm email
ON.

`requireAdmin()` treats any signed-in user as the admin. That is only safe
because nobody can register themselves, so the only accounts that exist are the
ones you deliberately created in step 4. If signups are ever switched back on,
that check becomes worthless and anyone who registers gets the dashboard.

---

## Step 4. Create your own account first

You are the one testing, so make yourself an account before anything else.
Your sister's can wait until the site is actually ready for her.

Turning off signups in step 3 only blocks self-service registration from the
web. It does not stop you: anyone holding the service role key can create
accounts, and that is the intended way in.

```bash
npm run create-user -- you@example.com yourpassword
```

Minimum six characters, Supabase's rule. The account is created pre-confirmed,
so no email is sent and none needs to arrive.

Then sign in at **http://localhost:3000/login**.

Useful variants:

```bash
npm run users
```

lists every account that exists, and

```bash
npm run create-user -- you@example.com newpassword --reset
```

changes a password if you forget one. Without `--reset` it refuses to touch an
existing account, so you cannot clobber one by accident.

If you would rather click than type, the dashboard does the same thing:
**https://supabase.com/dashboard/project/_/auth/users** > Add user > Create new
user, with **Auto Confirm User** ticked.

Check what exists at any point:

```sql
select email, created_at, last_sign_in_at, email_confirmed_at
from auth.users;
```

Every account listed there can reach the dashboard, so when you are done
testing, delete any throwaways you made.

---

## Step 5. Load sample data

```bash
npm run seed
```

This adds eight sample pieces with mixed aspect ratios, one of them left hidden
so you can see the publish toggle do something, plus placeholder bio and
statement text. The images are pulled by Cloudinary from a placeholder service
and uploaded with the same settings as real work, so watermarking and signed
delivery behave exactly as they will in production.

```bash
npm run dev
```

- **http://localhost:3000** the public page
- **http://localhost:3000/admin** redirects to `/login`, then in

Everything the seed creates is prefixed `gallery/seed-`, so removing it can
never touch a real piece:

```bash
npm run seed:clear
```

---

## Step 6. Migrate the real gallery

Your existing pieces are in the old `gallery_items` table, and their
un-watermarked originals are publicly fetchable right now. This is the step
that closes that.

```bash
npm run migrate -- --dry-run
```

Read the output, then run it for real:

```bash
npm run migrate
```

It recovers each Cloudinary `public_id` from the old stored URL, flips the
asset to `access_mode: authenticated`, copies the true dimensions, and writes a
`pieces` row. Old `category` becomes `medium`. Safe to re-run.

Once the site looks right:

```sql
drop table gallery_items;
```

---

## Step 7. Verify the watermark actually holds

The whole point of the image work. Verify it rather than assuming.

1. Load the site, open devtools, copy an image URL. It contains an `s--...--`
   signature segment.
2. Delete just the signature segment and reload. Expect **401**.
3. Put it back, delete the `l_text:...` overlay segment instead. Expect **401**,
   because the signature covers the transformation string.

If either returns an image, uploads are not landing with
`access_mode: authenticated` and the originals are still exposed.

---

## Step 8. Deploy

Add these to **Vercel > Project > Settings > Environment Variables**, for
Production and Preview:

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | same as local |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same as local |
| `SUPABASE_SERVICE_ROLE_KEY` | secret |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | same as local |
| `CLOUDINARY_API_KEY` | secret |
| `CLOUDINARY_API_SECRET` | secret |
| `WATERMARK_TEXT` | `Kourtney Shamwell` |
| `NEXT_PUBLIC_SITE_URL` | your real URL, no trailing slash |
| `CRON_SECRET` | any long random string, Vercel only |

`vercel.json` registers a daily cron at 12:00 UTC hitting
`/api/cron/keepalive`. Supabase pauses free projects after 7 days with no
requests, and a portfolio can easily go a week without a visitor. The public
site would survive that, since it is statically generated and keeps serving the
cached page, but the dashboard and the next deploy would not. One touch a day
resets the timer. Vercel Hobby allows exactly one cron run per day.

---

# How it fits together

**Auth is Supabase, and any signed-in user is the admin.** Public signups are
off, so the only accounts that exist are ones you created with the service role
key. `proxy.ts` refreshes the session on every
request and bounces signed-out visitors, and every write route calls
`requireAdmin()` itself, because a check that lives only in middleware is a
check you can forget to apply.

**Uploads never pass through our server.** Vercel caps request bodies at
4.5MB, well under a real camera file. `/api/uploads/sign` issues a short-lived
signature, the browser POSTs the file straight to Cloudinary, and
`/api/pieces` then verifies the asset is in the `gallery` folder and reads the
true dimensions from Cloudinary rather than trusting the client.

**We store `cloudinary_id`, never a URL.** Sizes, quality, and the watermark
are applied at render time, so changing any of them is a code change rather
than re-uploading the whole portfolio.

**Three variants** come off the one original: `thumb` (900px) for grid tiles,
`display` (1600px) for the lightbox, `og` (1200x630) for link previews. The
grid never loads a full-size file, so the page costs about the same to open
with 15 pieces or 150.

**The public page is a server component**, statically generated and revalidated
whenever the admin saves. Signing needs the API secret, so URL building has to
happen on the server anyway.

## Still to do

- `/work/[slug]` pages. Slugs are generated and shown in the dashboard, but
  nothing renders them yet.
- Route split into `/`, `/gallery`, `/about`. Waiting on the design pass.
- Per-piece Open Graph images. The `og` variant exists and the root layout now
  exports metadata, but individual pieces do not set their own yet.
