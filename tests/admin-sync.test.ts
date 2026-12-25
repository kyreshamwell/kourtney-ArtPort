import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const read = (rel: string) => readFileSync(resolve(process.cwd(), rel), 'utf8')

describe('admin and public site integration contracts', () => {
  it('protects every admin route and write API in proxy.ts', () => {
    const proxy = read('lib/supabase/proxy.ts')
    for (const prefix of ['/admin', '/api/pieces', '/api/site', '/api/uploads', '/api/posts', '/api/journey']) {
      assert.ok(proxy.includes(`'${prefix}'`), `proxy.ts must protect ${prefix}`)
    }
  })

  it('keeps site_content editable keys synced between /api/site, /admin, and /about', () => {
    const apiSite = read('app/api/site/route.ts')
    const admin = read('app/admin/page.tsx')
    const about = read('app/(site)/about/page.tsx')

    for (const key of ['bio', 'statement', 'email', 'instagram', 'location', 'commissions']) {
      assert.ok(apiSite.includes(`'${key}'`), `/api/site must allow editing '${key}'`)
      assert.ok(admin.includes(`content.${key}`), `/admin must bind content.${key}`)
    }
    assert.ok(about.includes('content.location'), '/about must render location')
    assert.ok(about.includes('content.commissions'), '/about must render commissions')
    assert.ok(!about.includes('works in'), '/about must not include removed "works in" section')
    assert.ok(!about.includes('<dt>years</dt>'), '/about must not include removed "years" section')
  })

  it('requires requireAdmin() on every mutating API route', () => {
    const apiFiles = [
      'app/api/pieces/route.ts',
      'app/api/pieces/[id]/route.ts',
      'app/api/site/route.ts',
      'app/api/site/portrait/route.ts',
      'app/api/uploads/sign/route.ts',
      'app/api/posts/route.ts',
      'app/api/posts/[id]/route.ts',
      'app/api/journey/route.ts',
      'app/api/journey/[id]/route.ts',
    ]
    for (const file of apiFiles) {
      const src = read(file)
      assert.ok(src.includes('await requireAdmin()'), `${file} must call requireAdmin()`)
    }
  })

  it('keeps db/schema.sql and db/migration-v2.sql synced for v2 features', () => {
    for (const file of ['db/schema.sql', 'db/migration-v2.sql']) {
      const sql = read(file)
      assert.match(sql, /month\s+int\s+check\s*\(month between 1 and 12\)/i, `${file} must define month`)
      assert.match(sql, /create table if not exists posts/i, `${file} must define posts`)
      assert.match(sql, /create table if not exists journey_items/i, `${file} must define journey_items`)
      assert.ok(sql.includes('kourtdoesart@gmail.com'), `${file} must include art email default`)
      assert.ok(sql.includes('https://www.instagram.com/kourtdoesart'), `${file} must include art IG default`)
      assert.match(sql, /enable row level security/i, `${file} must enable RLS`)
    }
  })

  it('ships all ornate baroque museum frame PNGs referenced by PieceTile', () => {
    for (const file of ['public/frames/gold.png', 'public/frames/silver.png', 'public/frames/bronze.png']) {
      assert.ok(existsSync(resolve(process.cwd(), file)), `${file} must exist`)
    }
  })
})
