import { useEffect, useRef, useState } from 'react'

const preferenceKey = 'bimasa.gameplayWakeLock'

export function useGameplayWakeLock(active: boolean) {
  const supported = typeof navigator.wakeLock?.request === 'function'
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem(preferenceKey) !== 'off' }
    catch { return true }
  })
  // A request can outlive an effect cleanup, including a quick preference toggle.
  const pending = useRef<Promise<void> | null>(null)

  useEffect(() => {
    if (!active || !enabled || !supported) return
    let ownRequest: Promise<void> | null = null
    let current: WakeLockSentinel | null = null
    let disposed = false
    let pageActive = true
    const shouldHold = () => !disposed && pageActive && document.visibilityState === 'visible'

    function forgotten() { current = null }

    async function release() {
      const lock = current
      current = null
      if (lock) {
        lock.removeEventListener('release', forgotten)
        try { await lock.release() } catch { /* The browser may have already revoked it. */ }
      }
    }

    function acquire() {
      if (!shouldHold() || current) return
      const previous = pending.current
      if (previous) {
        if (previous !== ownRequest) void previous.then(acquire)
        return
      }
      const request = Promise.resolve().then(async () => {
        if (!shouldHold()) return
        try {
          const lock = await navigator.wakeLock.request('screen')
          if (!shouldHold()) { await lock.release(); return }
          if (lock.released) return
          current = lock
          // A policy or battery revocation is retried on visibility, without polling.
          lock.addEventListener('release', forgotten, { once:true })
        } catch { /* Screen wake locks are best effort. */ }
      }).finally(() => { if (pending.current === request) pending.current = null })
      ownRequest = pending.current = request
    }

    function visibility() {
      if (shouldHold()) acquire()
      else void release()
    }
    function hide() { pageActive = false; void release() }
    function show() { pageActive = true; visibility() }

    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', show)
    acquire()
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', show)
      void release()
    }
  }, [active, enabled, supported])

  return { supported, enabled, update(value: boolean) {
    setEnabled(value)
    try { localStorage.setItem(preferenceKey, value ? 'on' : 'off') }
    catch { /* The preference still applies for this session. */ }
  } }
}
