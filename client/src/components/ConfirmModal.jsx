import { useEffect, useRef } from 'react'

/**
 * Reusable modal dialog.
 *
 * Props:
 *   open         – boolean, controls visibility
 *   variant      – 'danger' | 'info'  (default 'info')
 *   title        – string
 *   message      – string
 *   primaryLabel – string (default 'OK')
 *   secondaryLabel – string | null (default 'Cancel'; pass null to hide)
 *   onPrimary    – () => void
 *   onSecondary  – () => void  (also called when overlay or Escape is pressed)
 */
export default function ConfirmModal({
  open,
  variant = 'info',
  title,
  message,
  primaryLabel = 'OK',
  secondaryLabel = 'Cancel',
  onPrimary,
  onSecondary,
}) {
  const primaryRef = useRef(null)

  // Focus primary button when opened
  useEffect(() => {
    if (open) primaryRef.current?.focus()
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    function onKey(e) { if (e.key === 'Escape') onSecondary?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onSecondary])

  if (!open) return null

  const primaryClass = variant === 'danger'
    ? 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500'
    : 'bg-slate-800 text-white hover:bg-slate-900 focus:ring-slate-500'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      aria-modal="true"
      role="dialog"
      aria-labelledby="modal-title"
    >
      {/* Dark overlay */}
      <div
        className="absolute inset-0 bg-black/40"
        onClick={onSecondary}
      />

      {/* Panel */}
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6">
        <h2 id="modal-title" className="text-base font-semibold text-slate-800 mb-2">
          {title}
        </h2>
        <p className="text-sm text-slate-600 mb-6 leading-relaxed">{message}</p>
        <div className="flex justify-end gap-3">
          {secondaryLabel !== null && (
            <button
              onClick={onSecondary}
              className="text-sm border border-slate-200 text-slate-500 px-4 py-2 rounded-lg hover:bg-slate-50 font-medium focus:outline-none focus:ring-2 focus:ring-slate-300">
              {secondaryLabel}
            </button>
          )}
          <button
            ref={primaryRef}
            onClick={onPrimary}
            className={`text-sm px-4 py-2 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-offset-1 ${primaryClass}`}>
            {primaryLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
