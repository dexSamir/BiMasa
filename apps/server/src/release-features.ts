import {RuleError} from '../../../packages/game-core/src/index';
import type {QueueOptions} from '../../../packages/shared/src/index';
export const releaseFeatureKeys=['publicProfiles','kelimeParty','dailyKelime','goygoyWriting','webPush','kelime','cizgi'] as const;
export type ReleaseFeatures=Record<typeof releaseFeatureKeys[number],boolean>;
export const enabledReleaseFeatures:ReleaseFeatures={publicProfiles:true,kelimeParty:true,dailyKelime:true,goygoyWriting:true,webPush:true,kelime:true,cizgi:true};
const names={publicProfiles:'PUBLIC_PROFILES',kelimeParty:'KELIME_PARTY',dailyKelime:'DAILY_KELIME',goygoyWriting:'GOYGOY_WRITING',webPush:'WEB_PUSH',kelime:'KELIME',cizgi:'CIZGI'} as const;
export function releaseFeaturesFromEnv(env:NodeJS.ProcessEnv):ReleaseFeatures {
 return Object.fromEntries(releaseFeatureKeys.map(key=>{
  const value=env[`BIMASA_FEATURE_${names[key]}`];
  if(value!==undefined&&!['true','false'].includes(value))throw Error(`BIMASA_FEATURE_${names[key]} must be true or false`);
  return [key,value===undefined?(!['kelime','cizgi'].includes(key)&&env.NODE_ENV!=='production'):value==='true'];
 })) as ReleaseFeatures;
}
export function requireReleasedMode(features:ReleaseFeatures,options:Pick<QueueOptions,'game'|'kelime'|'goygoyMode'>) {
 if(options.game==='kelime'&&!features.kelime || options.game==='cizgi'&&!features.cizgi)throw new RuleError('feature_disabled');
 if(options.game==='kelime'&&options.kelime?.mode==='party'&&!features.kelimeParty ||
  options.game==='goygoy'&&options.goygoyMode==='writing'&&!features.goygoyWriting)throw new RuleError('feature_disabled');
}
