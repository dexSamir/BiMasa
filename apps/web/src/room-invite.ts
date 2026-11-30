const pendingInvite = 'bimasa.pendingRoomInvite'
const codePattern = /^[A-Z2-9]{6}$/
const roomPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

export function roomInviteLink(code: string, roomId: string) {
  const url = new URL('/', window.location.origin)
  url.searchParams.set('join', code)
  url.searchParams.set('room', roomId)
  return url.href
}

export function readRoomInvitation() {
  const current = new URLSearchParams(window.location.search)
  const params = current.has('join') ? current : new URLSearchParams(sessionStorage.getItem(pendingInvite) ?? '')
  const raw = params.get('join')
  if (raw === null) return
  const code = raw.trim().toUpperCase()
  const inviteRoom = params.get('room')?.toLowerCase()
  if (!codePattern.test(code) || (params.has('room') && (!inviteRoom || !roomPattern.test(inviteRoom)))) return 'invalid' as const
  return { code, inviteRoom }
}

export function rememberRoomInvitation(code: string, roomId?: string) {
  const params = new URLSearchParams({ join:code })
  if (roomId) params.set('room', roomId)
  sessionStorage.setItem(pendingInvite, params.toString())
}

export function clearRoomInvitation() {
  const current = new URL(window.location.href)
  current.searchParams.delete('join')
  current.searchParams.delete('room')
  history.replaceState(history.state, '', current)
  sessionStorage.removeItem(pendingInvite)
}
