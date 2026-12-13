import { X } from 'lucide-react'
import { useId, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import './app-dialog.css'

let scrollLocks = 0
let restoreScroll: (() => void) | undefined

function lockPageScroll() {
  if (scrollLocks === 0) {
    const root = document.documentElement
    const scrollX = window.scrollX
    const scrollY = window.scrollY
    const scrollbarWidth = window.innerWidth - root.clientWidth

    root.style.setProperty('--dialog-page-top', `${-scrollY}px`)
    root.style.setProperty('--dialog-page-left', `${-scrollX}px`)
    root.style.setProperty('--dialog-page-scrollbar', `${scrollbarWidth}px`)
    root.classList.add('dialog-page-locked')

    restoreScroll = () => {
      root.classList.remove('dialog-page-locked')
      root.style.removeProperty('--dialog-page-top')
      root.style.removeProperty('--dialog-page-left')
      root.style.removeProperty('--dialog-page-scrollbar')
      window.scrollTo(scrollX, scrollY)
    }
  }

  scrollLocks += 1
  return () => {
    scrollLocks -= 1
    if (scrollLocks === 0) {
      restoreScroll?.()
      restoreScroll = undefined
    }
  }
}

function fitVisualViewport(dialog: HTMLDialogElement) {
  const viewport = window.visualViewport
  if (!viewport) return

  const fit = () => {
    // Safari may retain a previous viewport offset after the keyboard closes.
    const left = Math.max(0, Math.min(viewport.offsetLeft, window.innerWidth - viewport.width))
    const top = Math.max(0, Math.min(viewport.offsetTop, window.innerHeight - viewport.height))
    dialog.style.setProperty('--dialog-center-x', `${left + viewport.width / 2}px`)
    dialog.style.setProperty('--dialog-center-y', `${top + viewport.height / 2}px`)
    dialog.style.setProperty('--dialog-viewport-width', `${viewport.width}px`)
    dialog.style.setProperty('--dialog-viewport-height', `${viewport.height}px`)
  }

  fit()
  viewport.addEventListener('resize', fit)
  viewport.addEventListener('scroll', fit)
  return () => {
    viewport.removeEventListener('resize', fit)
    viewport.removeEventListener('scroll', fit)
  }
}

type AppDialogProps = {
  title: string
  children: ReactNode
  onClose: () => void
  className?: string
  closeDisabled?: boolean
}

export function AppDialog({ title, children, onClose, className, closeDisabled }: AppDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const dialog = ref.current
    const heading = headingRef.current
    if (!dialog || !heading) return
    const unlock = lockPageScroll()
    const stopFitting = fitVisualViewport(dialog)
    heading.setAttribute('autofocus', '')
    dialog.showModal()
    if (document.activeElement !== heading) heading.focus({ preventScroll: true })

    return () => {
      stopFitting?.()
      dialog.close()
      unlock()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={className ? `app-dialog ${className}` : 'app-dialog'}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        if (!closeDisabled) onClose()
      }}
    >
      <div className="app-dialog-heading">
        <h2 ref={headingRef} id={titleId} tabIndex={-1}>{title}</h2>
        <button className="app-dialog-close" type="button" aria-label="Cerrar" onClick={onClose} disabled={closeDisabled}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="app-dialog-body">{children}</div>
    </dialog>
  )
}
