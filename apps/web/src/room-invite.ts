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
