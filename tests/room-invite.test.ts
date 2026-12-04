import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildRoomInvitationURL, readRoomInvitation, rememberRoomInvitation } from '../apps/web/src/room-invite'

const room = 'c0e92436-7320-4bed-8457-bce459d44c72'
afterEach(() => vi.unstubAllGlobals())
describe('room invitation links', () => {
  it('uses the application origin and preserves the supported room-bound join route', () => {
    expect(buildRoomInvitationURL('https://example.test/lobby', 'ABC234', room)).toBe(`https://example.test/?join=ABC234&room=${room}`)
    expect(buildRoomInvitationURL('http://localhost:5173', 'ABC234', room, true)).toContain('&challenge=1')
  })
  it('rejects unsafe origins and malformed room identifiers', () => {
    for (const origin of ['javascript:alert(1)', 'https://user:password@example.test']) {
      expect(() => buildRoomInvitationURL(origin, 'ABC234', room)).toThrow('invalid_invitation')
    }
    expect(() => buildRoomInvitationURL('https://example.test', 'ABC234', '../private')).toThrow('invalid_invitation')
  })
  it('retains a room-bound invitation through onboarding while supporting legacy code links', () => {
    const memory = new Map<string,string>()
    vi.stubGlobal('sessionStorage', {getItem:(key:string) => memory.get(key) ?? null,setItem:(key:string,value:string) => memory.set(key,value)})
    vi.stubGlobal('window', {location:{search:'?join=ABC234'}})
    expect(readRoomInvitation()).toEqual({code:'ABC234',inviteRoom:undefined,directChallenge:false})
    rememberRoomInvitation('ABC234', room)
    vi.stubGlobal('window', {location:{search:''}})
    expect(readRoomInvitation()).toEqual({code:'ABC234',inviteRoom:room,directChallenge:false})
  })
})
