import {PublicProfileMenu} from './PublicProfileMenu';
import {useEffect,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {Copy,Download,Share2} from 'lucide-react';
import type {PublicPlayerProfile,PublicProfileSettings as Settings} from '@bimasa/shared';
import {Avatar} from './Avatar';
import './profile.css';
import {downloadTextCard} from './moment-card';
export function PublicProfileSettings({badges=[]}:{badges?:NonNullable<Settings['title']>[]}) {
  const {t}=useTranslation();
  const [settings,setSettings]=useState<Settings>();
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  useEffect(()=>{const controller=new AbortController();void fetch('/api/public-profile/settings',{signal:controller.signal}).then(async response=>{if(!response.ok)throw Error();return response.json() as Promise<Settings>}).then(setSettings).catch(()=>{if(!controller.signal.aborted)setNotice(t('error'))});return ()=>controller.abort()},[t]);
  async function save() {
    if(!settings||busy)return;setBusy(true);setNotice('');
    try {
      const response=await fetch('/api/public-profile/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)});
      const result=await response.json() as Settings&{error?:string};
      if(!response.ok) throw Error(result.error??'error');
      setSettings(result);setNotice(t('publicProfileSaved'));
    }catch(error){setNotice(t(error instanceof Error?error.message:'error',{defaultValue:t('error')}));}
    finally{setBusy(false);}
  }
  return <details className="profile-details public-profile-settings"><summary>{t('publicProfile')}</summary><p className="muted">{t('publicProfileHint')}</p><p className="muted">{t('publicVisibilityNotice')}</p>{settings&&<div className="form-stack"><label className="field"><span>{t('publicUsername')}</span><input value={settings.username} onChange={event=>setSettings({...settings,username:event.target.value})} minLength={3} maxLength={24} autoComplete="off" pattern="[a-zA-Z][a-zA-Z0-9_]{2,23}" placeholder="masa_dostu"/></label><label className="checkbox-row"><input type="checkbox" checked={settings.visible} onChange={event=>setSettings({...settings,visible:event.target.checked})}/>{t('publicProfileVisible')}</label><label className="field"><span>{t('profileBadge')}</span><select value={settings.title??''} onChange={event=>setSettings({...settings,title:badges.find(badge=>badge===event.target.value)})}><option value="">{t('avatarStyle_none')}</option>{badges.map(badge=><option key={badge} value={badge}>{t(`profileBadge_${badge}`)}</option>)}</select></label><button className="button secondary" type="button" disabled={busy||!settings.username} onClick={()=>void save()}>{t('save')}</button>{settings.visible&&settings.username&&<a className="quiet-button" href={`/@${encodeURIComponent(settings.username)}`}>@{settings.username}</a>}</div>}{notice&&<p role="status">{notice}</p>}</details>;
}
export default function PublicProfile({username}:{username:string}) {
  const {t}=useTranslation();
  const [profile,setProfile]=useState<PublicPlayerProfile|null>();
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    void fetch(`/api/public-profiles/${encodeURIComponent(username)}`,{signal:controller.signal}).then(async response=>response.ok?await response.json() as PublicPlayerProfile:null).then(setProfile).catch(()=>{if(!controller.signal.aborted)setProfile(null)});
    return ()=>controller.abort();
  },[username]);
  const url=new URL(`/@${encodeURIComponent(profile?.username??username)}`,location.origin).href;
  async function share(native=false) {
    try{if(native&&navigator.share)await navigator.share({title:profile?.nickname,text:'BiMasa · Oyun bahane, sohbet şahane.',url});else{await navigator.clipboard.writeText(url);setNotice(t('dailyCopied'))}}catch{setNotice(url)}
  }
  return <main id="main" className="site-main public-player-profile">{profile===undefined?<p role="status">{t('loading')}</p>:profile===null?<><h1>{t('publicProfileUnavailable')}</h1><p role="status">{notice}</p><a href="/">BiMasa</a></>:<article className="profile-overview" data-banner={profile.banner}><header><Avatar animal={profile.avatar} appearance={profile.avatarStyle} size={96} square/><div><p className="eyebrow">BiMasa · @{profile.username}</p><h1>{profile.nickname}</h1>{profile.title&&<span className="profile-badge">{t(`profileBadge_${profile.title}`)}</span>}</div><PublicProfileMenu username={profile.username} name={profile.nickname} canBlock={profile.canBlock===true} onNotice={setNotice} onBlocked={()=>{setProfile(null);setNotice(t('publicProfileBlocked'))}}/></header><p className="muted">{t('publicVisibilityNotice')}</p>{profile.bio&&<p className="profile-bio">{profile.bio}</p>}<div className="profile-public-interests">{profile.interests.map(interest=><span key={interest}>{interest}</span>)}</div>{profile.favorites.length>0&&<section><h2>{t('publicFavoriteGames')}</h2><div className="profile-public-games">{profile.favorites.map(game=><div key={game}><img src={`/art/${game}.svg`} alt="" width="180" height="85"/><strong>{t(game)}</strong></div>)}</div></section>}<section><h2>{t('publicBadges')}</h2><ul className="public-badge-collection">{profile.badges.map(badge=><li key={badge}>✦ {t(`profileBadge_${badge}`)}</li>)}</ul>{!profile.badges.length&&<p className="muted">{t('publicBadgesEmpty')}</p>}</section><div className="actions"><button className="button secondary" onClick={()=>void share()}><Copy size={16}/>{t('publicCopyLink')}</button><button className="button secondary" onClick={()=>void share(true)}><Share2 size={16}/>{t('publicShare')}</button><button className="button secondary" onClick={()=>downloadTextCard({heading:'BiMasa · @'+profile.username,prompt:profile.nickname,caption:profile.title?t(`profileBadge_${profile.title}`):'Oyun bahane, sohbet şahane.',filename:'bimasa-profile-'+profile.username+'.png'})}><Download size={16}/>{t('dailyDownload')}</button></div><p role="status">{notice}</p></article>}</main>;
}
