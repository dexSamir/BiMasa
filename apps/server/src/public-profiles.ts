import {createHash} from 'node:crypto';
import {earnedProfileBadges,type PublicPlayerProfile,type PublicProfileSettings} from '../../../packages/shared/src/index';
import {RuleError} from '../../../packages/game-core/src/index';
import type {SocialData} from './store';

const reserved=new Set(['admin','administrator','bimasa','moderator','moderation','support','help','api','settings','profile','login','logout','account','root','system','security','official','www','null','undefined','deleted']);
export function canonicalUsername(value:string) {
  const name=value.normalize('NFKC').trim().toLowerCase();
  if(!/^[a-z][a-z0-9_]{2,23}$/.test(name) || reserved.has(name) || /^(admin|bimasa|moderator|support)_/.test(name)) throw new RuleError('invalid_username');
  return name;
}
export function savePublicProfile(data:SocialData,player:string,input:PublicProfileSettings) {
  const username=canonicalUsername(input.username);
  const claims=data.usernameClaims??={};
  if(Object.hasOwn(claims,username)&&claims[username]!==player) throw new RuleError('username_unavailable');
  const earned=earnedProfileBadges(data.statistics?.[player]);
  if(input.title&&!earned.includes(input.title)) throw new RuleError('invalid_payload');
  const profiles=data.publicProfiles??={};
  const previous=profiles[player];
  if(previous&&previous.username!==username) claims[previous.username]=null;
  claims[username]=player;
  profiles[player]={username,visible:input.visible,...(input.title&&{title:input.title})};
  return profiles[player];
}
export function publicProfile(data:SocialData,username:string,now:number,viewer?:string):PublicPlayerProfile|null {
  let canonical:string;try{canonical=canonicalUsername(username);}catch{return null;}
  const player=data.usernameClaims?.[canonical];
  if(!player) return null;
  const config=data.publicProfiles?.[player],profile=data.profiles[player],suspension=data.suspensions[player];
  if(!profile||!config?.visible||config.username!==canonical||suspension&&(suspension.until===null||suspension.until>now)) return null;
  if(viewer&&(data.blocks[viewer]?.includes(player)||data.blocks[player]?.includes(viewer))) return null;
  const details=data.profileDetails?.[player],badges=earnedProfileBadges(data.statistics?.[player]);
  return {username:canonical,nickname:profile.nickname,avatar:profile.avatar,avatarStyle:profile.avatarStyle,bio:details?.bio??'',interests:[...(details?.interests??[])],favorites:[...(details?.favorites??[])],badges,
    ...(config.title&&badges.includes(config.title)&&{title:config.title}),banner:details?.banner};
}
const escape=(text:string)=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
export function profileMetadata(html:string,profile:PublicPlayerProfile|null,origin:string) {
  const title=profile?`${profile.nickname} · @${profile.username} · BiMasa`:'BiMasa · Oyun bahane, sohbet şahane.';
  const description=profile?'Aynı masaya oturalım. Oyun bahane, sohbet şahane.':'Arkadaşlarınla oyna, sohbetin tadını çıkar.';
  const image=new URL('/icons/bimasa-512.png',origin).href;
  const url=new URL(profile?`/@${encodeURIComponent(profile.username)}`:'/',origin).href;
  const cleaned=html.replace(/<title>[^<]*<\/title>/,'').replace(/<meta\s+(?:property="og:[^"]+"|name="(?:twitter:[^"]+|description)")[^>]*>/g,'');
  const tags=`<title>${escape(title)}</title><meta name="description" content="${escape(description)}"><meta property="og:type" content="profile"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:image" content="${escape(image)}"><meta property="og:url" content="${escape(url)}"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${escape(title)}"><meta name="twitter:description" content="${escape(description)}"><meta name="twitter:image" content="${escape(image)}"><link rel="canonical" href="${escape(url)}">`;
  return {html:cleaned.replace('</head>',`${tags}</head>`),etag:`"${createHash('sha256').update(tags).digest('hex')}"`};
}
