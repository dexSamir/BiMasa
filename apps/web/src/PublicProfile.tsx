import {PublicProfileMenu} from './PublicProfileMenu';
import {useEffect,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Award,Copy,Download,Globe2,Share2} from 'lucide-react';
import type {PublicPlayerProfile,PublicProfileSettings as Settings} from '@bimasa/shared';
import {Avatar} from './Avatar';
import {serverConfiguration} from './api';
import './profile.css';
import {downloadTextCard} from './moment-card';
import {Button, Notice} from './ui/Reading';
import {workspaceGameArt} from './workspace-art';
export function usePublicProfileSettings() {
  const {t}=useTranslation();
  const [settings,setSettings]=useState<Settings>();
  const [enabled,setEnabled]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    void serverConfiguration().then(async config=>{
      if (controller.signal.aborted || config.features?.publicProfiles !== true) return;
      setEnabled(true);
      const response=await fetch('/api/public-profile/settings',{signal:controller.signal});
      if(!response.ok)throw Error();
      const value=await response.json() as Settings;
      if(!controller.signal.aborted)setSettings(value);
    }).catch(()=>{if(!controller.signal.aborted)setNotice(t('error'))});
    return ()=>controller.abort();
  },[t]);

  async function save(changes:Settings) {
    if(busy)return;
    setBusy(true);setNotice('');
    try {
      const response=await fetch('/api/public-profile/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(changes)});
      const result=await response.json() as Settings&{error?:string};
      if(!response.ok) throw Error(result.error??'error');
      setSettings(result);setNotice(t('publicProfileSaved'));
    }catch(error){setNotice(t(error instanceof Error?error.message:'error',{defaultValue:t('error')}));}
    finally{setBusy(false);}
  }
  return {enabled,settings,busy,notice,save};
}

type SettingsState = ReturnType<typeof usePublicProfileSettings>;

