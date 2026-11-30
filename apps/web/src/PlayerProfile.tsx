import { useEffect, useState, type ReactNode } from 'react'
import { Check, Dice5, Mail } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { avatars, languages, playStyles, profileTones, type Friend, type GameId, type Profile, type ProfileDetails, type SessionView, type SocialProfile } from '@bimasa/shared'
import { Avatar } from './Avatar'
import { BlockButton, ReportDialog, type RunCommand } from './Conversation'
import { languageNames } from './Lobby'
import { SpectatorPreview } from './Spectator'
import './profile.css'

const emptyDetails: ProfileDetails = {
  bio: '', interests: [], preferredLanguages: [], favorites: [], tone: 'forest', share: false,
}
const games = ['renk', 'okey'] as const satisfies readonly GameId[]
const names = ['profileNameCurious', 'profileNameCalm', 'profileNameLucky', 'profileNameGentle'] as const

function choose<T>(items: readonly T[], current?: T): T {
  const options = items.filter(item => item !== current)
  return options[Math.floor(Math.random() * options.length)]!
}

function toggle<T>(items: readonly T[], value: T) {
  return items.includes(value) ? items.filter(item => item !== value) : [...items, value]
}

const pendingProfiles = new Map<string, Promise<SocialProfile>>()

function useProfile(id: string | null, viewer: string) {
  const key = id ? `${viewer}:${id}` : null
  const [result, setResult] = useState<{ key: string; value: SocialProfile | false }>()
  useEffect(() => {
    if (!id || !key) return
    let active = true
    let request = pendingProfiles.get(key)
    if (!request) {
      request = fetch('/api/profile/' + encodeURIComponent(id)).then(response => {
        if (!response.ok) throw new Error('profile')
        return response.json() as Promise<SocialProfile>
      }).finally(() => pendingProfiles.delete(key))
      pendingProfiles.set(key, request)
    }
    void request.then(
      value => { if (active) setResult({ key, value }) },
      () => { if (active) setResult({ key, value:false }) },
    )
    return () => { active = false }
  }, [id, key])
  return result?.key === key ? result.value : null
}

function ProfileIdentity({ profile, tone, status }: {
  profile: Pick<Profile, 'avatar' | 'nickname'>; tone?: ProfileDetails['tone']; status?: string
}) {
  return <div className="profile-identity" data-tone={tone ?? 'forest'}>
    <span><Avatar animal={profile.avatar} size={60} square/></span>
    {status ? <small className="profile-presence">{status}</small> : <strong>{profile.nickname}</strong>}
  </div>
}

function Statistics({ statistics, recent }: {
  statistics: SocialProfile['statistics']; recent?: SocialProfile['recentStats']
}) {
  const { t, i18n } = useTranslation()
  const percentage = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 0 })
  const rows = games.map(game => statistics?.[game])
  const played = rows.reduce((total, stats) => total + (stats?.played ?? 0), 0)
  const wins = rows.reduce((total, stats) => total + (stats?.wins ?? 0), 0)
  const unoPlayed = statistics?.renk?.played ?? 0
  const okeyPlayed = statistics?.okey?.played ?? 0
  const mostPlayed = unoPlayed === okeyPlayed ? undefined : unoPlayed > okeyPlayed ? 'renk' : 'okey'
  const date = new Intl.DateTimeFormat(i18n.language, { dateStyle:'medium', timeZone:'Europe/Istanbul' })
  const line = (matches: number, wins: number) => t('profileStatsLine', { matches, wins, rate:percentage.format(wins / matches) })
  return <section className="profile-statistics">
    <h3>{t('profileStats')}</h3>
    {played > 0 ? <>
      <ul><li><strong>{t('profileStatsTotal')}</strong><span>{line(played, wins)}</span></li>
        {games.map((game, index) => {
          const stats = rows[index]
          return <li key={game}><strong>{t(game)}</strong><span>{stats && stats.played > 0
            ? line(stats.played, stats.wins) : t('profileStatsUnavailable')}</span></li>
        })}
        {mostPlayed && <li><strong>{t('profileMostPlayed')}</strong><span>{t(mostPlayed)}</span></li>}
      </ul>
      {recent && <details className="profile-details">
        <summary>{t('profileRecentActivity')}</summary>
        <ul>
          <li><strong>{t('profileFriendMatches')}</strong><span>{recent.friendMatches}</span></li>
          <li><strong>{t('profileRematches')}</strong><span>{recent.rematches}</span></li>
          <li><strong>{t('profileLastMatch')}</strong><span>{t(recent.lastMatch.game)} · {t({
            win:'profileWin', loss:'profileLoss', draw:'profileDraw',
          }[recent.lastMatch.result])} · {date.format(recent.lastMatch.time)}</span></li>
        </ul>
        <p>{t('profileActivitySince', {date:date.format(recent.since)})}</p>
      </details>}
      <p>{t('profileStatsCoverage')}</p>
    </> : <p className="muted">{t('profileStatsUnavailable')}</p>}
  </section>
}

