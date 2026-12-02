import { useEffect, useRef, useState } from 'react'
import { Bell, Check, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { FollowNotification, Friend, PlayerIdentity } from '@bimasa/shared'
import { Avatar } from './Avatar'
import type { RunCommand } from './Conversation'
import './follow-notifications.css'

const empty: FollowNotification[] = []
const toastDuration = 6500

function relativeTime(time: number, language: string) {
  const elapsed = Math.max(0, Date.now() - time)
  const formatter = new Intl.RelativeTimeFormat(language, { numeric: 'auto' })
  if (elapsed < 60_000) return formatter.format(0, 'second')
  if (elapsed < 3_600_000) return formatter.format(-Math.floor(elapsed / 60_000), 'minute')
  if (elapsed < 86_400_000) return formatter.format(-Math.floor(elapsed / 3_600_000), 'hour')
  return formatter.format(-Math.floor(elapsed / 86_400_000), 'day')
}

type NotificationActions = { command: RunCommand; openProfile: (player: Friend) => void }
function readNotice(notice: FollowNotification, command: RunCommand) {
  if (!notice.read) void command({ type: 'social.notification.read', notification: notice.id })
}

function openNotice(notice: FollowNotification, {command, openProfile}: NotificationActions) {
  readNotice(notice, command)
  openProfile({ ...notice.follower, connected: false })
}

export function FollowInbox({ notices = empty, command, openProfile }: NotificationActions & { notices?: FollowNotification[] }) {
  const { t, i18n } = useTranslation()
  if (!notices.length) return null
  return <section className="follow-inbox" aria-label={t('followNotifications')}>
    <h3><Bell size={16} aria-hidden="true"/>{t('followNotifications')}</h3>
    <ul>{notices.map(notice => <li key={notice.id} data-unread={!notice.read}>
      <button type="button" className="follow-notice-profile" aria-label={t(notice.read ? 'followReceived' : 'followReceivedUnread', { name:notice.follower.nickname })}
        onClick={() => openNotice(notice, {command, openProfile})}>
        <Avatar animal={notice.follower.avatar} appearance={notice.follower.avatarStyle} size={34}/>
        <span>{t('followReceived', { name:notice.follower.nickname })}
          <time dateTime={new Date(notice.time).toISOString()}>{relativeTime(notice.time, i18n.language)}</time>
        </span>
      </button>
      {notice.canFollow && !notice.following && <button type="button" className="quiet-button" onClick={() => {
        void command({ type:'social.follow', player:notice.follower.id }).then(ok => { if (ok) readNotice(notice, command) })
      }}>{t('followBack')}</button>}
      {!notice.read && <button type="button" className="icon-button follow-read" aria-label={t('markNotificationRead')} onClick={() => readNotice(notice, command)}><Check size={16}/></button>}
    </li>)}</ul>
  </section>
}

export function FollowToast({ notices = empty, command, openProfile, enabled }: NotificationActions & {
  notices?: FollowNotification[]; enabled: boolean
}) {
  const { t } = useTranslation()
  const known = useRef<Set<string> | null>(null)
  const [noticeId, setNoticeId] = useState<string>()
  useEffect(() => {
    const ids = new Set(notices.map(notice => notice.id))
    const previous = known.current
    known.current = ids
    if (!enabled || !previous) return
    const latest = notices.find(notice => !notice.read && !previous.has(notice.id))
    if (latest) setNoticeId(latest.id)
  }, [enabled, notices])
  useEffect(() => {
    if (!noticeId) return
    const timeout = window.setTimeout(() => setNoticeId(undefined), toastDuration)
    return () => window.clearTimeout(timeout)
  }, [noticeId])
  const notice = enabled && notices.find(item => item.id === noticeId && !item.read)
  if (!notice) return null
  return <aside className="follow-toast" aria-label={t('followNotifications')}>
    <Avatar animal={notice.follower.avatar} appearance={notice.follower.avatarStyle} size={30}/>
    <span role="status">{t('followReceived', { name:notice.follower.nickname })}</span>
    <button type="button" className="quiet-button" onClick={() => openNotice(notice, {command, openProfile})}>{t('profile')}</button>
    <button type="button" className="icon-button" aria-label={t('close')} onClick={() => setNoticeId(undefined)}><X size={16}/></button>
  </aside>
}

export function FollowingList({ viewer, revision, openProfile }: {
  viewer: string; revision: string; openProfile: (player: Friend) => void
}) {
  const { t } = useTranslation()
  const [players, setPlayers] = useState<PlayerIdentity[]>([])
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const request = new AbortController()
    void fetch('/api/following', {signal:request.signal}).then(async response => {
      if (!response.ok) throw new Error('following')
      const result = await response.json() as {players: PlayerIdentity[]}
      if (!request.signal.aborted) {
        setPlayers(result.players)
        setFailed(false)
      }
    }).catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [revision, viewer])
  if (failed) return <p className="muted" role="status">{t('followingUnavailable')}</p>
  if (!players.length) return null
  return <details className="follow-inbox following-list">
    <summary>{t('followingTitle')}</summary>
    <ul>{players.map(player => <li key={player.id}>
      <button type="button" className="follow-notice-profile" onClick={() => openProfile({...player, connected:false})}>
        <Avatar animal={player.avatar} appearance={player.avatarStyle} size={30}/>{player.nickname}
      </button>
    </li>)}</ul>
  </details>
}