export function PublicProfileSettings({badges=[], state, full=false}:{
  badges?:NonNullable<Settings['title']>[]; state:SettingsState; full?:boolean
}) {
  const {t}=useTranslation();
  const {enabled,settings,busy,notice,save}=state;
  const [draft,setDraft]=useState<Pick<Settings,'username'|'title'>>();
  if(!enabled)return null;
  const username=draft?.username ?? settings?.username ?? '';
  const title=draft ? draft.title : settings?.title;
  const valid=/^[a-zA-Z][a-zA-Z0-9_]{2,23}$/.test(username);

  return <section className={full ? 'profile-privacy-card' : 'public-profile-settings'}>
    {full && <div className="profile-privacy-heading"><h2><Globe2 size={22}/>{t('profilePublicTitle')}</h2>
      <button className="profile-visibility-switch" type="button" role="switch" aria-checked={settings?.visible ?? false}
        aria-label={t('profilePublicTitle')} disabled={busy || !settings?.username}
        onClick={()=>{if(settings)void save({...settings,visible:!settings.visible})}}/>
    </div>}
    {full && <p>{t('profilePublicDescription')}</p>}
    <details className="profile-details">
      <summary>{t(full ? 'profileManagePublic' : 'publicProfile')}</summary><p className="muted">{t('publicProfileHint')}</p><p className="muted">{t('publicVisibilityNotice')}</p>
      {settings&&<form className="form-stack" onSubmit={event=>{
        event.preventDefault();
        const form=new FormData(event.currentTarget);
        void save({username,title,visible:form.get('visible')==='on'});
      }}>
        <label className="field"><span>{t('publicUsername')}</span><input value={username} onChange={event=>setDraft({username:event.target.value,title})}
          minLength={3} maxLength={24} autoComplete="off" pattern="[a-zA-Z][a-zA-Z0-9_]{2,23}" required placeholder="masa_dostu"/></label>
        <label className="checkbox-row"><input key={String(settings.visible)} name="visible" type="checkbox" defaultChecked={settings.visible}/>{t('publicProfileVisible')}</label>
        <label className="field"><span>{t('profileBadge')}</span><select value={title??''}
          onChange={event=>setDraft({username,title:badges.find(badge=>badge===event.target.value)})}>
          <option value="">{t('avatarStyle_none')}</option>
          {badges.map(badge=><option key={badge} value={badge}>{t(`profileBadge_${badge}`)}</option>)}
        </select></label>
        <button className="button secondary" disabled={busy||!valid}>{t('save')}</button>
        {settings.visible&&settings.username&&<a className="quiet-button" href={`/@${encodeURIComponent(settings.username)}`}>@{settings.username}</a>}
      </form>}
    </details>
    {notice&&<p role="status">{notice}</p>}
  </section>;
}
export default function PublicProfile({username}:{username:string}) {
  const {t}=useTranslation();
  const [profile,setProfile]=useState<PublicPlayerProfile|null>();
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    void fetch(`/api/public-profiles/${encodeURIComponent(username)}`,{signal:controller.signal})
      .then(async response=>response.ok ? await response.json() as PublicPlayerProfile : null)
      .then(value=>{if(!controller.signal.aborted)setProfile(value)})
      .catch(()=>{if(!controller.signal.aborted)setProfile(null)});
    return ()=>controller.abort();
  },[username]);
  const url=new URL(`/@${encodeURIComponent(profile?.username??username)}`,location.origin).href;
  async function share(native=false) {
    try{if(native&&navigator.share)await navigator.share({title:profile?.nickname,text:'BiMasa · Oyun bahane, sohbet şahane.',url});else{await navigator.clipboard.writeText(url);setNotice(t('dailyCopied'))}}catch{setNotice(url)}
  }
  return <main id="main" className="site-main public-player-profile">
    {profile === undefined ? <Notice>{t('loading')}</Notice> : profile === null ? <section className="public-unavailable">
      <img src="/art/community-post.svg" width="144" height="101" alt=""/>
      <h1>{t('publicProfileUnavailable')}</h1>
      <Notice>{notice}</Notice>
      <a href="/">BiMasa</a>
    </section> : <article className="public-profile-article" data-banner={profile.banner}>
      <header className="public-profile-cover">
        <div className="profile-banner"><img src="/art/workspace-profile.webp" width="320" height="176" alt=""/></div>
        <div className="public-profile-portrait"><Avatar animal={profile.avatar} appearance={profile.avatarStyle} size={104}/></div>
      </header>
      <div className="public-profile-columns">
        <div className="public-profile-about">
          <div className="public-profile-heading">
            <div><h1>{profile.nickname}</h1><p className="profile-handle">@{profile.username}</p></div>
            <PublicProfileMenu username={profile.username} name={profile.nickname} canBlock={profile.canBlock===true}
              onNotice={setNotice} onBlocked={()=>{setProfile(null);setNotice(t('publicProfileBlocked'))}}/>
          </div>
          {profile.title && <span className="profile-badge">{t(`profileBadge_${profile.title}`)}</span>}
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          {profile.interests.length > 0 && <section>
            <h2>{t('profileInterestSummary')}</h2>
            <ul className="profile-public-interests">{profile.interests.map(interest=><li key={interest}>{interest}</li>)}</ul>
          </section>}
        </div>
        <div className="public-profile-details">
          {profile.favorites.length > 0 && <section>
            <h2>{t('publicFavoriteGames')}</h2>
            <ul className="profile-public-games">{profile.favorites.map(game=><li key={game}>
              <img src={workspaceGameArt[game]} alt="" width="104" height="64"/><strong>{t(game)}</strong>
            </li>)}</ul>
          </section>}
          <section>
            <h2>{t('publicBadges')}</h2>
            {profile.badges.length > 0 ? <ul className="public-badge-collection">{profile.badges.map(badge=><li key={badge}>
              <Award size={16} aria-hidden="true"/>{t(`profileBadge_${badge}`)}
            </li>)}</ul> : <p className="muted">{t('publicBadgesEmpty')}</p>}
          </section>
        </div>
      </div>
      <p className="public-visibility">{t('publicVisibilityNotice')}</p>
      <div className="actions">
        <Button onClick={()=>void share()}><Copy size={16} aria-hidden="true"/>{t('publicCopyLink')}</Button>
        <Button onClick={()=>void share(true)}><Share2 size={16} aria-hidden="true"/>{t('publicShare')}</Button>
        <Button onClick={()=>downloadTextCard({
          heading:'BiMasa · @'+profile.username,
          prompt:profile.nickname,
          caption:profile.title ? t(`profileBadge_${profile.title}`) : 'Oyun bahane, sohbet şahane.',
          filename:'bimasa-profile-'+profile.username+'.png',
        })}><Download size={16} aria-hidden="true"/>{t('dailyDownload')}</Button>
      </div>
      <Notice>{notice}</Notice>
    </article>}
  </main>;
}
