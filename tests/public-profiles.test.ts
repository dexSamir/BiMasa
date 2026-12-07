import {expect,it} from 'vitest';
import {Store} from '../apps/server/src/store';
import {canonicalUsername,publicProfile,savePublicProfile,profileMetadata} from '../apps/server/src/public-profiles';
import {earnedProfileBadges} from '../packages/shared/src/index';
function fixture(){const data=new Store().data;data.profiles.a={id:'a',nickname:'A <friend>',avatar:'owl',language:'tr'};data.profiles.b={id:'b',nickname:'B',avatar:'fox',language:'tr'};return data;}
it('validates canonical handles, reserves names and retains renamed tombstones',()=>{
 expect(canonicalUsername(' My_Name ')).toBe('my_name');
 for(const name of ['ab','admin','bimasa','support_team','a-b','../secret','a@host'])expect(()=>canonicalUsername(name)).toThrow('invalid_username');
 const data=fixture();savePublicProfile(data,'a',{username:'friend_a',visible:true});
 expect(()=>savePublicProfile(data,'b',{username:'FRIEND_A',visible:true})).toThrow('username_unavailable');
 savePublicProfile(data,'a',{username:'new_name',visible:true});
 expect(publicProfile(data,'friend_a',0)).toBeNull();expect(()=>savePublicProfile(data,'b',{username:'friend_a',visible:true})).toThrow('username_unavailable');
});
it('defaults to private and projects only explicitly public identity fields',()=>{
 const data=fixture();savePublicProfile(data,'a',{username:'friend_a',visible:false});expect(publicProfile(data,'friend_a',0)).toBeNull();
 savePublicProfile(data,'a',{username:'friend_a',visible:true});
 const view=publicProfile(data,'friend_a',0)!;
 expect(view).not.toHaveProperty('id');expect(view).not.toHaveProperty('language');expect(view).not.toHaveProperty('statistics');
 data.blocks.b=['a'];expect(publicProfile(data,'friend_a',0,'b')).toBeNull();
 data.suspensions.a={until:null,reason:'test',created:0};expect(publicProfile(data,'friend_a',0)).toBeNull();
});
it('escapes server-rendered metadata and keeps private previews generic',()=>{
 const data=fixture();savePublicProfile(data,'a',{username:'friend_a',visible:true});
 const html='<html><head><title>Old</title><meta property="og:title" content="Old"></head></html>';
 const rendered=profileMetadata(html,publicProfile(data,'friend_a',0),'https://bimasa.example');
 expect(rendered.html).toContain('A &lt;friend&gt;');expect(rendered.html).not.toContain('A <friend>');expect(rendered.html).toContain('twitter:card');
 expect(profileMetadata(html,null,'https://bimasa.example').html).not.toContain('friend_a');
 const etag=rendered.etag;data.profiles.a!.nickname='Changed';expect(profileMetadata(html,publicProfile(data,'friend_a',0),'https://bimasa.example').etag).not.toBe(etag);
});
it('derives cosmetic achievements idempotently from verified statistics and rejects unearned titles',()=>{
 const stats={goygoy:{played:7,wins:3},kelime:{played:3,wins:3}};
 expect(earnedProfileBadges(stats)).toEqual(['firstMatch','firstWin','regular','goygoyStar','wordsmith']);expect(earnedProfileBadges(stats)).toEqual(earnedProfileBadges(stats));
 const data=fixture();expect(()=>savePublicProfile(data,'a',{username:'friend_a',visible:true,title:'wordsmith'})).toThrow('invalid_payload');
});
