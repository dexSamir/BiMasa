const pendingInvite = 'bimasa.pendingRoomInvite'
const codePattern = /^[A-Z2-9]{6}$/
const roomPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

export function readRoomInvitation() {
  const current = new URLSearchParams(window.location.search)
  const params = current.has('join') ? current : new URLSearchParams(sessionStorage.getItem(pendingInvite) ?? '')
  const raw = params.get('join')
  if (raw === null) return
  const code = raw.trim().toUpperCase()
  const inviteRoom = params.get('room')?.toLowerCase()
  const directChallenge = params.get('challenge') === '1'
  if ((directChallenge && !inviteRoom) || !codePattern.test(code) || (params.has('room') && (!inviteRoom || !roomPattern.test(inviteRoom)))) return 'invalid' as const
  return { code, inviteRoom, directChallenge }
}

export function rememberRoomInvitation(code: string, roomId?: string, directChallenge = false) {
  const params = new URLSearchParams({ join:code })
  if (roomId) params.set('room', roomId)
  if (directChallenge) params.set('challenge', '1')
  sessionStorage.setItem(pendingInvite, params.toString())
}

export function clearRoomInvitation() {
  const current = new URL(window.location.href)
  current.searchParams.delete('join')
  current.searchParams.delete('room')
  current.searchParams.delete('challenge')
  history.replaceState(history.state, '', current)
  sessionStorage.removeItem(pendingInvite)
}

/** Keep invitation links on the current, validated application origin. */
export function buildRoomInvitationURL(origin: string, code: string, roomId: string, directChallenge = false) {
  const base = new URL(origin)
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || !codePattern.test(code) || !roomPattern.test(roomId)) {
    throw new Error('invalid_invitation')
  }
  const link = new URL('/', base.origin)
  link.searchParams.set('join', code)
  link.searchParams.set('room', roomId)
  if (directChallenge) link.searchParams.set('challenge', '1')
  return link.href
}

export async function copyRoomInvitation(link: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(link)
      return true
    }
  } catch { /* Older browsers may still support copying from a selection. */ }
  const focused = document.activeElement as HTMLElement | null
  const field = document.createElement('textarea')
  field.value = link
  field.readOnly = true
  field.style.cssText = 'position:fixed;opacity:0;inset:0;pointer-events:none'
  // A modal dialog must own the temporary selection for copy to work while inert.
  const host = document.querySelector('dialog[open]') ?? document.body
  host.append(field)
  field.select()
  let copied = false
  try { copied = document.execCommand('copy') } catch { /* Let the caller show a selectable link. */ }
  field.remove()
  focused?.focus({preventScroll:true})
  return copied
}
