import { NextResponse } from 'next/server'
import { NotAuthorized } from './auth'

/** Turn a thrown error into a response without leaking internals to the client. */
export function fail(error: unknown) {
  if (error instanceof NotAuthorized) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }

  console.error(error)
  return NextResponse.json({ error: 'Something went wrong' }, { status: 500 })
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 })
}
