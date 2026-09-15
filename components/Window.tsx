/**
 * The window frame every section of the public site sits in.
 *
 * Only the top window gets title-bar buttons (pass `dots`). Repeating them on
 * every section was clutter. They are drawn but inert and aria-hidden either
 * way: she wanted the look of an old OS, not the behaviour.
 */
export function Dots() {
  return (
    <span className="win-dots" aria-hidden="true">
      <span>_</span>
      <span>□</span>
      <span>×</span>
    </span>
  )
}

export default function Window({
  title,
  children,
  sunk = true,
  dots = false,
  status,
  className,
}: {
  title: string
  children: React.ReactNode
  /** Content sits in a recessed paper panel. Off for toolbars like the filter. */
  sunk?: boolean
  dots?: boolean
  /** Optional status strip along the bottom edge of the window. */
  status?: React.ReactNode
  className?: string
}) {
  return (
    <section className={className ? `win ${className}` : 'win'}>
      <div className="win-bar">
        <b>{title}</b>
        {dots && <Dots />}
      </div>
      {sunk ? <div className="win-sunk">{children}</div> : children}
      {status && <div className="status">{status}</div>}
    </section>
  )
}
