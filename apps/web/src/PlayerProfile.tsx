import {motion,useReducedMotion} from 'motion/react'
import {useAvailableGames} from './game-availability'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ChartNoAxesColumnIncreasing, Check, CircleCheck, Clock3, Dice5, Flame, Gamepad2, Layers2, Mail, Medal, Pencil, Share2, Trophy, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  avatarCategories, avatarStyleOptions, earnedProfileBadges, gameIds, languages, playStyles, profileBanners, profileTones,
  type Avatar as AvatarId, type GameId, type AvatarStyle, type Friend, type PlayerIdentity, type Profile, type ProfileDetails, type SessionView, type SocialProfile,
} from '@bimasa/shared'
import { Dialog } from './Dialog'
import { Avatar } from './Avatar'
import { chooseDifferent, randomizeAvatar, type AvatarField } from './avatar-editor'
import { BlockButton, ReportDialog, type RunCommand } from './Conversation'
import { languageNames } from './Lobby'
import { SpectatorPreview } from './Spectator'
import {bestVerifiedGame} from './profile-statistics'
import './profile.css'
import {PublicProfileSettings, usePublicProfileSettings} from './PublicProfile'
import {workspaceGameArt} from './workspace-art'
import './full-profile.css'
import PushSettings from './PushSettings'

const emptyDetails: ProfileDetails = {
  bio: '', interests: [], preferredLanguages: [], favorites: [], tone: 'forest', share: false,
}
const categories = Object.keys(avatarCategories) as (keyof typeof avatarCategories)[]
const avatarStyleFields = Object.keys(avatarStyleOptions) as (keyof AvatarStyle)[]
const randomizeFields = ['avatar', ...avatarStyleFields, 'name', 'tone'] as const
type RandomizeField = typeof randomizeFields[number]
export type ProfileSave = Pick<Profile, 'nickname' | 'avatar' | 'avatarStyle' | 'recentAllowed'> & {details: ProfileDetails}
const names = ['profileNameCurious', 'profileNameCalm', 'profileNameLucky', 'profileNameGentle'] as const

