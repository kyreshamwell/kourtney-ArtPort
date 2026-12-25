'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { safeRedirectPath } from '@/lib/safe-redirect'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)

    const supabase = createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })

    if (signInError) {
      setError(signInError.message)
      setBusy(false)
      return
    }

    // refresh() so the server re-reads the new auth cookie before we navigate.
    const next = safeRedirectPath(searchParams.get('next'), '/admin')
    router.push(next)
    router.refresh()
  }

  const field =
    'w-full px-4 py-3 rounded-lg bg-white/60 border border-white/40 shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className="block text-sm font-semibold text-gray-900 mb-2">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          required
          className={field}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-semibold text-gray-900 mb-2">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          className={field}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      {error && (
        <p className="rounded-lg bg-red-100 px-4 py-3 text-sm font-medium text-red-900">{error}</p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full bg-gray-900/85 text-white px-8 py-3 rounded-full font-semibold hover:bg-gray-900 shadow-lg disabled:opacity-50"
      >
        {busy ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  )
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md backdrop-blur-lg bg-white/30 rounded-2xl p-8 border border-white/20 shadow-xl">
        <h1
          className="text-4xl text-gray-900 mb-2 tracking-wider"
          style={{ fontFamily: "'Bebas Neue', sans-serif" }}
        >
          SIGN IN
        </h1>
        <p className="text-sm text-gray-700 mb-6">Portfolio admin.</p>

        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  )
}
