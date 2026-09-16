'use client'

import { useCallback, useEffect, useState } from 'react'
import SignOutButton from '@/components/SignOutButton'
import type { PieceView, SiteContent } from '@/lib/types'

const EMPTY_FORM = {
  title: '',
  medium: '',
  year: '',
  dimensions: '',
  description: '',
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
  const [content, setContent] = useState<SiteContent>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const [form, setForm] = useState(EMPTY_FORM)
  const [file, setFile] = useState<File | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [portrait, setPortrait] = useState<{ url: string; placeholderUrl: string } | null>(null)
  const [portraitProgress, setPortraitProgress] = useState<number | null>(null)
  const [editForm, setEditForm] = useState(EMPTY_FORM)

  const load = useCallback(async () => {
    try {
      const [piecesResponse, siteResponse] = await Promise.all([
        fetch('/api/pieces'),
        fetch('/api/site'),
      ])
      if (!piecesResponse.ok) throw new Error('Could not load pieces')

      setPieces((await piecesResponse.json()).pieces)
      if (siteResponse.ok) {
        const site = await siteResponse.json()
        setContent(site.content)
        setPortrait(site.portrait)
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
    if (target < 0 || target >= pieces.length) return

    const reordered = [...pieces]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(target, 0, moved)
    setPieces(reordered)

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
    }
  }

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
            <p className="text-lg text-gray-700">Add work, set the order, edit the about page.</p>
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

        {/* -------------------------------------------------------- about */}
        <section className="backdrop-blur-lg bg-white/30 rounded-2xl p-8 border border-white/20 shadow-xl mb-8">
          <h2 className="text-3xl text-gray-900 mb-2 tracking-wider" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
            ABOUT + HOME TEXT
          </h2>
          <p className="text-sm text-gray-700 mb-6">
            This is the only written text on the public site. Anything left blank is simply hidden.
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
            <div>
              <label className={label}>Contact (an email address becomes a link on the about page)</label>
              <input
                className={field}
                value={content.contact || ''}
                onChange={(event) => setContent({ ...content, contact: event.target.value })}
                placeholder="email or handle"
              />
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
                        disabled={index === 0}
                        className="px-2 py-1 rounded bg-white/60 text-gray-800 disabled:opacity-30"
                        aria-label="Move up"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() => handleMove(index, 1)}
                        disabled={index === pieces.length - 1}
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
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              className={field}
                              value={editForm.medium}
                              onChange={(event) => setEditForm({ ...editForm, medium: event.target.value })}
                              placeholder="Medium"
                            />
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
                            {[piece.medium, piece.year, piece.dimensions].filter(Boolean).join(' · ') || 'No details yet'}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">/work/{piece.slug}</p>

                          <div className="flex flex-wrap gap-2 mt-3">
                            <button
                              onClick={() => {
                                setEditingId(piece.id)
                                setEditForm({
                                  title: piece.title,
                                  medium: piece.medium || '',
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
