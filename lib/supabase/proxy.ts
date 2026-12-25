import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED = ['/admin', '/api/pieces', '/api/site', '/api/uploads', '/api/posts', '/api/journey']

/**
 * Runs on every request. Two jobs: refresh the auth token so sessions do not
 * expire mid-use, and bounce signed-out visitors away from admin surfaces.
 *
 * The response object has to be built this way. Supabase may rotate the auth
 * cookies here, and those Set-Cookie headers must survive onto whatever
 * response we end up returning.
 */
export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname
  const isProtected = PROTECTED.some((prefix) => path.startsWith(prefix))

  // The public site never needs to know who is signed in. Skipping here saves a
  // round trip to Supabase on every gallery, about and piece page view.
  if (!isProtected && path !== '/login') {
    return NextResponse.next({ request })
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value)
          }
          response = NextResponse.next({ request })
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options)
          }
        },
      },
    }
  )

  // getUser() revalidates against Supabase. Do not swap it for getSession(),
  // which trusts the cookie without checking and can be spoofed.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user && isProtected) {
    // API callers get a status they can handle; pages get the login screen.
    if (path.startsWith('/api/')) {
      return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
    }

    const login = request.nextUrl.clone()
    login.pathname = '/login'
    login.searchParams.set('next', path)
    return NextResponse.redirect(login)
  }

  if (user && path === '/login') {
    const admin = request.nextUrl.clone()
    admin.pathname = '/admin'
    admin.search = ''
    return NextResponse.redirect(admin)
  }

  return response
}
