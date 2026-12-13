import {useState} from 'react'
import {motion, useReducedMotion} from 'motion/react'
import { UserPlus, UsersRound, MessageCircle, Bell } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Friend, SessionView } from '@bimasa/shared'
import { Avatar } from './Avatar'
import type { RunCommand } from './Conversation'
import { Choices, LocalizedTime, SearchField, useTimestampFormat } from './ui/Reading'

export function FriendsPanel({ session, command, openDirect, openProfile, selected }: {
  session: SessionView | null; command: RunCommand; openDirect: (player: Friend) => void; openProfile: (player: Friend) => void; selected?: string
}) {
  const { t, i18n } = useTranslation()
  const [search,setSearch]=useState('')
  const [tab,setTab]=useState<'conversations'|'friends'|'requests'>('conversations')
  const reduceMotion=useReducedMotion()
  const matches=(name:string)=>name.toLocaleLowerCase(i18n.language).includes(search.trim().toLocaleLowerCase(i18n.language))
  const timestamp=useTimestampFormat(i18n.language)
  const room = session?.room
  const inviting = room?.status === 'waiting' && room.players.length < room.capacity && room.code
  const friends = [...session?.friends ?? []].filter(friend=>matches(friend.nickname) || matches(session?.directPreviews?.[friend.id]?.text ?? '')).sort((a,b) => tab==='friends'?a.nickname.localeCompare(b.nickname):(session?.directPreviews?.[b.id]?.time ?? 0)-(session?.directPreviews?.[a.id]?.time ?? 0) || (session?.unread[b.id] ?? 0) - (session?.unread[a.id] ?? 0) || Number(b.connected) - Number(a.connected) || a.nickname.localeCompare(b.nickname))
  const requests = session?.requests ?? []
  const incoming = requests.filter(request=>request.incoming).length
  const matchingRequests = requests.filter(({player})=>matches(player.nickname))
  const outgoing = new Set(requests.filter(({ incoming }) => !incoming).map(({ player }) => player.id))
  return <div className="friends-list">
    <SearchField className="social-search" label={t('socialSearch')} value={search} onChange={setSearch}/>
    <Choices className="friends-tabs" label={t('friends')} value={tab} onChange={setTab}
      options={['conversations','friends','requests']} optionLabel={value=><>
        {tab===value&&<motion.i aria-hidden="true" className="friends-tab-indicator" layoutId="friends-tab-indicator" transition={{duration:reduceMotion?0:.18}}/>}
        {value==='conversations'?<MessageCircle size={18}/>:value==='friends'?<UsersRound size={18}/>:<Bell size={18}/>}
        <span>{t(value==='requests'?'requestsTab':value)}</span>
        {value==='requests'&&incoming>0&&<b className="unread">{incoming}</b>}
      </>}/>
    {tab==='requests' && <section className="friend-requests">
      <h3>{t('friendRequests')}</h3>{!matchingRequests.length&&<p className="social-list-empty">{t(requests.length ? 'friendSearchEmpty' : 'socialNoRequests')}</p>}
      {matchingRequests.map(({ player, incoming }) => <div className="friend-row" key={player.id}>
        <button type="button" className="friend-name profile-open" onClick={() => openProfile(player)} aria-label={t('openPlayerProfile',{name:player.nickname})}><Avatar animal={player.avatar} appearance={player.avatarStyle}/><strong>{player.nickname}</strong></button>
        {incoming ? <button className="button secondary" onClick={() => { void command({type:'friend.accept',player:player.id}) }}>{t('friendAccept')}</button> : <small className="muted">{t('requestPending')}</small>}
      </div>)}
    </section>}
    <section hidden={tab==='requests'}><h3>{t(tab==='conversations'?'conversations':'friends')} <span className="muted">{friends.length}</span></h3>
      {friends.length ? <ul className="friend-threads">{friends.map(friend => <motion.li layout={!reduceMotion} transition={{duration:.16}} key={friend.id} className={`friend-row ${selected === friend.id ? 'selected' : ''}`}>
        <button type="button" className="friend-avatar profile-open" aria-label={t('openPlayerProfile',{name:friend.nickname})} onClick={() => openProfile(friend)}><Avatar animal={friend.avatar} appearance={friend.avatarStyle}/><i data-online={friend.connected}/></button>
        <button type="button" className="friend-thread-open" onClick={() => openDirect(friend)} aria-label={`${t('directMessage')} · ${friend.nickname}`} aria-current={selected === friend.id ? 'page' : undefined}>
          <span><strong>{friend.nickname}</strong><small>{tab==='friends'?t(friend.connected?'online':'notOnline'):session?.directPreviews?.[friend.id]?.text ?? t(friend.connected ? 'online' : 'notOnline')}</small></span>
          <span className="thread-meta">{tab==='conversations'&&session?.directPreviews?.[friend.id] && <LocalizedTime date={session.directPreviews[friend.id].time} format={timestamp}/>}
          {session?.unread[friend.id] ? <span className="unread">{session?.unread[friend.id]}</span> : null}</span>
        </button>
        {inviting && friend.connected && <button className="icon-button" aria-label={`${t('friendInvite')} · ${friend.nickname}`} title={t('friendInvite')} onClick={() => { void command({type:'friend.invite',player:friend.id}) }}><UserPlus size={18}/></button>}
      </motion.li>)}</ul> : <p className="social-list-empty"><UsersRound size={24} aria-hidden="true"/>{t(search ? 'friendSearchEmpty' : 'emptyFriends')}</p>}
    </section>
    <details className="social-recent" hidden={tab!=='friends'}><summary>{t('recent')}</summary>
      {session?.recent.length ? <ul className="friend-threads">{session.recent.map(friend => <li className="friend-row" key={friend.id}>
        <button type="button" className="friend-name profile-open" onClick={() => openProfile(friend)}><Avatar animal={friend.avatar} appearance={friend.avatarStyle}/><strong>{friend.nickname}</strong></button>
        {!outgoing.has(friend.id) && !session?.friends.some(({id}) => id === friend.id) && <button className="icon-button" aria-label={`${t('friendRequest')} · ${friend.nickname}`} title={t('friendRequest')} onClick={() => { void command({type:'friend.request',player:friend.id}) }}><UserPlus size={18}/></button>}
      </li>)}</ul> : <p className="muted">{t('emptyRecent')}</p>}
    </details>
  </div>
}
