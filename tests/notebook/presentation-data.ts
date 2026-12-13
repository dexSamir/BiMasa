import type {Message, Profile} from '@bimasa/shared'

export const player: Profile = {id:'ada', nickname:'Ada', avatar:'fox', language:'en'}
export const peer = {id:'deniz', nickname:'Deniz', avatar:'cat', connected:true} as const
export const time = Date.UTC(2026, 11, 13, 14, 15)
export const messages: Message[] = [
  {id:'first', author:peer, time, text:'One more round after the tea?', reactions:{'👏':[player.id]}},
  {id:'second', author:player, time:time+60_000, text:'A longer reply keeps its own time and delivery indicator, even when the available column becomes narrow.', replyTo:'first', reactions:{}},
]