function avatarCategory(avatar: AvatarId) {
  return categories.find(category => (avatarCategories[category] as readonly AvatarId[]).includes(avatar)) ?? 'starters'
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

function ProfileIdentity({ profile, tone, banner, badge, status, edit }: {
  profile: Pick<Profile, 'avatar' | 'avatarStyle' | 'nickname'> & {username?:string}; tone?: ProfileDetails['tone']; banner?: ProfileDetails['banner']; badge?: ProfileDetails['badge']; status?: string; edit?: () => void
}) {
  const { t } = useTranslation(),reduced=useReducedMotion()
  return <motion.header className="profile-identity" data-tone={tone ?? 'forest'} data-banner={banner??'linen'} initial={reduced?false:{opacity:0}} animate={{opacity:1}} transition={{duration:.16}}>
    <div className="profile-banner" aria-hidden="true"><img src="/art/workspace-profile.webp" width="168" height="90" alt=""/></div>
    <div className="profile-identity-row"><span className="profile-portrait"><Avatar animal={profile.avatar} appearance={profile.avatarStyle} size={64}/></span>
      <div className="profile-identity-label"><strong>{profile.nickname}</strong>
        {profile.username&&<small className="profile-handle">@{profile.username}</small>}
        {status && <small className="profile-presence">{status}</small>}
        {badge && <small className="profile-achievement"><Medal size={14} aria-hidden="true"/>{t(`profileBadge_${badge}`)}</small>}
      </div>
      {edit&&<button type="button" className="quiet-button profile-edit" onClick={edit} aria-label={t('profileEditAvatar')} aria-haspopup="dialog"><Pencil size={15} aria-hidden="true"/><span>{t('profileEditIdentity')}</span></button>}
    </div>
  </motion.header>
}

function ProfileAbout({details,statistics}:{details?:ProfileDetails;statistics?:SocialProfile['statistics']}){
 const {t}=useTranslation(),portfolio=useAvailableGames()
 const badges=earnedProfileBadges(statistics)
 return <>{details?.interests.length? <ul className="profile-tags">{details.interests.map(interest=><li key={interest}>{interest}</li>)}</ul>:null}
  {details?.favorites.length? <section className="profile-favorite-section"><h3>{t('profileFavorites')}</h3><ul className="profile-favorite-games">{details.favorites.map(game=><li key={game} data-game={game}><img src={`/art/${game}.svg`} width="56" height="30" alt=""/><span>{t(game)}{!portfolio.includes(game)&&<small>{t('profileArchivedGame')}</small>}</span></li>)}</ul></section>:null}
  {badges.length>0&&<ul className="profile-earned-badges" aria-label={t('publicBadges')}>{badges.map(badge=><li key={badge}><Medal size={15} aria-hidden="true"/>{t(`profileBadge_${badge}`)}</li>)}</ul>}
 </>
}

function Statistics({ statistics, recent, compact = false, full = false }: {
  statistics: SocialProfile['statistics']; recent?: SocialProfile['recentStats']; compact?:boolean; full?: boolean
}) {
  const {t, i18n} = useTranslation()
  const percentage = new Intl.NumberFormat(i18n.language, {style:'percent', maximumFractionDigits:0})
  const integer = new Intl.NumberFormat(i18n.language)
  const date = new Intl.DateTimeFormat(i18n.language, {dateStyle:'medium', timeZone:'Europe/Istanbul'})
  const portfolio=useAvailableGames()
  const rows = gameIds.filter(game=>(statistics?.[game]?.played??0)>0).map(game => ({game, played:0, wins:0, ...statistics?.[game]}))
  const totals = rows.reduce((all, row) => ({
    played:all.played + row.played, wins:all.wins + row.wins,
    draws:all.draws + (row.draws ?? 0), losses:all.losses + (row.losses ?? 0),
  }), {played:0, wins:0, draws:0, losses:0})
  const drawing=statistics?.cizgi
  const creativeCompleted=drawing?Math.max(0,drawing.played-drawing.wins-(drawing.draws??0)-(drawing.losses??0)):0
  const unknown = Math.max(0, totals.played-creativeCompleted - totals.wins - totals.draws - totals.losses)
  const outcomes = [
    {kind:'win', key:'profileWins', count:totals.wins},
    {kind:'draw', key:'profileDraws', count:totals.draws},
    {kind:'loss', key:'profileLosses', count:totals.losses},
    ...(creativeCompleted?[{kind:'completed',key:'cizgiCompleted',count:creativeCompleted}]:[]),
    {kind:'unknown', key:'profileUnknownOutcomes', count:unknown},
  ]
  const rate = (row: {played:number; wins:number}) => row.played ? row.wins / row.played : 0
  const best = bestVerifiedGame(rows.map(row=>row.game==='cizgi'?{...row,played:row.played-creativeCompleted}:row))
  const mostPlayed = [...rows].sort((a,b) => b.played-a.played)[0]
  const streak = recent?.winningStreak
  const streakCount = streak ? `${streak.exact ? '' : '≥'}${integer.format(streak.count)}`
    : recent?.lastMatch.result === 'win' ? '≥1' : recent ? '0' : '—'
  const line = (game: GameId, played: number, wins: number) => played
    ? t('profileStatsLine', {matches:played, wins, rate:percentage.format(wins / played)})
    : t('profileStatsNone', {game:t(game)})
  return <section className="profile-statistics">
    {full ? <h2>{t('profileGameStatistics')}</h2> : <h3>{t('profileStats')}</h3>}
    {totals.played > 0 ? <>
      <dl className="profile-metrics">
        <div><dt><CircleCheck size={full ? 24 : 14} aria-hidden="true"/>{t('profileVerifiedMatches')}</dt><dd>{integer.format(totals.played)}</dd></div>
        {compact && totals.played>creativeCompleted && <div><dt>{t('profileWins')}</dt><dd>{integer.format(totals.wins)}</dd></div>}
        {totals.played>creativeCompleted&&<div><dt><Trophy size={full ? 24 : 14} aria-hidden="true"/>{t('profileWinRate')}</dt><dd>{percentage.format(rate({...totals,played:totals.played-creativeCompleted}))}</dd></div>}
        {!compact && (full || streak) && totals.played>creativeCompleted && <div><dt><Flame size={full ? 24 : 14} aria-hidden="true"/>{t('profileStreak')}</dt><dd>{streakCount}</dd></div>}
        {full && mostPlayed && <div><dt><Layers2 size={24} aria-hidden="true"/>{t('profileMostPlayed')}</dt><dd>{t(mostPlayed.game)}</dd></div>}
      </dl>
      <div className="profile-outcomes">
        <div className="profile-outcome-bar" aria-hidden="true">{outcomes.filter(outcome => outcome.count > 0).map(outcome =>
          <span key={outcome.kind} data-outcome={outcome.kind} style={{flexGrow:outcome.count}}/>)}</div>
        <ul aria-label={t('profileOutcomes')}>{outcomes.filter(outcome => outcome.count > 0).map(outcome =>
          <li key={outcome.kind} data-outcome={outcome.kind}><span>{t(outcome.key)}</span><strong>{integer.format(outcome.count)}</strong></li>)}</ul>
      </div>
      {!full && mostPlayed && mostPlayed.played>0 && <p>{t('profileMostPlayed')} · {t(mostPlayed.game)}</p>}
      {best && <p className="profile-best"><Medal size={14} aria-hidden="true"/>{t('profileBestGame', {game:t(best)})}</p>}
      {full && <h3 className="profile-performance-heading"><ChartNoAxesColumnIncreasing size={21}/>{t('profilePerformance')}</h3>}
      <ul className="profile-game-stats">{rows.map(row => {
        const competitivePlayed = row.played - (row.game==='cizgi'?creativeCompleted:0)
        return <li key={row.game} data-game={row.game} data-best={best === row.game || undefined}>
          <div>{full ? <img src={workspaceGameArt[row.game]} width="62" height="40" loading="lazy" alt=""/>
            : row.game === 'goygoy' ? <img src="/art/goygoy-icon.svg" width="18" height="18" alt=""/>
            : row.game==='cizgi'?<Pencil size={17} aria-hidden="true"/>:row.game === 'renk' ? <Layers2 size={17} aria-hidden="true"/> : <Dice5 size={17} aria-hidden="true"/>}<strong>{t(row.game)}{!portfolio.includes(row.game)&&<small className="profile-archived">{t('profileArchivedGame')}</small>}</strong></div>
          <span>{row.game==='cizgi'&&creativeCompleted>0&&t('cizgiCompletedCount',{count:creativeCompleted})}
            {row.game==='cizgi'&&creativeCompleted>0&&competitivePlayed>0&&<br/>}
            {competitivePlayed>0&&line(row.game,competitivePlayed,row.wins)}</span>
          {competitivePlayed > 0 && <progress value={row.wins} max={competitivePlayed} aria-label={`${t(row.game)} · ${t('profileWinRate')}`}/>}
        </li>
      })}</ul>
      {!full && !compact && recent && <details className="profile-details">
        <summary>{t('profileRecentActivity')}</summary>
        <ul>
          <li><strong>{t('profileFriendMatches')}</strong><span>{recent.friendMatches}</span></li>
          <li><strong>{t('profileRematches')}</strong><span>{recent.rematches}</span></li>
          <li><strong>{t('profileLastMatch')}</strong><span>{t(recent.lastMatch.game)} · {t({
            completed:'cizgiCompleted',win:'profileWin', loss:'profileLoss', draw:'profileDraw',
          }[recent.lastMatch.result])} · {date.format(recent.lastMatch.time)}</span></li>
        </ul>
        <p>{t('profileActivitySince', {date:date.format(recent.since)})}</p>
      </details>}
    </> : <div className="profile-stats-empty"><Trophy size={23} aria-hidden="true"/><p>{t('profileStatsUnavailable')}</p><small>{t('profileStatsEmptyHint')}</small></div>}
  </section>
}

export function ProfileOverview({ player, viewer, bot = false, unavailable = false, inGame = false, online, command, actions }: {
  player: PlayerIdentity; viewer: string
  bot?: boolean; unavailable?: boolean; inGame?: boolean; online?: boolean; command?: RunCommand
  actions?: (profile: SocialProfile) => ReactNode
}) {
  const { t } = useTranslation()
  const loaded = useProfile(bot || unavailable ? null : player.id, viewer)
  const details = loaded ? loaded.details : undefined
  const tags = details ? [
    ...details.interests,
    ...details.preferredLanguages.map(language => languageNames[language]),
    ...(details.playStyle ? [t(`playStyle_${details.playStyle}`)] : []),
  ] : []
  return <section className="profile-overview">
    <ProfileIdentity profile={loaded || player} tone={details?.tone} banner={details?.banner} badge={details?.badge}
      status={bot ? t('bot') : inGame ? t(online ? 'online' : 'notOnline') : undefined}/>
    {!bot && !unavailable && loaded === null && <p role="status" className="muted">{t('loading')}</p>}
    {bot && <p className="muted">{t('profileBot')}</p>}
    {(unavailable || loaded === false) && <p className="muted">{t('connectionUnavailable')}</p>}
    {details?.bio && <p className="profile-bio">{details.bio}</p>}
    {tags.length > 0 && <ul className="profile-tags">{tags.map((tag, index) => <li key={index}>{tag}</li>)}</ul>}
    {loaded&&<ProfileAbout details={details?{...details,interests:[]}:undefined} statistics={loaded.statistics}/>}
    {loaded && (loaded.followCounts || (command && loaded.relationship)) && <FollowProfile key={loaded.id} player={loaded} command={command}/>}
    {loaded && actions?.(loaded)}
    {loaded && (details || loaded.statistics || viewer === player.id ? <Statistics statistics={loaded.statistics} recent={loaded.recentStats} compact={inGame}/> : <p className="muted">{t('profileStatsPrivate')}</p>)}
    {loaded && loaded.watchable && <SpectatorPreview player={player.id}/>}
  </section>
}

function FollowProfile({ player, command, full=false, onFollowChange }: { player: SocialProfile; command?: RunCommand; full?: boolean; onFollowChange?: (following: boolean) => void }) {
  const { t } = useTranslation()
  const relationship = player.relationship
  const [following, setFollowing] = useState(relationship?.following ?? false)
  const [pending, setPending] = useState(false)
  const change = Number(following) - Number(relationship?.following ?? false)
  return <div className="profile-follow">
    {!full && player.followCounts && <span className="muted">
      {t('profileFollowers', {count:player.followCounts.followers + change})} · {t('profileFollowing', {count:player.followCounts.following})}
    </span>}
    {command && (following || relationship?.canFollow) && <button className={full ? "button secondary" : "quiet-button"} type="button" aria-label={t(following ? 'unfollow' : 'follow')} disabled={pending} onClick={() => {
      setPending(true)
      void command({type:following ? 'social.unfollow' : 'social.follow', player:player.id}).then(ok => {
        if (ok) { setFollowing(!following); onFollowChange?.(!following) }
      }).finally(() => setPending(false))
    }}><UserPlus size={16} aria-hidden="true"/>{t(following ? full ? 'profileBeingFollowed' : 'unfollow' : 'follow')}</button>}
  </div>
}

export function ProfilePreferences({ profile, busy, error, onSave, children, full=false }: {
  profile: Profile; busy: boolean; error?: string
  onSave: (fields: ProfileSave) => Promise<boolean>
  children: ReactNode; full?: boolean
}) {
  const {t} = useTranslation()
  const visibility = usePublicProfileSettings()
  const result = useProfile('me', profile.id)
  const [editing, setEditing] = useState(false)
  const [savedDetails, setSavedDetails] = useState<ProfileDetails>()
  const details = savedDetails ?? (result ? result.details : undefined)
  const edit = () => setEditing(true)
  const editor = result && editing && <Dialog title={t('profileEditIdentity')} className="avatar-edit-dialog" onClose={() => { if (!busy) setEditing(false) }}>
    <ProfileEditor profile={profile} current={{...result, details}} busy={busy} error={error} onCancel={() => setEditing(false)}
      onSave={fields => {
        void onSave(fields).then(ok => {
          if (!ok) return
          setSavedDetails(fields.details)
          setEditing(false)
        })
      }}>{children}</ProfileEditor>
  </Dialog>
  if (full) return <>
    <FullProfile player={{...(result || profile), ...profile, details, username:visibility.settings?.username || (result || undefined)?.username}}
      state={result === null ? 'loading' : result === false ? 'error' : undefined} owner
      actions={<><ProfileShare username={visibility.settings?.visible ? visibility.settings.username : undefined}/>
        <button className="button primary" type="button" disabled={!result} onClick={edit} aria-haspopup="dialog"><Pencil size={18}/>{t('profileEditIdentity')}</button></>}
      privacy={result && <PublicProfileSettings full state={visibility} badges={earnedProfileBadges(result.statistics)}/>}/>
    {result && <PushSettings/>}
    {editor}
  </>
  return <section className="profile-overview">
    <ProfileIdentity profile={{...profile,username:result?result.username:undefined}} tone={details?.tone} banner={details?.banner} badge={details?.badge}
      edit={result ? () => setEditing(true) : undefined}/>
    {result === null && <p role="status">{t('loading')}</p>}
    {result === false && <p role="alert">{t('error')}</p>}
    {result && <>
      {details?.bio && <p className="profile-bio">{details.bio}</p>}
      <ProfileAbout details={details} statistics={result.statistics}/>
      {result.followCounts && <FollowProfile player={result}/>}
      <Statistics statistics={result.statistics} recent={result.recentStats}/>
      <PublicProfileSettings state={visibility} badges={earnedProfileBadges(result.statistics)}/>
      <PushSettings/>
      {editor}
    </>}
  </section>
}

function ProfileEditor({ profile, current, onSave, onCancel, busy, error, children }: {
  profile: Profile; current: SocialProfile; busy: boolean; error?: string
  onSave: (fields: ProfileSave) => void; onCancel: () => void
  children: ReactNode
}) {
  const activeGames=useAvailableGames()
  const { t } = useTranslation()
  const [nickname, setNickname] = useState(profile.nickname)
  const [avatar, setAvatar] = useState(profile.avatar)
  const [appearance, setAppearance] = useState<AvatarStyle>(profile.avatarStyle ?? {})
  const [category, setCategory] = useState(avatarCategory(profile.avatar))
  const [recent, setRecent] = useState(Boolean(profile.recentAllowed))
  const [details, setDetails] = useState(current.details ?? emptyDetails)
  const [interests, setInterests] = useState(details.interests.join(', '))
  const [locked, setLocked] = useState<RandomizeField[]>([])
  const form = useRef<HTMLFormElement>(null)
  const interestsHint = useId()
  const nicknameError = useId()
  const savedDetails = current.details ?? emptyDetails
  const tags = interests.split(',').map(value => value.trim()).filter(Boolean)
  const invalidInterests = tags.length > 6 || tags.some(tag => tag.length > 24)
  const name = nickname.trim()
  const invalidName = name.length < 2
  const dirty = name !== profile.nickname || avatar !== profile.avatar || recent !== Boolean(profile.recentAllowed) ||
    avatarStyleFields.some(field => (appearance[field] ?? avatarStyleOptions[field][0]) !==
      (profile.avatarStyle?.[field] ?? avatarStyleOptions[field][0])) ||
    JSON.stringify({...details, interests:tags}) !== JSON.stringify(savedDetails)

  useEffect(() => {
    const dialog = form.current?.closest('dialog')
    const viewport = window.visualViewport
    if (!dialog || !viewport) return
    const sync = () => {
      dialog.style.setProperty('--editor-viewport', `${viewport.height}px`)
      dialog.style.setProperty('--editor-viewport-top', `${viewport.offsetTop}px`)
    }
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
    }
  }, [])

  function shuffle(fields: readonly RandomizeField[] = randomizeFields) {
    const avatarFields = fields.filter((field): field is AvatarField => field !== 'name' && field !== 'tone')
    const activeLocks = locked.filter((field): field is AvatarField => field !== 'name' && field !== 'tone')
    const result = randomizeAvatar({avatar, avatarStyle:appearance}, avatarFields, activeLocks)
    setAvatar(result.avatar)
    setAppearance(result.avatarStyle)
    if (result.avatar !== avatar) setCategory(avatarCategory(result.avatar))
    if (fields.includes('name') && !locked.includes('name')) {
      const aliases = names.map(key => `${t(key)} ${t(`avatarLabel_${result.avatar}`, {defaultValue:t(result.avatar)})}`)
      setNickname(chooseDifferent(aliases, nickname).slice(0, 24).trim())
    }
    if (fields.includes('tone') && !locked.includes('tone')) setDetails({ ...details, tone: chooseDifferent(profileTones, details.tone) })
  }

  function restoreAvatar() {
    setAvatar(profile.avatar)
    setAppearance(profile.avatarStyle ?? {})
    setCategory(avatarCategory(profile.avatar))
    setNickname(profile.nickname)
    setDetails(previous => ({ ...previous, tone:current.details?.tone ?? emptyDetails.tone }))
  }

  return <form ref={form} className="player-profile-form" onSubmit={event => {
    event.preventDefault()
    if (dirty && !busy && !invalidName && !invalidInterests) onSave({ nickname: name, avatar, avatarStyle:appearance, recentAllowed: recent, details: { ...details, interests: tags } })
  }}>
    <aside className="profile-editor-preview" aria-label={t('profileLivePreview')}>
      <h3>{t('profileLivePreview')}</h3>
      <ProfileIdentity profile={{ avatar, avatarStyle:appearance, nickname: name || t('guest') }} tone={details.tone} banner={details.banner} badge={details.badge}/>
      {details.bio.trim() && <p className="profile-bio">{details.bio.trim()}</p>}
      <button type="button" className="button secondary" onClick={() => shuffle()} disabled={busy || locked.length === randomizeFields.length}>
        <Dice5 size={18}/>{t('profileRandomize')}
      </button>
      <details className="profile-details">
        <summary>{t('profileRandomizeFields')}</summary>
        <fieldset><legend>{t('avatarLockFields')}</legend><div className="profile-options">{randomizeFields.map(key => <label key={key} className="checkbox-row">
          <input type="checkbox" checked={locked.includes(key)} onChange={() => setLocked(toggle(locked, key))}/>
          {t(`profileField_${key}`)}
        </label>)}</div></fieldset>
        <div className="actions">
          <button type="button" className="quiet-button" disabled={locked.includes('avatar')} onClick={() => shuffle(['avatar'])}>{t('avatarRandomCharacter')}</button>
          <button type="button" className="quiet-button" disabled={locked.includes('background')} onClick={() => shuffle(['background'])}>{t('avatarRandomBackground')}</button>
          <button type="button" className="quiet-button" disabled={locked.includes('expression') && locked.includes('accessory')}
            onClick={() => shuffle(['expression', 'accessory'])}>{t('avatarRandomFace')}</button>
          <button type="button" className="quiet-button" onClick={restoreAvatar}>{t('avatarRestore')}</button>
        </div>
      </details>
    </aside>
    <div className="profile-editor-fields">
      <fieldset className="profile-editor-section"><legend>{t('profilePersonalInfo')}</legend>
        <label className="field"><span>{t('nickname')}</span><input value={nickname} onChange={event => setNickname(event.target.value)} minLength={2} maxLength={24} autoComplete="off" required
          aria-invalid={invalidName || undefined} aria-describedby={invalidName ? nicknameError : undefined}/></label>
        {invalidName && <p className="form-error" role="alert" id={nicknameError}>{t('profileNameLimit')}</p>}
        <label className="field"><span>{t('profileBio')}</span><textarea rows={3} maxLength={160} value={details.bio}
          onChange={event => setDetails({ ...details, bio: event.target.value })}/></label>
      </fieldset>
      <fieldset className="profile-editor-section"><legend>{t('avatars')}</legend>
        <label className="field"><span>{t('avatarCategory')}</span><select value={category} onChange={event => {
          const next = categories.find(value => value === event.currentTarget.value)
          if (next) setCategory(next)
        }}>{categories.map(value => <option key={value} value={value}>{t(`avatarCategory_${value}`)}</option>)}</select></label>
        <div className="avatar-grid profile-avatar-grid">{avatarCategories[category].map(option => <label key={option}>
          <input type="radio" name="avatar" checked={avatar === option} onChange={() => setAvatar(option)}/>
          <Avatar animal={option} appearance={appearance} square/><span>{t(`avatarLabel_${option}`, {defaultValue:t(option)})}</span>
        </label>)}</div>
        <details className="profile-details">
          <summary>{t('avatarAppearance')}</summary>
          <div className="profile-appearance-options">{avatarStyleFields.map(field => <label className="field" key={field}>
            <span>{t(`profileField_${field}`)}</span>
            <select value={appearance[field] ?? avatarStyleOptions[field][0]} onChange={event => {
              const value = avatarStyleOptions[field].find(option => option === event.currentTarget.value)
              if (value) setAppearance({...appearance, [field]:value})
            }}>{avatarStyleOptions[field].map(value => <option key={value} value={value}>{t(`avatarStyle_${value}`)}</option>)}</select>
          </label>)}</div>
        </details>
      </fieldset>
      <fieldset className="profile-editor-section"><legend>{t('profileLook')}</legend>
        <div className="profile-appearance-options">
          <label className="field"><span>{t('profileBanner')}</span><select value={details.banner ?? 'linen'} onChange={event => {
            const banner = profileBanners.find(option => option === event.currentTarget.value)
            if (banner) setDetails({...details, banner})
          }}>{profileBanners.map(banner => <option key={banner} value={banner}>{t(`profileBanner_${banner}`)}</option>)}</select></label>
          <label className="field"><span>{t('profileField_tone')}</span><select value={details.tone} onChange={event => {
            const tone = profileTones.find(option => option === event.currentTarget.value)
            if (tone) setDetails({ ...details, tone })
          }}>{profileTones.map(tone => <option key={tone} value={tone}>{t(`profileTone_${tone}`)}</option>)}</select></label>
          {earnedProfileBadges(current.statistics).length > 0 && <label className="field"><span>{t('profileBadge')}</span>
            <select value={details.badge ?? ''} onChange={event => {
              const badge = earnedProfileBadges(current.statistics).find(option => option === event.currentTarget.value)
              setDetails({...details, badge})
            }}><option value="">{t('avatarStyle_none')}</option>{earnedProfileBadges(current.statistics).map(badge => <option key={badge} value={badge}>{t(`profileBadge_${badge}`)}</option>)}</select>
          </label>}
        </div>
      </fieldset>
      <fieldset className="profile-editor-section"><legend>{t('profilePreferences')}</legend>
        <label className="field"><span>{t('profileInterests')}</span><input maxLength={154} value={interests} aria-invalid={invalidInterests || undefined} aria-describedby={interestsHint}
          onChange={event => setInterests(event.target.value)}/></label>
        <p id={interestsHint} className={invalidInterests ? 'form-error' : 'muted'} role={invalidInterests ? 'alert' : undefined}>{t('profileInterestLimit')}</p>
        {tags.length > 0 && !invalidInterests && <ul className="profile-tags">{tags.map((tag, index) => <li key={`${index}:${tag}`}>{tag}</li>)}</ul>}
        <fieldset><legend>{t('profileLanguages')}</legend><div className="profile-options">{languages.map(language => <label key={language} className="checkbox-row">
          <input type="checkbox" checked={details.preferredLanguages.includes(language)} onChange={() => setDetails({ ...details, preferredLanguages: toggle(details.preferredLanguages, language) })}/>{languageNames[language]}
        </label>)}</div></fieldset>
        <fieldset><legend>{t('profileFavorites')}</legend><div className="profile-options">{activeGames.map(game => <label key={game} className="checkbox-row">
          <input type="checkbox" checked={details.favorites.includes(game)} onChange={() => setDetails({ ...details, favorites: toggle(details.favorites, game) })}/>{t(game)}
        </label>)}</div></fieldset>
        <label className="field"><span>{t('profilePlayStyle')}</span><select value={details.playStyle ?? ''} onChange={event => setDetails({
          ...details, playStyle: playStyles.find(style => style === event.currentTarget.value),
        })}><option value="">{t('profileAnyStyle')}</option>{playStyles.map(style => <option key={style} value={style}>{t(`playStyle_${style}`)}</option>)}</select></label>
      </fieldset>
      <fieldset className="profile-editor-section profile-editor-privacy"><legend>{t('profilePrivacy')}</legend>
        <label className="checkbox-row"><input type="checkbox" checked={details.share} onChange={event => {
          const share = event.currentTarget.checked
          setDetails({ ...details, share, ...(!share && {weeklyRanking:false}) })
        }}/>{t('profileShare')}</label>
        {details.share && <label className="checkbox-row"><input type="checkbox" checked={Boolean(details.weeklyRanking)}
          onChange={event => setDetails({ ...details, weeklyRanking:event.currentTarget.checked })}/>{t('weeklyOptIn')}</label>}
        <label className="checkbox-row"><input type="checkbox" checked={recent} onChange={event => setRecent(event.target.checked)}/>{t('recentAllowed')}</label>
        <label className="checkbox-row"><input type="checkbox" checked={details.showFollowCounts ?? false}
          onChange={event => setDetails({...details, showFollowCounts:event.currentTarget.checked})}/>{t('profileShareFollowCounts')}</label>
        {current.followCounts && <p className="muted profile-follow">
          {t('profileFollowers', {count:current.followCounts.followers})} · {t('profileFollowing', {count:current.followCounts.following})}
        </p>}
      </fieldset>
      <details className="profile-details">
        <summary>{t('tableSettings')}</summary>
        <div className="form-stack">{children}</div>
      </details>
    </div>
    <div className="profile-editor-save">
      {error && <p className="form-error" role="alert">{error}</p>}
      <p role="status" className="muted">{t(busy ? 'profileSaving' : dirty ? 'profileUnsaved' : 'profileUpToDate')}</p>
      <div className="actions">
        <button type="button" className="quiet-button" disabled={busy} onClick={onCancel}>{t('cancel')}</button>
        <button type="submit" className="button primary" disabled={busy || !dirty || invalidName || invalidInterests}><Check size={17}/>{t('save')}</button>
      </div>
    </div>
  </form>
}

