import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronRight, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { DirectNotice, Friend, SessionView } from '@bimasa/shared'
import { Avatar } from './Avatar'
import { dialogChange } from './Dialog'
import { moveSound, unlockTableAudio } from './table-sound'

const preference = 'bimasa.browserMessages'
const lastBrowserNotice = 'bimasa.lastBrowserMessage'
const browserLock = 'bimasa.browserMessage'

const browserSupported = () => window.isSecureContext && 'Notification' in window && 'locks' in navigator
const browserEnabled = () => browserSupported() && Notification.permission === 'granted' && localStorage.getItem(preference) === 'on'

export function BrowserMessageSetting() {
  const { t } = useTranslation()
  const [enabled, setEnabled] = useState(browserEnabled)
  const [denied, setDenied] = useState(false)
  const [busy, setBusy] = useState(false)
  if (!browserSupported()) return null
  return <div className="browser-message-setting">
    <label className="checkbox-row">
      <input type="checkbox" checked={enabled} disabled={busy} onChange={async event => {
        const on = event.currentTarget.checked
        setBusy(true)
        try {
          const allowed = on && (Notification.permission === 'granted' || await Notification.requestPermission() === 'granted')
          localStorage.setItem(preference, allowed ? 'on' : 'off')
          setEnabled(allowed)
          setDenied(on && !allowed)
        } catch {
          setDenied(on)
        } finally {
          setBusy(false)
        }
      }}/>{t('dmBrowserSetting')}
    </label>
    {denied && <p className="muted" role="status">{t('dmBrowserPermission')}</p>}
  </div>
}

export function useDirectAlerts(
  incoming: DirectNotice | null, session: SessionView | null, openThread: string | undefined,
  open: (friend: Friend) => void, suppressToast = false,
) {
  const { t } = useTranslation()
  const [notice, setNotice] = useState<DirectNotice | null>(null)
  const lastHandled = useRef<string>(undefined)
  const friend = session?.friends.find(friend => friend.id === incoming?.author.id)
  const pending = incoming && friend && Boolean(session?.unread[friend.id]) && !session?.mutedDirect?.includes(friend.id)

  useEffect(() => {
    function unlock() {
      if (localStorage.getItem('bimasa.sound') === 'on') unlockTableAudio()
    }
    let release: (() => void) | undefined
    function trackVisibility() {
      if (!browserSupported()) return
      if (document.visibilityState !== 'visible') {
        release?.()
        release = undefined
      } else if (!release) {
        const foreground = new Promise<void>(resolve => { release = resolve })
        void navigator.locks.request(browserLock, { mode:'shared' }, () => foreground).catch(() => {})
      }
    }
    trackVisibility()
    document.addEventListener('pointerdown', unlock)
    document.addEventListener('keydown', unlock)
    document.addEventListener('visibilitychange', trackVisibility)
    return () => {
      document.removeEventListener('pointerdown', unlock)
      document.removeEventListener('keydown', unlock)
      document.removeEventListener('visibilitychange', trackVisibility)
      release?.()
    }
  }, [])

  useEffect(() => {
    if (!incoming || !session || lastHandled.current === incoming.id) return
    lastHandled.current = incoming.id
    if (!pending || !friend) return
    if (document.visibilityState === 'visible') {
      if (openThread === friend.id) return
      setNotice(incoming)
      if (document.hasFocus()) moveSound('message')
    } else if (browserEnabled()) {
      void navigator.locks.request(browserLock, { ifAvailable:true }, lock => {
        if (!lock || !browserEnabled() || localStorage.getItem(lastBrowserNotice) === incoming.id) return
        const notification = new Notification(t('dmBrowserMessage', { name:friend.nickname }), { tag:`bimasa-message-${friend.id}`, silent:true })
        localStorage.setItem(lastBrowserNotice, incoming.id)
        const expiry = window.setTimeout(() => notification.close(), 8_000)
        notification.onclose = () => window.clearTimeout(expiry)
        notification.onclick = () => { window.focus(); open(friend); notification.close() }
      }).catch(() => { /* Browsers that restrict native notifications still show the in-app count. */ })
    }
  }, [incoming, pending, friend, openThread, open, session, t])

  const sender = session?.friends.find(friend => friend.id === notice?.author.id)
  const show = !suppressToast && notice && sender && openThread !== sender.id && Boolean(session?.unread[sender.id]) && !session?.mutedDirect?.includes(sender.id)
  return show ? <DirectToast key={notice.id} notice={notice} dismiss={() => setNotice(null)} open={() => {
    setNotice(null)
    open(sender)
  }}/> : null
}

function DirectToast({ notice, dismiss, open }: { notice: DirectNotice; dismiss: () => void; open: () => void }) {
  const { t } = useTranslation()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [layer, setLayer] = useState<HTMLElement | null>(null)
  const close = useRef(dismiss)
  useLayoutEffect(() => {
    function findLayer() {
      setLayer(Array.from(document.querySelectorAll<HTMLDialogElement>('dialog:modal')).at(-1) ?? null)
    }
    findLayer()
    document.addEventListener(dialogChange, findLayer)
    return () => document.removeEventListener(dialogChange, findLayer)
  }, [])
  useEffect(() => { close.current = dismiss }, [dismiss])
  useEffect(() => {
    if (hovered || focused) return
    const timer = window.setTimeout(() => close.current(), 6_000)
    return () => window.clearTimeout(timer)
  }, [hovered, focused])
  const toast = <div className="dm-toast" onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}>
    <span className="sr-only" role="status">{t('dmBrowserMessage', { name:notice.author.nickname })}</span>
    <button type="button" className="dm-toast-open" aria-label={t('dmOpen', { name:notice.author.nickname })} onClick={open}>
      <Avatar size={32} animal={notice.author.avatar} appearance={notice.author.avatarStyle}/>
      <span><strong>{notice.author.nickname}</strong><small dir="auto">{notice.text}</small></span>
      <ChevronRight size={16} aria-hidden="true"/>
    </button>
    <button type="button" className="icon-button" aria-label={t('close')} onClick={dismiss}><X size={16} aria-hidden="true"/></button>
  </div>
  return layer ? createPortal(toast, layer) : toast
}
