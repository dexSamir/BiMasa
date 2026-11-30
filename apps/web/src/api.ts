import { useEffect, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { restoreGoogleSession } from './auth'
import type { Ack, Command, DirectNotice, DirectView, Invite, Profile, SessionResponse, SessionView } from '@bimasa/shared'

export async function sessionRequest(path = '/api/session', body?: object): Promise<SessionResponse> {
  const response = await fetch(path, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null) as { error?: string } | null
    throw new Error(error?.error ?? 'error')
  }
  return response.json() as Promise<SessionResponse>
}

type ServerEvents = {
  session: (view: SessionView) => void
  dm: (view: DirectView) => void
  dmNotice: (notice: DirectNotice) => void
  invite: (invite: Invite) => void
  session_expired: () => void
}
type ClientEvents = { command: (command: Command, ack: (value: Ack) => void) => void }

const socket: Socket<ServerEvents, ClientEvents> = io({ autoConnect: false })

export function useConnection(profile: Profile | null) {
  const [session, setSession] = useState<SessionView | null>(null)
  const [clockOffset, setClockOffset] = useState(0)
  const [connected, setConnected] = useState(false)
  const [direct, setDirect] = useState<Record<string, DirectView>>({})
  const [directNotice, setDirectNotice] = useState<DirectNotice | null>(null)
  const [invite, setInvite] = useState<Invite | null>(null)
  const [expired, setExpired] = useState(false)
  const id = profile?.id
  useEffect(() => {
    let active = true
    function status() {
      setConnected(socket.connected)
      if (socket.connected) setExpired(false)
    }
    function refreshExpired() {
      setSession(null)
      setDirect({})
      setDirectNotice(null)
      setInvite(null)
      setExpired(true)
      void restoreGoogleSession().then((result) => {
        if (active && result?.profile?.id === id) socket.connect()
      }).catch(() => {})
    }
    function updateDirect(value: DirectView) {
      setDirect((current) => ({ ...current, [value.player]: value }))
    }
    function updateSession(view: SessionView) {
      setClockOffset(view.serverNow - Date.now())
      setSession(view)
      setDirect((current) => {
        const friendIds = new Set(view.friends.map(({ id }) => id))
        const entries = Object.entries(current)
        const authorized = entries.filter(([player]) => friendIds.has(player))
        return authorized.length === entries.length ? current : Object.fromEntries(authorized)
      })
    }
    socket.on('connect', status)
    socket.on('disconnect', status)
    socket.on('connect_error', status)
    socket.on('session', updateSession)
    socket.on('dm', updateDirect)
    socket.on('dmNotice', setDirectNotice)
    socket.on('invite', setInvite)
    socket.on('session_expired', refreshExpired)
    if (id) socket.connect()
    return () => {
      active = false
      socket.off('connect', status)
      socket.off('disconnect', status)
      socket.off('connect_error', status)
      socket.off('session', updateSession)
      socket.off('dm', updateDirect)
      socket.off('dmNotice', setDirectNotice)
      socket.off('invite', setInvite)
      socket.off('session_expired', refreshExpired)
      socket.disconnect()
    }
  }, [id])
  return { session: session?.profile.id === id ? session : null, connected, expired, direct, directNotice, invite, setInvite, clockOffset }
}

export function sendCommand(command: Command): Promise<Ack> {
  if (!socket.connected) return Promise.resolve({ ok: false, error: 'offline' })
  return new Promise((resolve) => {
    socket.timeout(5000).emit('command', command, (error, value) => {
      resolve(error ? { ok: false, error: 'ack_timeout' } : value)
    })
  })
}