export function ContactProfile({ player, session, openDirect, command, close }: {
  player: Friend; session: SessionView | null; openDirect: () => void; command: RunCommand; close: () => void
}) {
  return <div className="form-stack">
    {session && <ProfileOverview player={player} viewer={session.profile.id} command={command}
      actions={profile => <ContactActions player={profile} session={session} openDirect={openDirect} command={command} close={close}/>}/>}
  </div>
}

function ContactActions({ player, session, openDirect, command, close }: {
  player: SocialProfile; session: SessionView | null; openDirect: () => void; command: RunCommand; close: () => void
}) {
  const { t } = useTranslation()
  const [report, setReport] = useState(false)
  const [pending, setPending] = useState(false)
  const isFriend = session?.friends.some(friend => friend.id === player.id)
  const request = session?.requests.find(item => item.player.id === player.id)
  return <>
    <div className="actions">
      {isFriend ? <button className="button secondary" onClick={openDirect}><Mail size={16}/>{t('directMessage')}</button>
        : (request || player.relationship?.canRequestFriend) && <button className="button secondary" disabled={pending || Boolean(request && !request.incoming)} onClick={() => {
          setPending(true)
          void command({ type: request?.incoming ? 'friend.accept' : 'friend.request', player: player.id }).finally(() => setPending(false))
        }}>{t(request ? request.incoming ? 'friendAccept' : 'requestPending' : 'friendRequest')}</button>}
    </div>
    <details className="profile-details">
      <summary>{t('profileMoreActions')}</summary>
      <div className="actions">
        <BlockButton name={player.nickname} player={player.id} command={async value => { const ok = await command(value); if (ok) close(); return ok }}/>
        <button type="button" className="quiet-button" onClick={() => setReport(true)}>{t('report')}</button>
      </div>
    </details>
    {report && <ReportDialog onClose={() => setReport(false)} onReport={reason => command({ type: 'social.report', player: player.id, reason })}/>}
  </>
}

