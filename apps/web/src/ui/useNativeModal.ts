import {useLayoutEffect, useRef} from 'react'

export function useNativeModal(onOpen?: (dialog: HTMLDialogElement) => (() => void) | undefined) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const trigger = document.activeElement
    dialog.showModal()
    const cleanup = onOpen?.(dialog)
    return () => {
      dialog.close()
      cleanup?.()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({preventScroll:true})
    }
  }, [onOpen])
  return ref
}
