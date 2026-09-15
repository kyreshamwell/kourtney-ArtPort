import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/server/auth'
import { signUpload } from '@/lib/server/cloudinary'
import { fail } from '@/lib/server/respond'

/**
 * Hands the admin browser a short-lived signature so it can PUT the file
 * directly to Cloudinary. Nothing here touches the file itself.
 */
export async function POST() {
  try {
    await requireAdmin()
    return NextResponse.json(signUpload())
  } catch (error) {
    return fail(error)
  }
}