export function FullContactProfile({playerId, viewer, session, openDirect, command, close}:{
  playerId:string; viewer:string; session:SessionView|null; openDirect:(friend:Friend)=>void; command:RunCommand; close:()=>void
}) {
  const {t}=useTranslation()
  const player=useProfile(playerId,viewer)
  const [following,setFollowing]=useState<boolean>()
  if (player === null) return <p role="status">{t('loading')}</p>
  if (player === false || player.id !== playerId) return <div className="status-panel"><h1>{t('publicProfileUnavailable')}</h1></div>
  const friend=session?.friends.find(value=>value.id===player.id)
  const counts=player.followCounts && {...player.followCounts,followers:player.followCounts.followers
    + Number(following ?? player.relationship?.following ?? false) - Number(player.relationship?.following ?? false)}
  return <FullProfile player={{...player,followCounts:counts}}
    actions={<FollowProfile full player={player} command={command} onFollowChange={setFollowing}/>}
    extras={<>
      <ContactActions player={player} session={session} openDirect={()=>{if(friend)openDirect(friend)}} command={command} close={close}/>
      {player.watchable && <SpectatorPreview player={player.id}/>}
    </>}/>
}

function FullProfile({player,owner=false,actions,privacy,extras,state}:{
  player:SocialProfile; owner?:boolean; actions?:ReactNode; privacy?:ReactNode; extras?:ReactNode; state?:'loading'|'error'
}) {
  const {t}=useTranslation()
  const reduce=useReducedMotion()
  const portfolio=useAvailableGames()
  const {details,statistics,recentStats,followCounts}=player
  const badges=earnedProfileBadges(statistics)
  const publicBadges=owner || details || statistics
  return <motion.article className="full-profile" initial={reduce ? false : {opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{duration:.18}}>
    <header className="full-profile-hero" data-tone={details?.tone ?? 'forest'} data-banner={details?.banner ?? 'linen'}>
      <div className="full-profile-cover">
        <img className="full-profile-art" src="/art/workspace-profile.webp" width="320" height="176" alt=""/>
        <span className="full-profile-portrait"><Avatar animal={player.avatar} appearance={player.avatarStyle} size={104}/></span>
      </div>
      <div className="full-profile-identity">
        {details?.badge && <span className="profile-achievement"><Medal size={16}/>{t(`profileBadge_${details.badge}`)}</span>}
        <h1>{player.nickname}</h1>
        {player.username && <p className="profile-handle">@{player.username}</p>}
        {details?.bio && <p className="full-profile-bio">{details.bio}</p>}
        {followCounts && <p className="full-profile-follows"><UserPlus size={18}/>{t('profileFollowers',{count:followCounts.followers})} · {t('profileFollowing',{count:followCounts.following})}</p>}
      </div>
      {actions && <div className="full-profile-actions">{actions}</div>}
    </header>
    {state ? <p role={state === 'loading' ? 'status' : 'alert'}>{t(state)}</p> : <>
      {(owner || details || statistics) && <div className="full-profile-summary">
        {publicBadges && <section><Medal aria-hidden="true"/><div><h2>{t('profileBadgeSummary')}</h2>
          <p>{badges.length ? badges.map(badge=>t(`profileBadge_${badge}`)).join(' · ') : t('profileNoDetails')}</p></div></section>}
        {(owner || details) && <>
          <section><Pencil aria-hidden="true"/><div><h2>{t('profileInterestSummary')}</h2>
            <p>{details?.interests.join(', ') || t('profileNoDetails')}</p>
            {details?.preferredLanguages.length ? <p>{details.preferredLanguages.map(language=>languageNames[language]).join(', ')}</p> : null}
            {details?.playStyle && <p>{t(`playStyle_${details.playStyle}`)}</p>}
          </div></section>
          <section><Gamepad2 aria-hidden="true"/><div><h2>{t('profileFavorites')}</h2>
            {details?.favorites.length ? <ul className="full-profile-favorites">{details.favorites.map(game=><li key={game}><img src={workspaceGameArt[game]} width="58" height="39" loading="lazy" alt=""/><span>{t(game)}{!portfolio.includes(game) && ` · ${t('profileArchivedGame')}`}</span></li>)}</ul>
              : <p>{t('profileNoDetails')}</p>}</div></section>
        </>}
      </div>}
      <div className="full-profile-content">
        {owner || details || statistics ? <Statistics full statistics={statistics} recent={recentStats}/> : <p className="muted">{t('profileStatsPrivate')}</p>}
        <aside className="full-profile-aside">
          {(owner || recentStats) && <RecentProfileActivity recent={recentStats}/>}
          {privacy}
          {extras && <div className="full-profile-extra">{extras}</div>}
        </aside>
      </div>
    </>}
  </motion.article>
}

function RecentProfileActivity({recent}:{recent?:SocialProfile['recentStats']}) {
  const {t,i18n}=useTranslation()
  const date=new Intl.DateTimeFormat(i18n.language,{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Istanbul'})
  const last=recent?.lastMatch
  return <section className="profile-activity-card">
    <h2><Clock3 size={22}/>{t('profileLatestGame')}</h2>
    {last && recent ? <>
      <div className="profile-activity-row">
        <img src={workspaceGameArt[last.game]} alt="" width="58" height="39" loading="lazy"/>
        <div><strong>{t(last.game)}</strong><time dateTime={new Date(last.time).toISOString()}>{date.format(last.time)}</time></div>
        <span data-outcome={last.result}>{t({completed:'cizgiCompleted',win:'profileWin',loss:'profileLoss',draw:'profileDraw'}[last.result])}</span>
      </div>
      <details className="profile-details">
        <summary>{t('profileRecentActivity')}</summary>
        <ul><li><strong>{t('profileFriendMatches')}</strong><span>{recent.friendMatches}</span></li>
          <li><strong>{t('profileRematches')}</strong><span>{recent.rematches}</span></li></ul>
        <p>{t('profileActivitySince',{date:date.format(recent.since)})}</p>
      </details>
    </> : <p className="muted">{t('profileNoRecent')}</p>}
  </section>
}

function ProfileShare({username}:{username?:string}) {
  const {t}=useTranslation()
  const [notice,setNotice]=useState('')
  if(!username)return null
  const url=new URL('/@'+encodeURIComponent(username),location.origin).href
  async function share() {
    try {
      if(navigator.share) await navigator.share({title:'BiMasa',url})
      else { await navigator.clipboard.writeText(url); setNotice(t('dailyCopied')) }
    } catch(error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setNotice(url)
    }
  }
  return <div><button className="button secondary" type="button" onClick={()=>void share()}><Share2 size={18}/>{t('publicShare')}</button>
    {notice && <p className="profile-share-status" role="status">{notice}</p>}</div>
}
