import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Ellipsis, Flag, Reply, Smile } from 'lucide-react'
import { useTranslation } from 'react-i18next'

const reactions = ['👏', '💚', '😄', '✨']

/** One interaction surface shared by table, direct and aftergame conversations. */
export function MessageInteraction({ children, onReply, onReact, onReport, connected, selectedReactions, ...article }: HTMLAttributes<HTMLElement> & {
  children: ReactNode; onReply: () => void; onReact: (reaction: string) => Promise<boolean>
  onReport?: () => void; connected: boolean; selectedReactions: string[]
}) {
  const { t } = useTranslation()
  const reduceMotion = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [position, setPosition] = useState({ left: 8, top: 8 })
  const root = useRef<HTMLElement>(null)
  const picker = useRef<HTMLDivElement>(null)
  const reactButton = useRef<HTMLButtonElement>(null)
  const touchButton = useRef<HTMLButtonElement>(null)
  const activeTrigger = () => touchButton.current?.offsetWidth ? touchButton.current : reactButton.current
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const press = useRef<{ id: number; x: number; y: number } | null>(null)
  const holdCleanup = useRef<(() => void) | null>(null)
  const openedByHold = useRef(false)
  const pickerId = useId()
  function cancelHold() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    press.current = null
    holdCleanup.current?.()
    holdCleanup.current = null
  }
  function close(restoreFocus = false) {
    setOpen(false)
    if (restoreFocus) requestAnimationFrame(() => activeTrigger()?.focus({ preventScroll: true }))
  }
  useEffect(() => () => cancelHold(), [])
  useEffect(() => {
    if (!open) return
    const dismiss = (event: Event) => {
      if (!picker.current?.contains(event.target as Node) && !reactButton.current?.contains(event.target as Node) && !touchButton.current?.contains(event.target as Node)) setOpen(false)
    }
    const scroll = () => setOpen(false)
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      close(true)
    }
    document.addEventListener('keydown', escape, true)
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('scroll', scroll, true)
    window.addEventListener('blur', scroll)
    return () => {
      document.removeEventListener('keydown', escape, true)
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('scroll', scroll, true)
      window.removeEventListener('blur', scroll)
    }
  }, [open])
  useLayoutEffect(() => {
    if (!open) return
    function place() {
      const anchor = root.current?.getBoundingClientRect()
      const menu = picker.current ? { width: picker.current.offsetWidth, height: picker.current.offsetHeight } : null
      if (!anchor || !menu) return
      const view = window.visualViewport
      const left = view?.offsetLeft ?? 0
      const top = view?.offsetTop ?? 0
      const width = view?.width ?? window.innerWidth
      const height = view?.height ?? window.innerHeight
      setPosition({
        left: Math.max(left + 8, Math.min(root.current?.classList.contains('mine') ? anchor.left : anchor.right - menu.width, left + width - menu.width - 8)),
        top: Math.max(top + 8, Math.min(anchor.top - menu.height - 6, top + height - menu.height - 8)),
      })
    }
    place()
    if (!openedByHold.current) picker.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
    window.addEventListener('resize', place)
    window.visualViewport?.addEventListener('resize', place)
    window.visualViewport?.addEventListener('scroll', place)
    return () => {
      window.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('scroll', place)
    }
  }, [open])
  function show() {
    openedByHold.current = false
    setOpen(value => !value)
  }
  return <article {...article} ref={root} data-actions-open={open || undefined}
    onPointerDown={event => {
      article.onPointerDown?.(event)
      if (!event.isPrimary) { cancelHold(); return }
      if (event.pointerType === 'mouse' || !event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest('button, a, input, textarea') || window.getSelection()?.toString()) return
      cancelHold()
      press.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
      const cancel = () => cancelHold()
      const selection = () => { if (window.getSelection()?.toString()) cancelHold() }
      document.addEventListener('scroll', cancel, true)
      document.addEventListener('pointerup', cancel)
      document.addEventListener('pointercancel', cancel)
      document.addEventListener('selectionchange', selection)
      window.addEventListener('blur', cancel)
      holdCleanup.current = () => {
        document.removeEventListener('scroll', cancel, true)
        document.removeEventListener('pointerup', cancel)
        document.removeEventListener('pointercancel', cancel)
        document.removeEventListener('selectionchange', selection)
        window.removeEventListener('blur', cancel)
      }
      timer.current = setTimeout(() => {
        cancelHold()
        openedByHold.current = true
        setOpen(true)
      }, 450)
    }}
    onPointerMove={event => {
      const start = press.current
      if (start && (event.pointerId !== start.id || Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 9)) cancelHold()
      article.onPointerMove?.(event)
    }}
    onPointerUp={event => { cancelHold(); article.onPointerUp?.(event) }}
    onPointerCancel={event => { cancelHold(); article.onPointerCancel?.(event) }}
    onPointerLeave={event => { cancelHold(); article.onPointerLeave?.(event) }}
    onContextMenu={event => { if (openedByHold.current && open) event.preventDefault() }}>
    {children}
    <div className="message-hover-tools bm-hover-controls" role="group" aria-label={t('messageActions')}>
      <button type="button" className="icon-button" title={t('reply')} aria-label={t('reply')} onClick={onReply}><Reply size={16}/></button>
      <button ref={reactButton} type="button" className="icon-button" title={t('react')} aria-label={t('react')} aria-expanded={open} aria-controls={open ? pickerId : undefined} aria-haspopup="dialog" onClick={show}><Smile size={16}/></button>
    </div>
    <motion.button ref={touchButton} type="button" className="icon-button message-touch-trigger" aria-label={t('messageActions')}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? pickerId : undefined} onClick={show}
      whileTap={reduceMotion ? undefined : {scale:.94}}><Ellipsis size={18}/></motion.button>
    {createPortal(<AnimatePresence>{open && <motion.div ref={picker} id={pickerId} className="message-reaction-popover" role="dialog" aria-label={t('messageActions')}
      style={position} initial={{ opacity: 0, scale: reduceMotion ? 1 : .96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: reduceMotion ? 1 : .96 }} transition={{ type: 'spring', bounce: 0, duration: .18 }}
      onKeyDown={event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true) }
        if (event.key === 'Tab') close()
      }}>
      <div className="message-reaction-options" role="group" aria-label={t('react')}>
        {reactions.map(reaction => <motion.button key={reaction} type="button" aria-label={`${t('react')} ${reaction}`} aria-pressed={selectedReactions.includes(reaction)} disabled={!connected || pending}
          whileTap={reduceMotion ? undefined : { scale: .9 }} onClick={async () => {
            setPending(true)
            try { if (await onReact(reaction)) close(true) } finally { setPending(false) }
          }}>{reaction}</motion.button>)}
      </div>
      <button type="button" className="message-popover-reply" onClick={() => { close(); onReply() }}><Reply size={17}/>{t('reply')}</button>
      {onReport && <button type="button" className="message-popover-reply message-report" onClick={() => { close(); onReport() }}><Flag size={15}/>{t('reportMessage')}</button>}
    </motion.div>}</AnimatePresence>, root.current?.closest('dialog') ?? document.body)}
  </article>
}
