'use client'

import { useEffect, useState } from 'react'

type Props = {
  src: string
  placeholderUrl: string
  alt: string
  width: number
  height: number
}

/**
 * Displays the raw, unframed artwork on /work/[slug]. Clicking opens a
 * full-screen lightbox so visitors can inspect details closely.
 */
export default function ArtworkViewer({ src, placeholderUrl, alt, width, height }: Props) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  return (
    <>
      <button
        type="button"
        className="piece-zoom-btn"
        onClick={() => setOpen(true)}
        aria-label={`View ${alt} full screen`}
      >
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          style={{ backgroundImage: `url("${placeholderUrl}")` }}
        />
        <span className="piece-zoom-hint">click to zoom</span>
      </button>

      {open && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          onClick={() => setOpen(false)}
        >
          <button
            type="button"
            className="lightbox-close"
            onClick={() => setOpen(false)}
            aria-label="Close full-screen view"
          >
            &times;
          </button>
          <img
            src={src}
            alt={alt}
            className="lightbox-img"
            onClick={(event) => event.stopPropagation()}
          />
          <p className="lightbox-caption">{alt}</p>
        </div>
      )}
    </>
  )
}