export function ProfileOverview({ player, viewer, bot = false, unavailable = false, inGame = false, online }: {
  player: Pick<Profile, 'id' | 'nickname' | 'avatar'>; viewer: string
  bot?: boolean; unavailable?: boolean; inGame?: boolean; online?: boolean
}) {
  const { t } = useTranslation()
  const loaded = useProfile(bot || unavailable ? null : player.id, viewer)
  const details = loaded ? loaded.details : undefined
  const tags = details ? [
    ...details.interests,
    ...details.preferredLanguages.map(language => languageNames[language]),
    ...details.favorites.map(game => t(game)),
    ...(details.playStyle ? [t(`playStyle_${details.playStyle}`)] : []),
  ] : []
  return <section className="profile-overview">
    <ProfileIdentity profile={loaded || player} tone={details?.tone}
      status={inGame ? t(bot ? 'bot' : online ? 'online' : 'notOnline') : undefined}/>
    {!bot && !unavailable && loaded === null && <p role="status" className="muted">{t('loading')}</p>}
    {bot && <p className="muted">{t('profileBot')}</p>}
    {(unavailable || loaded === false) && <p className="muted">{t('connectionUnavailable')}</p>}
    {details?.bio && <p className="profile-bio">{details.bio}</p>}
    {tags.length > 0 && <ul className="profile-tags">{tags.map((tag, index) => <li key={index}>{tag}</li>)}</ul>}
    {loaded && (details || loaded.statistics) && <Statistics statistics={loaded.statistics} recent={loaded.recentStats}/>}
    {loaded && loaded.watchable && <SpectatorPreview player={player.id}/>}
  </section>
}

