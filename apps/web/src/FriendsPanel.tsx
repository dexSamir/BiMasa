import { Mail, UserPlus, UsersRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Friend, SessionView } from '@bimasa/shared'
import { Avatar } from './Avatar'
import type { RunCommand } from './Conversation'

export function FriendsPanel({ session, command, openDirect, openProfile, selected }: {
  session: SessionView | null; command: RunCommand; openDirect: (player: Friend) => void; openProfile: (player: Friend) => void; selected?: string
}) {
  const { t } = useTranslation()
  const room = session?.room
  const inviting = room?.status === 'waiting' && room.players.length < room.capacity && room.code
  const friends = [...session?.friends ?? []].sort((a,b) => (session?.unread[b.id] ?? 0) - (session?.unread[a.id] ?? 0) || Number(b.connected) - Number(a.connected) || a.nickname.localeCompare(b.nickname))
  const requests = session?.requests ?? []
  const outgoing = new Set(requests.filter(({ incoming }) => !incoming).map(({ player }) => player.id))
  return <div className="friends-list">
    {requests.length > 0 && <section className="friend-requests">
      <h3>{t('friendRequests')}</h3>
      {requests.map(({ player, incoming }) => <div className="friend-row" key={player.id}>
        <button type="button" className="friend-name profile-open" onClick={() => openProfile(player)} aria-label={t('openPlayerProfile',{name:player.nickname})}><Avatar animal={player.avatar} appearance={player.avatarStyle}/><strong>{player.nickname}</strong></button>
        {incoming ? <button className="button secondary" onClick={() => { void command({type:'friend.accept',player:player.id}) }}>{t('friendAccept')}</button> : <small className="muted">{t('requestPending')}</small>}
      </div>)}
    </section>}
    <section><h3>{t('friends')} <span className="muted">{friends.length}</span></h3>
      {friends.length ? <ul className="friend-threads">{friends.map(friend => <li key={friend.id} className={`friend-row ${selected === friend.id ? 'selected' : ''}`}>
        <button type="button" className="friend-avatar profile-open" aria-label={t('openPlayerProfile',{name:friend.nickname})} onClick={() => openProfile(friend)}><Avatar animal={friend.avatar} appearance={friend.avatarStyle}/><i data-online={friend.connected}/></button>
        <button type="button" className="friend-thread-open" onClick={() => openDirect(friend)} aria-label={`${t('directMessage')} · ${friend.nickname}`} aria-current={selected === friend.id ? 'page' : undefined}>
          <span><strong>{friend.nickname}</strong><small>{t(friend.connected ? 'online' : 'notOnline')}</small></span>
          {session?.unread[friend.id] ? <span className="unread">{session?.unread[friend.id]}</span> : <Mail size={17} aria-hidden="true"/>}
        </button>
        {inviting && friend.connected && <button className="icon-button" aria-label={`${t('friendInvite')} · ${friend.nickname}`} title={t('friendInvite')} onClick={() => { void command({type:'friend.invite',player:friend.id}) }}><UserPlus size={18}/></button>}
      </li>)}</ul> : <p className="social-list-empty"><UsersRound size={24} aria-hidden="true"/>{t('emptyFriends')}</p>}
    </section>
    <details className="social-recent"><summary>{t('recent')}</summary>
      {session?.recent.length ? <ul className="friend-threads">{session.recent.map(friend => <li className="friend-row" key={friend.id}>
        <button type="button" className="friend-name profile-open" onClick={() => openProfile(friend)}><Avatar animal={friend.avatar} appearance={friend.avatarStyle}/><strong>{friend.nickname}</strong></button>
        {!outgoing.has(friend.id) && !friends.some(({id}) => id === friend.id) && <button className="icon-button" aria-label={`${t('friendRequest')} · ${friend.nickname}`} title={t('friendRequest')} onClick={() => { void command({type:'friend.request',player:friend.id}) }}><UserPlus size={18}/></button>}
      </li>)}</ul> : <p className="muted">{t('emptyRecent')}</p>}
    </details>
  </div>
}
