import {motion,useReducedMotion} from 'motion/react'
import {useAvailableGames} from './game-availability'
import { useEffect, useState, type ReactNode } from 'react'
import { ChartNoAxesColumnIncreasing, Check, Dice5, Flame, Layers2, Mail, Medal, Pencil, Trophy, UserPlus } from 'lucide-react'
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
import {PublicProfileSettings} from './PublicProfile'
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
    <div className="profile-banner" aria-hidden="true"><span>BiMasa</span><i/><i/><i/></div>
    <div className="profile-identity-row"><span className="profile-portrait"><Avatar animal={profile.avatar} appearance={profile.avatarStyle} size={64} square/></span>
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

function Statistics({ statistics, recent, compact = false }: {
  statistics: SocialProfile['statistics']; recent?: SocialProfile['recentStats']; compact?:boolean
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
  const creativeCompleted=statistics?.cizgi?.played??0
  const unknown = Math.max(0, totals.played-creativeCompleted - totals.wins - totals.draws - totals.losses)
  const outcomes = [
    {kind:'win', key:'profileWins', count:totals.wins},
    {kind:'draw', key:'profileDraws', count:totals.draws},
    {kind:'loss', key:'profileLosses', count:totals.losses},
    ...(creativeCompleted?[{kind:'completed',key:'cizgiCompleted',count:creativeCompleted}]:[]),
    {kind:'unknown', key:'profileUnknownOutcomes', count:unknown},
  ]
  const rate = (row: {played:number; wins:number}) => row.played ? row.wins / row.played : 0
  const best = bestVerifiedGame(rows)
  const mostPlayed = [...rows].sort((a,b) => b.played-a.played)[0]
  const streak = recent?.winningStreak
  const streakCount = streak ? `${streak.exact ? '' : '≥'}${integer.format(streak.count)}`
    : recent?.lastMatch.result === 'win' ? '≥1' : recent ? '0' : '—'
  const line = (game: GameId, played: number, wins: number) => played
    ? t('profileStatsLine', {matches:played, wins, rate:percentage.format(wins / played)})
    : t('profileStatsNone', {game:t(game)})
  return <section className="profile-statistics">
    <h3>{t('profileStats')}</h3>
    {totals.played > 0 ? <>
      <dl className="profile-metrics">
        <div><dt><ChartNoAxesColumnIncreasing size={14} aria-hidden="true"/>{t('profileVerifiedMatches')}</dt><dd>{integer.format(totals.played)}</dd></div>
        {compact && totals.played>creativeCompleted && <div><dt>{t('profileWins')}</dt><dd>{integer.format(totals.wins)}</dd></div>}
        {totals.played>creativeCompleted&&<div><dt><Trophy size={14} aria-hidden="true"/>{t('profileWinRate')}</dt><dd>{percentage.format(rate({...totals,played:totals.played-creativeCompleted}))}</dd></div>}
        {!compact && streak && totals.played>creativeCompleted && <div><dt><Flame size={14} aria-hidden="true"/>{t('profileStreak')}</dt><dd>{streakCount}</dd></div>}
      </dl>
      <div className="profile-outcomes">
        <div className="profile-outcome-bar" aria-hidden="true">{outcomes.filter(outcome => outcome.count > 0).map(outcome =>
          <span key={outcome.kind} data-outcome={outcome.kind} style={{flexGrow:outcome.count}}/>)}</div>
        <ul aria-label={t('profileOutcomes')}>{outcomes.filter(outcome => outcome.count > 0).map(outcome =>
          <li key={outcome.kind} data-outcome={outcome.kind}><span>{t(outcome.key)}</span><strong>{integer.format(outcome.count)}</strong></li>)}</ul>
      </div>
      {mostPlayed && mostPlayed.played>0 && <p>{t('profileMostPlayed')} · {t(mostPlayed.game)}</p>}
      {best && <p className="profile-best"><Medal size={14} aria-hidden="true"/>{t('profileBestGame', {game:t(best)})}</p>}
      <ul className="profile-game-stats">{rows.map(row => <li key={row.game} data-game={row.game} data-best={best === row.game || undefined}>
        <div>{row.game === 'goygoy' ? <img src="/art/goygoy-icon.svg" width="18" height="18" alt=""/>
          : row.game==='cizgi'?<Pencil size={17} aria-hidden="true"/>:row.game === 'renk' ? <Layers2 size={17} aria-hidden="true"/> : <Dice5 size={17} aria-hidden="true"/>}<strong>{t(row.game)}{!portfolio.includes(row.game)&&<small className="profile-archived">{t('profileArchivedGame')}</small>}</strong></div>
        <span>{row.game==='cizgi'?t('cizgiCompletedCount',{count:row.played}):line(row.game,row.played,row.wins)}</span>
        {row.game!=='cizgi'&&row.played > 0 && <progress value={row.wins} max={row.played} aria-label={`${t(row.game)} · ${t('profileWinRate')}`}/>}
      </li>)}</ul>
      {!compact && recent && <details className="profile-details">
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

function FollowProfile({ player, command }: { player: SocialProfile; command?: RunCommand }) {
  const { t } = useTranslation()
  const relationship = player.relationship
  const [following, setFollowing] = useState(relationship?.following ?? false)
  const [pending, setPending] = useState(false)
  const change = Number(following) - Number(relationship?.following ?? false)
  return <div className="profile-follow">
    {player.followCounts && <span className="muted">
      {t('profileFollowers', {count:player.followCounts.followers + change})} · {t('profileFollowing', {count:player.followCounts.following})}
    </span>}
    {command && (following || relationship?.canFollow) && <button className="quiet-button" type="button" disabled={pending} onClick={() => {
      setPending(true)
      void command({type:following ? 'social.unfollow' : 'social.follow', player:player.id}).then(ok => {
        if (ok) setFollowing(!following)
      }).finally(() => setPending(false))
    }}><UserPlus size={16} aria-hidden="true"/>{t(following ? 'unfollow' : 'follow')}</button>}
  </div>
}

export function ProfilePreferences({ profile, busy, onSave, children }: {
  profile: Profile; busy: boolean
  onSave: (fields: ProfileSave) => Promise<boolean>
  children: ReactNode
}) {
  const {t} = useTranslation()
  const result = useProfile('me', profile.id)
  const [editing, setEditing] = useState(false)
  const [savedDetails, setSavedDetails] = useState<ProfileDetails>()
  const details = savedDetails ?? (result ? result.details : undefined)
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
      <PublicProfileSettings badges={earnedProfileBadges(result.statistics)}/>
      <PushSettings/>
      {editing && <Dialog title={t('profileEditAvatar')} className="avatar-edit-dialog" animated onClose={() => { if (!busy) setEditing(false) }}>
        <ProfileEditor profile={profile} current={{...result, details}} busy={busy} onCancel={() => setEditing(false)}
          onSave={fields => {
            void onSave(fields).then(ok => {
              if (!ok) return
              setSavedDetails(fields.details)
              setEditing(false)
            })
          }}>{children}</ProfileEditor>
      </Dialog>}
    </>}
  </section>
}

function ProfileEditor({ profile, current, onSave, onCancel, busy, children }: {
  profile: Profile; current: SocialProfile; busy: boolean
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
  const tags = interests.split(',').map(value => value.trim()).filter(Boolean)
  const invalidInterests = tags.length > 6 || tags.some(tag => tag.length > 24)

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

  return <form className="form-stack player-profile-form" onSubmit={event => {
    event.preventDefault()
    if (!invalidInterests) onSave({ nickname: nickname.trim(), avatar, avatarStyle:appearance, recentAllowed: recent, details: { ...details, interests: tags } })
  }}>
    <div className="profile-preview">
      <ProfileIdentity profile={{ avatar, avatarStyle:appearance, nickname: nickname.trim() || t('guest') }} tone={details.tone} banner={details.banner} badge={details.badge}/>
      <button type="button" className="button secondary" onClick={() => shuffle()} disabled={busy || locked.length === randomizeFields.length}>
        <Dice5 size={18}/>{t('profileRandomize')}
      </button>
    </div>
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
    <label className="field"><span>{t('nickname')}</span><input value={nickname} onChange={event => setNickname(event.target.value)} minLength={2} maxLength={24} autoComplete="off" required/></label>
    <fieldset><legend>{t('avatars')}</legend>
      <label className="field"><span>{t('avatarCategory')}</span><select value={category} onChange={event => {
        const next = categories.find(value => value === event.currentTarget.value)
        if (next) setCategory(next)
      }}>{categories.map(value => <option key={value} value={value}>{t(`avatarCategory_${value}`)}</option>)}</select></label>
      <div className="avatar-grid profile-avatar-grid">{avatarCategories[category].map(option => <label key={option}>
        <input type="radio" name="avatar" checked={avatar === option} onChange={() => setAvatar(option)}/>
        <Avatar animal={option} appearance={appearance} square/><span>{t(`avatarLabel_${option}`, {defaultValue:t(option)})}</span>
      </label>)}</div>
    </fieldset>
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
        <fieldset><legend>{t('profileFavorites')}</legend><div className="profile-options">{activeGames.map(game => <label key={game} className="checkbox-row">
          <input type="checkbox" checked={details.favorites.includes(game)} onChange={() => setDetails({ ...details, favorites: toggle(details.favorites, game) })}/>{t(game)}
        </label>)}</div></fieldset>
        <label className="field"><span>{t('profilePlayStyle')}</span><select value={details.playStyle ?? ''} onChange={event => setDetails({
          ...details, playStyle: playStyles.find(style => style === event.currentTarget.value),
        })}><option value="">{t('profileAnyStyle')}</option>{playStyles.map(style => <option key={style} value={style}>{t(`playStyle_${style}`)}</option>)}</select></label>
        <label className="field"><span>{t('profileField_tone')}</span><select value={details.tone} onChange={event => {
          const tone = profileTones.find(option => option === event.currentTarget.value)
          if (tone) setDetails({ ...details, tone })
        }}>{profileTones.map(tone => <option key={tone} value={tone}>{t(`profileTone_${tone}`)}</option>)}</select></label>
        <label className="field"><span>{t('profileBanner')}</span><select value={details.banner ?? 'none'} onChange={event => {
          const banner = profileBanners.find(option => option === event.currentTarget.value)
          if (banner) setDetails({...details, banner})
        }}>{profileBanners.map(banner => <option key={banner} value={banner}>{t(`profileBanner_${banner}`)}</option>)}</select></label>
        {earnedProfileBadges(current.statistics).length > 0 && <label className="field"><span>{t('profileBadge')}</span>
          <select value={details.badge ?? ''} onChange={event => {
            const badge = earnedProfileBadges(current.statistics).find(option => option === event.currentTarget.value)
            setDetails({...details, badge})
          }}><option value="">{t('avatarStyle_none')}</option>{earnedProfileBadges(current.statistics).map(badge => <option key={badge} value={badge}>{t(`profileBadge_${badge}`)}</option>)}</select>
        </label>}
      </div>
    </details>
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
    <div className="actions">
      <button type="button" className="quiet-button" disabled={busy} onClick={onCancel}>{t('cancel')}</button>
      <button type="submit" className="button primary" disabled={busy || nickname.trim().length < 2 || invalidInterests}><Check size={17}/>{t('save')}</button>
    </div>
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
    {session && <ProfileOverview player={player} viewer={session.profile.id} command={command} actions={profile => <>
      <div className="actions">
        {isFriend ? <button className="button primary" onClick={openDirect}><Mail size={16}/>{t('directMessage')}</button>
          : (request || profile.relationship?.canRequestFriend) && <button className="button secondary" disabled={Boolean(request && !request.incoming)} onClick={() => {
            void command({ type: request?.incoming ? 'friend.accept' : 'friend.request', player: player.id })
          }}>{t(request ? request.incoming ? 'friendAccept' : 'requestPending' : 'friendRequest')}</button>}
      </div>
      <details className="profile-details">
        <summary>{t('profileMoreActions')}</summary>
        <div className="actions">
          <BlockButton name={player.nickname} player={player.id} command={async value => { const ok = await command(value); if (ok) close(); return ok }}/>
          <button type="button" className="quiet-button" onClick={() => setReport(true)}>{t('report')}</button>
        </div>
      </details>
    </>}/>}
    {report && <ReportDialog onClose={() => setReport(false)} onReport={reason => command({ type: 'social.report', player: player.id, reason })}/>}
  </div>
}
