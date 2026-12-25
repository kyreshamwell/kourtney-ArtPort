'use client'

import { useCallback, useEffect, useState } from 'react'
import SignOutButton from '@/components/SignOutButton'
import { MONTHS, formatPieceDate } from '@/lib/dates'
import { DEFAULT_EMAIL, DEFAULT_INSTAGRAM } from '@/lib/social'
import type { JourneyItemView, PieceView, PostView, SiteContent } from '@/lib/types'

const EMPTY_FORM = {
  title: '',
  medium: '',
  month: '',
  year: '',
  dimensions: '',
  description: '',
}

const EMPTY_POST = {
  title: '',
  body: '',
}

const EMPTY_JOURNEY = {
  title: '',
  era: '',
  caption: '',
}

/** Browser to Cloudinary directly. The file never passes through our server. */
async function uploadToCloudinary(file: File, onProgress: (percent: number) => void) {
  const signResponse = await fetch('/api/uploads/sign', { method: 'POST' })
  if (!signResponse.ok) {
    throw new Error((await signResponse.json()).error || 'Could not authorize the upload')
  }
  const sign = await signResponse.json()

  const form = new FormData()
  form.append('file', file)
  form.append('api_key', sign.apiKey)
  form.append('timestamp', String(sign.timestamp))
  form.append('folder', sign.folder)
  form.append('access_mode', sign.access_mode)
  form.append('signature', sign.signature)

  // XHR rather than fetch: art files are large and she needs a progress bar.
  return new Promise<{ public_id: string }>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', sign.endpoint)

    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    })

    request.addEventListener('load', () => {
      if (request.status >= 200 && request.status < 300) {
        resolve(JSON.parse(request.responseText))
      } else {
        reject(new Error('Cloudinary rejected the upload'))
      }
    })
    request.addEventListener('error', () => reject(new Error('Network error during upload')))

    request.send(form)
  })
}