export function ProfilePreferences({ profile, busy, onSave, children }: {
  profile: Profile; busy: boolean
  onSave: (fields: Pick<Profile, 'nickname' | 'avatar' | 'recentAllowed'> & { details: ProfileDetails }) => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  const result = useProfile('me', profile.id)
  if (result === null) return <p role="status">{t('loading')}</p>
  if (!result) return <p role="alert">{t('error')}</p>
  return <ProfileEditor profile={profile} current={result} busy={busy} onSave={onSave}>{children}</ProfileEditor>
}

function ProfileEditor({ profile, current, onSave, busy, children }: {
  profile: Profile; current: SocialProfile; busy: boolean
  onSave: (fields: Pick<Profile, 'nickname' | 'avatar' | 'recentAllowed'> & { details: ProfileDetails }) => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  const [nickname, setNickname] = useState(profile.nickname)
  const [avatar, setAvatar] = useState(profile.avatar)
  const [recent, setRecent] = useState(Boolean(profile.recentAllowed))
  const [details, setDetails] = useState(current.details ?? emptyDetails)
  const [interests, setInterests] = useState(details.interests.join(', '))
  const [randomize, setRandomize] = useState({ avatar: true, name: true, tone: true })
  const tags = interests.split(',').map(value => value.trim()).filter(Boolean)
  const invalidInterests = tags.length > 6 || tags.some(tag => tag.length > 24)

  function shuffle() {
    const animal = randomize.avatar ? choose(avatars, avatar) : avatar
    if (randomize.avatar) setAvatar(animal)
    if (randomize.name) {
      const options = names.map(prefix => `${t(prefix)} ${t(animal)}`)
      setNickname(choose(options, nickname))
    }
    if (randomize.tone) setDetails({ ...details, tone: choose(profileTones, details.tone) })
  }

  return <form className="form-stack player-profile-form" onSubmit={event => {
    event.preventDefault()
    if (!invalidInterests) onSave({ nickname: nickname.trim(), avatar, recentAllowed: recent, details: { ...details, interests: tags } })
  }}>
    <div className="profile-preview">
      <ProfileIdentity profile={{ avatar, nickname: nickname.trim() || t('guest') }} tone={details.tone}/>
      <button type="button" className="button secondary" onClick={shuffle} disabled={busy || !Object.values(randomize).some(Boolean)}>
        <Dice5 size={18}/>{t('profileRandomize')}
      </button>
    </div>
    <details className="profile-details">
      <summary>{t('profileRandomizeFields')}</summary>
      <div className="profile-options">{(['avatar', 'name', 'tone'] as const).map(key => <label key={key} className="checkbox-row">
        <input type="checkbox" checked={randomize[key]} onChange={event => setRandomize({ ...randomize, [key]: event.target.checked })}/>
        {t(`profileField_${key}`)}
      </label>)}</div>
    </details>
    <label className="field"><span>{t('nickname')}</span><input value={nickname} onChange={event => setNickname(event.target.value)} minLength={2} maxLength={24} autoComplete="off" required/></label>
    <fieldset><legend>{t('avatars')}</legend><div className="avatar-grid">{avatars.map(option => <label key={option}>
      <input type="radio" name="avatar" checked={avatar === option} onChange={() => setAvatar(option)}/>
      <Avatar animal={option} square/><span>{t(option)}</span>
    </label>)}</div></fieldset>
    <details className="profile-details">
      <summary>{t('profileOptional')}</summary>
      <div className="form-stack">
        <label className="field"><span>{t('profileBio')}</span><textarea rows={3} maxLength={160} value={details.bio}
          onChange={event => setDetails({ ...details, bio: event.target.value })}/></label>
        <label className="field"><span>{t('profileInterests')}</span><input maxLength={154} value={interests} aria-invalid={invalidInterests}
          onChange={event => setInterests(event.target.value)}/></label>
        {invalidInterests && <p className="form-error" role="alert">{t('profileInterestLimit')}</p>}
        <fieldset><legend>{t('profileLanguages')}</legend><div className="profile-options">{languages.map(language => <label key={language} className="checkbox-row">
          <input type="checkbox" checked={details.preferredLanguages.includes(language)} onChange={() => setDetails({ ...details, preferredLanguages: toggle(details.preferredLanguages, language) })}/>{languageNames[language]}
        </label>)}</div></fieldset>
        <fieldset><legend>{t('profileFavorites')}</legend><div className="profile-options">{games.map(game => <label key={game} className="checkbox-row">
          <input type="checkbox" checked={details.favorites.includes(game)} onChange={() => setDetails({ ...details, favorites: toggle(details.favorites, game) })}/>{t(game)}
        </label>)}</div></fieldset>
        <label className="field"><span>{t('profilePlayStyle')}</span><select value={details.playStyle ?? ''} onChange={event => setDetails({
          ...details, playStyle: playStyles.find(style => style === event.currentTarget.value),
        })}><option value="">{t('profileAnyStyle')}</option>{playStyles.map(style => <option key={style} value={style}>{t(`playStyle_${style}`)}</option>)}</select></label>
        <label className="field"><span>{t('profileField_tone')}</span><select value={details.tone} onChange={event => {
          const tone = profileTones.find(option => option === event.currentTarget.value)
          if (tone) setDetails({ ...details, tone })
        }}>{profileTones.map(tone => <option key={tone} value={tone}>{t(`profileTone_${tone}`)}</option>)}</select></label>
      </div>
    </details>
    <label className="checkbox-row"><input type="checkbox" checked={details.share} onChange={event => {
      const share = event.currentTarget.checked
      setDetails({ ...details, share, ...(!share && {weeklyRanking:false}) })
    }}/>{t('profileShare')}</label>
    {details.share && <label className="checkbox-row"><input type="checkbox" checked={Boolean(details.weeklyRanking)}
      onChange={event => setDetails({ ...details, weeklyRanking:event.currentTarget.checked })}/>{t('weeklyOptIn')}</label>}
    <label className="checkbox-row"><input type="checkbox" checked={recent} onChange={event => setRecent(event.target.checked)}/>{t('recentAllowed')}</label>
    <Statistics statistics={current.statistics} recent={current.recentStats}/>
    <button type="submit" className="button primary full-width" disabled={busy || nickname.trim().length < 2 || invalidInterests}><Check size={17}/>{t('save')}</button>
    {children}
  </form>
}

export function ContactProfile({ player, session, openDirect, command, close }: {
  player: Friend; session: SessionView | null; openDirect: () => void; command: RunCommand; close: () => void
}) {
  const { t } = useTranslation()
  const [report, setReport] = useState(false)
  const isFriend = session?.friends.some(friend => friend.id === player.id)
  const request = session?.requests.find(item => item.player.id === player.id)
  return <div className="form-stack">
    {session && <ProfileOverview player={player} viewer={session.profile.id}/>}
    <div className="actions">
      {isFriend ? <button className="button primary" onClick={openDirect}><Mail size={16}/>{t('directMessage')}</button>
        : <button className="button primary" disabled={Boolean(request && !request.incoming)} onClick={() => {
          void command({ type: request?.incoming ? 'friend.accept' : 'friend.request', player: player.id })
        }}>{t(request ? request.incoming ? 'friendAccept' : 'requestPending' : 'friendRequest')}</button>}
      <BlockButton player={player.id} command={async value => { const ok = await command(value); if (ok) close(); return ok }}/>
      <button className="quiet-button" onClick={() => setReport(true)}>{t('report')}</button>
    </div>
    {report && <ReportDialog onClose={() => setReport(false)} onReport={reason => command({ type: 'social.report', player: player.id, reason })}/>}
  </div>
}
