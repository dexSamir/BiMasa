import { useEffect, useState } from 'react'
import { ArrowRight, CalendarDays, CheckCircle2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ActivityView, GameId, Profile } from '@bimasa/shared'
import { Avatar } from './Avatar'
import './retention.css'

export function DailyTable({ profile, play, playAny, playWithFriends }: {
  profile: Profile | null; play: (game: GameId) => void; playAny: () => void; playWithFriends: () => void
}) {
  const { t } = useTranslation()
  const [activity, setActivity] = useState<ActivityView | null | false>(null)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let timer: number | undefined
    const controller = new AbortController()
    async function refresh() {
      try {
        const response = await fetch('/api/activity', {signal:controller.signal})
        if (!response.ok) throw new Error('activity')
        const view = await response.json() as ActivityView
        if (controller.signal.aborted) return
        setActivity(view)
        window.clearTimeout(timer)
        const wait = Math.max(1_000, view.daily.resetAt - view.serverNow + 500)
        timer = window.setTimeout(() => { if (!document.hidden) void refresh() }, wait)
      } catch {
        if (!controller.signal.aborted) setActivity(false)
      }
    }
    function restore() { if (!document.hidden) void refresh() }
    void refresh()
    document.addEventListener('visibilitychange', restore)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', restore)
    }
  }, [profile, revision])

  const task = activity ? activity.daily.task : undefined
  function start() {
    if (task === 'friend') playWithFriends()
    else if (task === 'human') playAny()
    else if (task) play(task)
  }
  return <section className="daily-table" aria-labelledby="daily-table-heading">
    <div className="daily-table-head">
      <span className="section-icon"><CalendarDays size={19} aria-hidden="true"/></span>
      <div>
        <h2 id="daily-table-heading">{t('dailyTitle')}</h2>
        {task && <p>{t(`dailyTask_${task}`)}</p>}
        {activity === null && <p role="status">{t('loading')}</p>}
        {activity === false && <p role="status">{t('dailyUnavailable')}</p>}
      </div>
      {activity && (activity.daily.completed
        ? <span className="daily-complete" role="status"><CheckCircle2 size={17} aria-hidden="true"/>{t('dailyCompleted')}</span>
        : <button type="button" className="quiet-button" onClick={start}>{t(task === 'friend' ? 'privateRoom' : 'goTable')}<ArrowRight size={17} aria-hidden="true"/></button>)}
    </div>
    {profile && <details className="daily-weekly" onToggle={event => {
      if (event.currentTarget.open) setRevision(current => current + 1)
    }}>
      <summary>{t('weeklyTitle')}</summary>
      {activity && <WeeklyLeaderboard weekly={activity.weekly}/>}
    </details>}
  </section>
}

function WeeklyLeaderboard({ weekly }: { weekly: ActivityView['weekly'] }) {
  const { t, i18n } = useTranslation()
  const [filter, setFilter] = useState<GameId | 'all'>('all')
  if (!weekly.enabled) return <p className="muted">{t('weeklyOptInHint')}</p>
  const rows = weekly.rows.flatMap(row => {
    const stats = filter === 'all' ? row.stats : row.games[filter]
    return stats ? [{ ...row, stats }] : []
  }).sort((a,b) => b.stats.wins - a.stats.wins || b.stats.played - a.stats.played)
  const start = new Intl.DateTimeFormat(i18n.language, { dateStyle:'medium', timeZone:'Europe/Istanbul' }).format(weekly.start)
  let rank = 0
  return <>
    <div className="weekly-controls">
      <small>{t('weeklySince', {date:start})}</small>
      <label><span className="sr-only">{t('weeklyFilter')}</span><select value={filter} onChange={event => {
        const value = event.currentTarget.value
        if (value === 'all' || value === 'renk' || value === 'okey') setFilter(value)
      }}>
        <option value="all">{t('weeklyAllGames')}</option><option value="renk">{t('renk')}</option><option value="okey">{t('okey')}</option>
      </select></label>
    </div>
    {rows.length > 0 ? <ol className="weekly-rows">
      {rows.map(({ player, stats, self }, index) => {
        const previous = rows[index - 1]?.stats
        if (!previous || previous.wins !== stats.wins || previous.played !== stats.played) rank = index + 1
        return <li key={player.id} value={rank} data-self={self || undefined}>
          <Avatar animal={player.avatar} appearance={player.avatarStyle} size={26}/>
          <strong>{player.nickname}{self && <small> · {t('weeklyYou')}</small>}</strong>
          <span>{t('weeklyStats', {played:stats.played, wins:stats.wins})}</span>
        </li>
      })}
    </ol> : <p className="muted">{t('weeklyEmpty')}</p>}
  </>
}