export default function AdminPage() {
  const [pieces, setPieces] = useState<PieceView[]>([])
  const [posts, setPosts] = useState<PostView[]>([])
  const [journey, setJourney] = useState<JourneyItemView[]>([])
  const [content, setContent] = useState<SiteContent>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [reordering, setReordering] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const [form, setForm] = useState(EMPTY_FORM)
  const [file, setFile] = useState<File | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState(EMPTY_FORM)

  const [portrait, setPortrait] = useState<{ url: string; placeholderUrl: string } | null>(null)
  const [portraitProgress, setPortraitProgress] = useState<number | null>(null)

  const [postForm, setPostForm] = useState(EMPTY_POST)
  const [editingPostId, setEditingPostId] = useState<string | null>(null)
  const [editPostForm, setEditPostForm] = useState(EMPTY_POST)

  const [journeyForm, setJourneyForm] = useState(EMPTY_JOURNEY)
  const [journeyFile, setJourneyFile] = useState<File | null>(null)
  const [journeyProgress, setJourneyProgress] = useState(0)
  const [editingJourneyId, setEditingJourneyId] = useState<string | null>(null)
  const [editJourneyForm, setEditJourneyForm] = useState(EMPTY_JOURNEY)

  const load = useCallback(async () => {
    try {
      const [piecesResponse, siteResponse, postsResponse, journeyResponse] = await Promise.all([
        fetch('/api/pieces'),
        fetch('/api/site'),
        fetch('/api/posts'),
        fetch('/api/journey'),
      ])
      if (!piecesResponse.ok) throw new Error('Could not load pieces')

      setPieces((await piecesResponse.json()).pieces)
      if (siteResponse.ok) {
        const site = await siteResponse.json()
        const loadedContent: SiteContent = site.content || {}
        // Pre-fill dedicated email & instagram fields with defaults when unset.
        if (!('email' in loadedContent)) {
          loadedContent.email =
            loadedContent.contact?.includes('@') && !loadedContent.contact.includes(' ')
              ? loadedContent.contact
              : DEFAULT_EMAIL
        }
        if (!('instagram' in loadedContent)) {
          loadedContent.instagram = DEFAULT_INSTAGRAM
        }
        setContent(loadedContent)
        setPortrait(site.portrait)
      }
      if (postsResponse.ok) {
        setPosts((await postsResponse.json()).posts || [])
      }
      if (journeyResponse.ok) {
        setJourney((await journeyResponse.json()).items || [])
      }
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Load failed' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // ------------------------------------------------------------------ pieces

  const handleAdd = async () => {
    if (!form.title.trim() || !file) {
      setStatus({ kind: 'error', text: 'A title and an image are both required' })
      return
    }

    setBusy(true)
    setProgress(0)
    setStatus(null)

    try {
      const asset = await uploadToCloudinary(file, setProgress)

      const response = await fetch('/api/pieces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, cloudinaryId: asset.public_id }),
      })
      if (!response.ok) throw new Error((await response.json()).error || 'Could not save the piece')

      setForm(EMPTY_FORM)
      setFile(null)
      const input = document.getElementById('piece-file') as HTMLInputElement | null
      if (input) input.value = ''

      await load()
      setStatus({ kind: 'ok', text: 'Added to the gallery' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Upload failed' })
    } finally {
      setBusy(false)
      setProgress(0)
    }
  }

  const patchPiece = async (id: string, body: Record<string, unknown>) => {
    const response = await fetch(`/api/pieces/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error((await response.json()).error || 'Update failed')
    await load()
  }

  const handleTogglePublished = async (piece: PieceView) => {
    try {
      await patchPiece(piece.id, { isPublished: !piece.isPublished })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Update failed' })
    }
  }

  const handleSaveEdit = async (id: string) => {
    try {
      await patchPiece(id, editForm)
      setEditingId(null)
      setStatus({ kind: 'ok', text: 'Saved' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Update failed' })
    }
  }

  const handleDelete = async (piece: PieceView) => {
    if (!confirm(`Delete "${piece.title}"? This removes the image too and cannot be undone.`)) return

    try {
      const response = await fetch(`/api/pieces/${piece.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error((await response.json()).error || 'Delete failed')
      await load()
      setStatus({ kind: 'ok', text: 'Deleted' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Delete failed' })
    }
  }

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (reordering || target < 0 || target >= pieces.length) return

    const reordered = [...pieces]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(target, 0, moved)
    setPieces(reordered)
    setReordering(true)

    try {
      const response = await fetch('/api/pieces', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: reordered.map((piece) => piece.id) }),
      })
      if (!response.ok) throw new Error('Could not save the new order')
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Reorder failed' })
      await load()
    } finally {
      setReordering(false)
    }
  }

  // ------------------------------------------------------------------ about

  /** Same direct-to-Cloudinary upload as the artwork, then we record it as her photo. */
  const handlePortraitUpload = async (photo: File) => {
    if (!photo.type.startsWith('image/')) {
      setStatus({ kind: 'error', text: 'That file is not an image' })
      return
    }
    setBusy(true)
    setStatus(null)
    setPortraitProgress(0)
    try {
      const uploaded = await uploadToCloudinary(photo, setPortraitProgress)
      const response = await fetch('/api/site/portrait', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cloudinaryId: uploaded.public_id }),
      })
      if (!response.ok) throw new Error((await response.json()).error || 'Could not save the photo')
      setPortrait((await response.json()).portrait)
      setStatus({ kind: 'ok', text: 'Photo updated' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Photo upload failed' })
    } finally {
      setBusy(false)
      setPortraitProgress(null)
    }
  }

  const handlePortraitRemove = async () => {
    if (!confirm('Remove your photo from the about page?')) return
    setBusy(true)
    try {
      const response = await fetch('/api/site/portrait', { method: 'DELETE' })
      if (!response.ok) throw new Error((await response.json()).error || 'Could not remove the photo')
      setPortrait(null)
      setStatus({ kind: 'ok', text: 'Photo removed' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Remove failed' })
    } finally {
      setBusy(false)
    }
  }

  const handleSaveContent = async () => {
    setBusy(true)
    try {
      const response = await fetch('/api/site', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(content),
      })
      if (!response.ok) throw new Error((await response.json()).error || 'Save failed')
      setStatus({ kind: 'ok', text: 'About page saved' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Save failed' })
    } finally {
      setBusy(false)
    }
  }

  // ----------------------------------------------------------- message board

  const handleAddPost = async () => {
    if (!postForm.body.trim()) {
      setStatus({ kind: 'error', text: 'Write a message before posting' })
      return
    }
    setBusy(true)
    setStatus(null)
    try {
      const response = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postForm),
      })
      if (!response.ok) throw new Error((await response.json()).error || 'Could not publish post')
      setPostForm(EMPTY_POST)
      await load()
      setStatus({ kind: 'ok', text: 'Posted to the message board' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Post failed' })
    } finally {
      setBusy(false)
    }
  }

  const patchPost = async (id: string, body: Record<string, unknown>) => {
    const response = await fetch(`/api/posts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error((await response.json()).error || 'Update failed')
    await load()
  }

  const handleDeletePost = async (post: PostView) => {
    if (!confirm(`Delete this post${post.title ? ` ("${post.title}")` : ''}?`)) return
    try {
      const response = await fetch(`/api/posts/${post.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error((await response.json()).error || 'Delete failed')
      await load()
      setStatus({ kind: 'ok', text: 'Post deleted' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Delete failed' })
    }
  }

  // ------------------------------------------------------------- art journey

  const handleAddJourney = async () => {
    if (!journeyForm.title.trim() || !journeyFile) {
      setStatus({ kind: 'error', text: 'A title and a photo are both required' })
      return
    }
    setBusy(true)
    setJourneyProgress(0)
    setStatus(null)
    try {
      const asset = await uploadToCloudinary(journeyFile, setJourneyProgress)
      const response = await fetch('/api/journey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...journeyForm, cloudinaryId: asset.public_id }),
      })
      if (!response.ok) throw new Error((await response.json()).error || 'Could not save photo')

      setJourneyForm(EMPTY_JOURNEY)
      setJourneyFile(null)
      const input = document.getElementById('journey-file') as HTMLInputElement | null
      if (input) input.value = ''

      await load()
      setStatus({ kind: 'ok', text: 'Added to your art journey' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Upload failed' })
    } finally {
      setBusy(false)
      setJourneyProgress(0)
    }
  }

  const patchJourney = async (id: string, body: Record<string, unknown>) => {
    const response = await fetch(`/api/journey/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) throw new Error((await response.json()).error || 'Update failed')
    await load()
  }

  const handleDeleteJourney = async (item: JourneyItemView) => {
    if (!confirm(`Delete "${item.title}"? This removes the photo too.`)) return
    try {
      const response = await fetch(`/api/journey/${item.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error((await response.json()).error || 'Delete failed')
      await load()
      setStatus({ kind: 'ok', text: 'Removed from art journey' })
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Delete failed' })
    }
  }

  const handleMoveJourney = async (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (reordering || target < 0 || target >= journey.length) return

    const reordered = [...journey]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(target, 0, moved)
    setJourney(reordered)
    setReordering(true)

    try {
      const response = await fetch('/api/journey', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: reordered.map((item) => item.id) }),
      })
      if (!response.ok) throw new Error('Could not save the new order')
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Reorder failed' })
      await load()
    } finally {
      setReordering(false)
    }
  }

  const field = 'w-full px-4 py-3 rounded-lg bg-white/40 border border-white/30 shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500'
  const label = 'block text-sm font-semibold text-gray-900 mb-2'

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <div className="max-w-6xl mx-auto pt-16 pb-24 px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex justify-between items-start gap-4">
          <div>
            <h1 className="text-5xl text-gray-900 tracking-wider" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
              ADMIN DASHBOARD
            </h1>
            <p className="text-lg text-gray-700">Add work, post studio updates, and edit your about page.</p>
          </div>
          <SignOutButton />
        </div>

        {status && (
          <div
            className={`mb-6 rounded-lg px-4 py-3 text-sm font-medium ${
              status.kind === 'ok' ? 'bg-green-100 text-green-900' : 'bg-red-100 text-red-900'
            }`}
          >
            {status.text}
          </div>
        )}

        {/* ---------------------------------------------------------- add */}
        <section className="backdrop-blur-lg bg-white/30 rounded-2xl p-8 border border-white/20 shadow-xl mb-8">
          <h2 className="text-3xl text-gray-900 mb-6 tracking-wider" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            ADD A PIECE
          </h2>

          <div className="space-y-4">
            <div>
              <label className={label}>Title</label>
              <input
                className={field}
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="Still Life with Oranges"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className={label}>Medium</label>
                <input
                  className={field}
                  value={form.medium}
                  onChange={(event) => setForm({ ...form, medium: event.target.value })}
                  placeholder="Oil on canvas"
                />
              </div>
              <div>
                <label className={label}>Month</label>
                <select
                  className={field}
                  value={form.month}
                  onChange={(event) => setForm({ ...form, month: event.target.value })}
                >
                  <option value="">Month (optional)</option>
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>Year</label>
                <input
                  className={field}
                  value={form.year}
                  onChange={(event) => setForm({ ...form, year: event.target.value })}
                  placeholder="2026"
                  inputMode="numeric"
                />
              </div>
              <div>
                <label className={label}>Dimensions</label>
                <input
                  className={field}
                  value={form.dimensions}
                  onChange={(event) => setForm({ ...form, dimensions: event.target.value })}
                  placeholder='24" x 36"'
                />
              </div>
            </div>

            <div>
              <label className={label}>Description</label>
              <textarea
                className={field}
                rows={3}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="Optional. A sentence or two about the piece."
              />
            </div>

            <div>
              <label className={label}>Image</label>
              <input
                id="piece-file"
                type="file"
                accept="image/*"
                className={field}
                onChange={(event) => setFile(event.target.files?.[0] || null)}
              />
              {file && (
                <p className="text-sm text-gray-700 mt-2">
                  {file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)
                </p>
              )}
            </div>

            {busy && progress > 0 && (
              <div className="h-2 w-full rounded-full bg-white/50 overflow-hidden">
                <div className="h-full bg-purple-600 transition-all" style={{ width: `${progress}%` }} />
              </div>
            )}

            <button
              onClick={handleAdd}
              disabled={busy}
              className="w-full bg-gray-900/85 text-white px-8 py-4 rounded-full font-semibold hover:bg-gray-900 transition-all shadow-lg disabled:opacity-50"
            >
              {busy ? (progress > 0 ? `Uploading ${progress}%` : 'Working...') : 'Add to gallery'}
            </button>
          </div>
        </section>

        {/* ------------------------------------------------ message board */}
        <section className="backdrop-blur-lg bg-white/30 rounded-2xl p-8 border border-white/20 shadow-xl mb-8">
          <h2 className="text-3xl text-gray-900 mb-2 tracking-wider" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            MESSAGE BOARD (HOME PAGE)
          </h2>
          <p className="text-sm text-gray-700 mb-6">
            Post quick studio updates, works-in-progress notes, or mini blog entries. Published posts appear on your home page.
          </p>

          <div className="space-y-4 mb-8">
            <div>
              <label className={label}>Title (optional)</label>
              <input
                className={field}
                value={postForm.title}
                onChange={(event) => setPostForm({ ...postForm, title: event.target.value })}
                placeholder="Working on a new oil painting..."
              />
            </div>
            <div>
              <label className={label}>Update</label>
              <textarea
                className={field}
                rows={4}
                value={postForm.body}
                onChange={(event) => setPostForm({ ...postForm, body: event.target.value })}
                placeholder="Share what you're making, thoughts from the studio, or upcoming shows."
              />
            </div>
            <button
              onClick={handleAddPost}
              disabled={busy}
              className="bg-gray-900/85 text-white px-8 py-3 rounded-full font-semibold hover:bg-gray-900 shadow-lg disabled:opacity-50"
            >
              Post update
            </button>
          </div>

          {posts.length > 0 && (
            <ul className="space-y-3">
              {posts.map((post) => (
                <li
                  key={post.id}
                  className="backdrop-blur-md bg-white/30 rounded-xl p-4 border border-white/20 shadow-sm"
                >
                  {editingPostId === post.id ? (
                    <div className="space-y-2">
                      <input
                        className={field}
                        value={editPostForm.title}
                        onChange={(event) => setEditPostForm({ ...editPostForm, title: event.target.value })}
                        placeholder="Title (optional)"
                      />
                      <textarea
                        className={field}
                        rows={3}
                        value={editPostForm.body}
                        onChange={(event) => setEditPostForm({ ...editPostForm, body: event.target.value })}
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={async () => {
                            try {
                              await patchPost(post.id, editPostForm)
                              setEditingPostId(null)
                              setStatus({ kind: 'ok', text: 'Post saved' })
                            } catch (error) {
                              setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Save failed' })
                            }
                          }}
                          className="px-4 py-2 rounded-lg bg-gray-900/85 text-white text-sm font-semibold"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingPostId(null)}
                          className="px-4 py-2 rounded-lg bg-white/60 text-gray-800 text-sm font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between items-baseline gap-2">
                        <h3 className="font-semibold text-gray-900">{post.title || 'Studio update'}</h3>
                        <span className="text-xs text-gray-500">
                          {new Date(post.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 mt-1 whitespace-pre-line">{post.body}</p>
                      <div className="flex flex-wrap gap-2 mt-3">
                        <button
                          onClick={() => {
                            setEditingPostId(post.id)
                            setEditPostForm({ title: post.title || '', body: post.body })
                          }}
                          className="px-4 py-2 rounded-lg bg-white/60 text-gray-800 text-sm font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          onClick={async () => {
                            try {
                              await patchPost(post.id, { isPublished: !post.isPublished })
                            } catch (error) {
                              setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Update failed' })
                            }
                          }}
                          className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                            post.isPublished ? 'bg-green-600/85 text-white' : 'bg-gray-500/70 text-white'
                          }`}
                        >
                          {post.isPublished ? 'Published' : 'Hidden'}
                        </button>
                        <button
                          onClick={() => handleDeletePost(post)}
                          className="px-4 py-2 rounded-lg bg-red-500/85 text-white text-sm font-semibold"
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* -------------------------------------------------------- about */}
        <section className="backdrop-blur-lg bg-white/30 rounded-2xl p-8 border border-white/20 shadow-xl mb-8">
          <h2 className="text-3xl text-gray-900 mb-2 tracking-wider" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            ABOUT + HOME TEXT
          </h2>
          <p className="text-sm text-gray-700 mb-6">
            This is the written text and links on your public site. Anything left blank is simply hidden.
          </p>

          <div className="mb-8 flex flex-col sm:flex-row gap-5 sm:items-center">
            <div className="w-32 h-40 shrink-0 rounded-lg overflow-hidden bg-white/50 border border-white/40 shadow-sm flex items-center justify-center">
              {portrait ? (
                <img
                  src={portrait.url}
                  alt="Your photo"
                  className="w-full h-full object-cover"
                  style={{ backgroundImage: `url("${portrait.placeholderUrl}")`, backgroundSize: 'cover' }}
                />
              ) : (
                <span className="text-xs text-gray-600 text-center px-2">No photo yet</span>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <p className={label}>Your photo (shown on the about page)</p>
                <p className="text-sm text-gray-700">
                  Any photo works. It is cropped to a portrait shape automatically, centred on you.
                </p>
              </div>

              <div className="flex flex-wrap gap-3 items-center">
                <label
                  className={`px-5 py-2.5 rounded-full bg-gray-900/85 text-white text-sm font-semibold shadow cursor-pointer hover:bg-gray-900 ${busy ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  {portrait ? 'Replace photo' : 'Upload photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={busy}
                    onChange={(event) => {
                      const photo = event.target.files?.[0]
                      event.target.value = ''
                      if (photo) handlePortraitUpload(photo)
                    }}
                  />
                </label>

                {portrait && (
                  <button
                    onClick={handlePortraitRemove}
                    disabled={busy}
                    className="px-5 py-2.5 rounded-full bg-white/60 text-gray-900 text-sm font-semibold shadow-sm hover:bg-white/80 disabled:opacity-50"
                  >
                    Remove
                  </button>
                )}

                {portraitProgress !== null && (
                  <span className="text-sm text-gray-700">Uploading {portraitProgress}%</span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className={label}>Bio (the first paragraph is also the intro on the home page)</label>
              <textarea
                className={field}
                rows={4}
                value={content.bio || ''}
                onChange={(event) => setContent({ ...content, bio: event.target.value })}
              />
            </div>
            <div>
              <label className={label}>Artist statement (leads the about page, in larger type)</label>
              <textarea
                className={field}
                rows={5}
                value={content.statement || ''}
                onChange={(event) => setContent({ ...content, statement: event.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={label}>Art Instagram (clickable link on about page)</label>
                <input
                  className={field}
                  value={content.instagram || ''}
                  onChange={(event) => setContent({ ...content, instagram: event.target.value })}
                  placeholder="@yourarthandle or full link"
                />
              </div>
              <div>
                <label className={label}>Email (clickable mail link on about page)</label>
                <input
                  className={field}
                  type="email"
                  value={content.email || ''}
                  onChange={(event) => setContent({ ...content, email: event.target.value })}
                  placeholder="you@example.com"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={label}>Based in (optional, shown on about page)</label>
                <input
                  className={field}
                  value={content.location || ''}
                  onChange={(event) => setContent({ ...content, location: event.target.value })}
                  placeholder="e.g. Atlanta, GA"
                />
              </div>
              <div>
                <label className={label}>Commissions status (optional, shown on about page)</label>
                <input
                  className={field}
                  value={content.commissions || ''}
                  onChange={(event) => setContent({ ...content, commissions: event.target.value })}
                  placeholder="e.g. Open — DM or email"
                />
              </div>
            </div>
            <button
              onClick={handleSaveContent}
              disabled={busy}
              className="bg-gray-900/85 text-white px-8 py-3 rounded-full font-semibold hover:bg-gray-900 shadow-lg disabled:opacity-50"
            >
              Save about page
            </button>
          </div>
        </section>

        {/* -------------------------------------------------- art journey */}
        <section className="backdrop-blur-lg bg-white/30 rounded-2xl p-8 border border-white/20 shadow-xl mb-8">
          <h2 className="text-3xl text-gray-900 mb-2 tracking-wider" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            MY ART JOURNEY (ABOUT PAGE PHOTOS)
          </h2>
          <p className="text-sm text-gray-700 mb-6">
            Add photos of your history with art—art camps, early drawings, studio moments. These appear in a scrapbook section on your About page (without watermarks).
          </p>

          <div className="space-y-4 mb-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={label}>Title</label>
                <input
                  className={field}
                  value={journeyForm.title}
                  onChange={(event) => setJourneyForm({ ...journeyForm, title: event.target.value })}
                  placeholder="Summer art camp"
                />
              </div>
              <div>
                <label className={label}>Year or era (optional)</label>
                <input
                  className={field}
                  value={journeyForm.era}
                  onChange={(event) => setJourneyForm({ ...journeyForm, era: event.target.value })}
                  placeholder="2018 · Age 12"
                />
              </div>
            </div>
            <div>
              <label className={label}>Caption (optional)</label>
              <textarea
                className={field}
                rows={2}
                value={journeyForm.caption}
                onChange={(event) => setJourneyForm({ ...journeyForm, caption: event.target.value })}
                placeholder="A quick memory or story behind the photo."
              />
            </div>
            <div>
              <label className={label}>Photo</label>
              <input
                id="journey-file"
                type="file"
                accept="image/*"
                className={field}
                onChange={(event) => setJourneyFile(event.target.files?.[0] || null)}
              />
            </div>

            {busy && journeyProgress > 0 && (
              <div className="h-2 w-full rounded-full bg-white/50 overflow-hidden">
                <div className="h-full bg-purple-600 transition-all" style={{ width: `${journeyProgress}%` }} />
              </div>
            )}

            <button
              onClick={handleAddJourney}
              disabled={busy}
              className="bg-gray-900/85 text-white px-8 py-3 rounded-full font-semibold hover:bg-gray-900 shadow-lg disabled:opacity-50"
            >
              {busy && journeyProgress > 0 ? `Uploading ${journeyProgress}%` : 'Add to art journey'}
            </button>
          </div>

          {journey.length > 0 && (
            <ul className="space-y-4">
              {journey.map((item, index) => (
                <li
                  key={item.id}
                  className="backdrop-blur-md bg-white/30 rounded-xl p-4 border border-white/20 shadow-sm"
                >
                  <div className="flex gap-4">
                    <div className="flex flex-col justify-center gap-1">
                      <button
                        onClick={() => handleMoveJourney(index, -1)}
                        disabled={reordering || index === 0}
                        className="px-2 py-1 rounded bg-white/60 text-gray-800 disabled:opacity-30"
                        aria-label="Move up"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() => handleMoveJourney(index, 1)}
                        disabled={reordering || index === journey.length - 1}
                        className="px-2 py-1 rounded bg-white/60 text-gray-800 disabled:opacity-30"
                        aria-label="Move down"
                      >
                        ↓
                      </button>
                    </div>

                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      width={96}
                      height={96}
                      className="w-24 h-24 object-cover rounded-lg bg-white/40"
                    />

                    <div className="flex-1 min-w-0">
                      {editingJourneyId === item.id ? (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              className={field}
                              value={editJourneyForm.title}
                              onChange={(event) => setEditJourneyForm({ ...editJourneyForm, title: event.target.value })}
                              placeholder="Title"
                            />
                            <input
                              className={field}
                              value={editJourneyForm.era}
                              onChange={(event) => setEditJourneyForm({ ...editJourneyForm, era: event.target.value })}
                              placeholder="Year or era"
                            />
                          </div>
                          <textarea
                            className={field}
                            rows={2}
                            value={editJourneyForm.caption}
                            onChange={(event) => setEditJourneyForm({ ...editJourneyForm, caption: event.target.value })}
                            placeholder="Caption"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={async () => {
                                try {
                                  await patchJourney(item.id, editJourneyForm)
                                  setEditingJourneyId(null)
                                  setStatus({ kind: 'ok', text: 'Saved' })
                                } catch (error) {
                                  setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Save failed' })
                                }
                              }}
                              className="px-4 py-2 rounded-lg bg-gray-900/85 text-white text-sm font-semibold"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setEditingJourneyId(null)}
                              className="px-4 py-2 rounded-lg bg-white/60 text-gray-800 text-sm font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <h3 className="font-semibold text-gray-900 truncate">{item.title}</h3>
                          {item.era && <p className="text-xs font-medium text-purple-800">{item.era}</p>}
                          {item.caption && <p className="text-sm text-gray-700 mt-1">{item.caption}</p>}
                          <div className="flex flex-wrap gap-2 mt-3">
                            <button
                              onClick={() => {
                                setEditingJourneyId(item.id)
                                setEditJourneyForm({
                                  title: item.title,
                                  era: item.era || '',
                                  caption: item.caption || '',
                                })
                              }}
                              className="px-4 py-2 rounded-lg bg-white/60 text-gray-800 text-sm font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              onClick={async () => {
                                try {
                                  await patchJourney(item.id, { isPublished: !item.isPublished })
                                } catch (error) {
                                  setStatus({ kind: 'error', text: error instanceof Error ? error.message : 'Update failed' })
                                }
                              }}
                              className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                                item.isPublished ? 'bg-green-600/85 text-white' : 'bg-gray-500/70 text-white'
                              }`}
                            >
                              {item.isPublished ? 'Published' : 'Hidden'}
                            </button>
                            <button
                              onClick={() => handleDeleteJourney(item)}
                              className="px-4 py-2 rounded-lg bg-red-500/85 text-white text-sm font-semibold"
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* -------------------------------------------------------- list */}
        <section className="backdrop-blur-lg bg-white/30 rounded-2xl p-8 border border-white/20 shadow-xl">
          <h2 className="text-3xl text-gray-900 mb-2 tracking-wider" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            YOUR WORK
          </h2>
          <p className="text-sm text-gray-700 mb-6">
            Top to bottom here is left to right on the site. Unpublished pieces stay hidden from visitors.
          </p>

          {loading ? (
            <p className="text-gray-700">Loading...</p>
          ) : pieces.length === 0 ? (
            <p className="text-gray-700">Nothing yet. Add your first piece above.</p>
          ) : (
            <ul className="space-y-4">
              {pieces.map((piece, index) => (
                <li
                  key={piece.id}
                  className="backdrop-blur-md bg-white/30 rounded-xl p-4 border border-white/20 shadow-md"
                >
                  <div className="flex gap-4">
                    <div className="flex flex-col justify-center gap-1">
                      <button
                        onClick={() => handleMove(index, -1)}
                        disabled={reordering || index === 0}
                        className="px-2 py-1 rounded bg-white/60 text-gray-800 disabled:opacity-30"
                        aria-label="Move up"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() => handleMove(index, 1)}
                        disabled={reordering || index === pieces.length - 1}
                        className="px-2 py-1 rounded bg-white/60 text-gray-800 disabled:opacity-30"
                        aria-label="Move down"
                      >
                        ↓
                      </button>
                    </div>

                    <img
                      src={piece.thumbUrl}
                      alt={piece.title}
                      width={96}
                      height={96}
                      className="w-24 h-24 object-cover rounded-lg bg-white/40"
                    />

                    <div className="flex-1 min-w-0">
                      {editingId === piece.id ? (
                        <div className="space-y-2">
                          <input
                            className={field}
                            value={editForm.title}
                            onChange={(event) => setEditForm({ ...editForm, title: event.target.value })}
                          />
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <input
                              className={field}
                              value={editForm.medium}
                              onChange={(event) => setEditForm({ ...editForm, medium: event.target.value })}
                              placeholder="Medium"
                            />
                            <select
                              className={field}
                              value={editForm.month}
                              onChange={(event) => setEditForm({ ...editForm, month: event.target.value })}
                            >
                              <option value="">Month</option>
                              {MONTHS.map((m) => (
                                <option key={m.value} value={m.value}>
                                  {m.label}
                                </option>
                              ))}
                            </select>
                            <input
                              className={field}
                              value={editForm.year}
                              onChange={(event) => setEditForm({ ...editForm, year: event.target.value })}
                              placeholder="Year"
                              inputMode="numeric"
                            />
                            <input
                              className={field}
                              value={editForm.dimensions}
                              onChange={(event) => setEditForm({ ...editForm, dimensions: event.target.value })}
                              placeholder="Dimensions"
                            />
                          </div>
                          <textarea
                            className={field}
                            rows={2}
                            value={editForm.description}
                            onChange={(event) => setEditForm({ ...editForm, description: event.target.value })}
                            placeholder="Description"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleSaveEdit(piece.id)}
                              className="px-4 py-2 rounded-lg bg-gray-900/85 text-white text-sm font-semibold"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="px-4 py-2 rounded-lg bg-white/60 text-gray-800 text-sm font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <h3 className="font-semibold text-gray-900 truncate">{piece.title}</h3>
                          <p className="text-sm text-gray-700">
                            {[piece.medium, formatPieceDate(piece.month, piece.year), piece.dimensions]
                              .filter(Boolean)
                              .join(' · ') || 'No details yet'}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">/work/{piece.slug}</p>

                          <div className="flex flex-wrap gap-2 mt-3">
                            <button
                              onClick={() => {
                                setEditingId(piece.id)
                                setEditForm({
                                  title: piece.title,
                                  medium: piece.medium || '',
                                  month: piece.month ? String(piece.month) : '',
                                  year: piece.year ? String(piece.year) : '',
                                  dimensions: piece.dimensions || '',
                                  description: piece.description || '',
                                })
                              }}
                              className="px-4 py-2 rounded-lg bg-white/60 text-gray-800 text-sm font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleTogglePublished(piece)}
                              className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                                piece.isPublished
                                  ? 'bg-green-600/85 text-white'
                                  : 'bg-gray-500/70 text-white'
                              }`}
                            >
                              {piece.isPublished ? 'Published' : 'Hidden'}
                            </button>
                            <button
                              onClick={() => handleDelete(piece)}
                              className="px-4 py-2 rounded-lg bg-red-500/85 text-white text-sm font-semibold"
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
