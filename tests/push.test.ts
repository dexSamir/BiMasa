import {expect,it,vi} from 'vitest';
import {Store} from '../apps/server/src/store';
import {defaultPushPreferences,pushAllowed,pushConfigFromEnv,pushService,pushSubscriptionSchema,quietNow,safePushEndpoint} from '../apps/server/src/push';
it('restricts outbound subscription endpoints and validates keys',()=>{
 for(const url of ['http://fcm.googleapis.com/x','https://127.0.0.1/x','https://localhost/x','https://fcm.googleapis.com.evil.test/x','https://user@fcm.googleapis.com/x','https://fcm.googleapis.com:3001/x'])expect(safePushEndpoint(url)).toBe(false);
 expect(safePushEndpoint('https://fcm.googleapis.com/fcm/send/opaque')).toBe(true);
 expect(pushSubscriptionSchema.safeParse({endpoint:'https://fcm.googleapis.com/fcm/send/opaque',keys:{p256dh:'bad',auth:'bad'}}).success).toBe(false);
 expect(pushConfigFromEnv({})).toBeUndefined();expect(()=>pushConfigFromEnv({WEB_PUSH_PUBLIC_KEY:'partial'})).toThrow('matching VAPID');
});
it('handles midnight-crossing quiet hours in the selected timezone',()=>{
 expect(quietNow(defaultPushPreferences,Date.parse('2026-12-06T21:00:00Z'))).toBe(true);
 expect(quietNow(defaultPushPreferences,Date.parse('2026-12-06T12:00:00Z'))).toBe(false);
 expect(quietNow({...defaultPushPreferences,quietStart:8,quietEnd:8},Date.now())).toBe(false);
});
it('enforces blocks, mutual friendship and opted-in activity',()=>{
 const data=new Store().data;for(const id of ['a','b'])data.profiles[id]={id,nickname:id,avatar:'owl',language:'tr'};
 data.follows={a:{b:{active:true,lastNotified:0}}};expect(pushAllowed(data,'b','a','follows',0)).toBe(true);
 expect(pushAllowed(data,'b','a','invites',0)).toBe(false);data.friends={a:['b'],b:['a']};expect(pushAllowed(data,'b','a','invites',0)).toBe(true);
 expect(pushAllowed(data,'b','a','activity',0)).toBe(false);data.friendActivity={b:true};expect(pushAllowed(data,'b','a','activity',0)).toBe(true);
 data.blocks.b=['a'];expect(pushAllowed(data,'b','a','follows',0)).toBe(false);
});
it('deduplicates, rate-limits and sends privacy-preserving encrypted delivery options',async()=>{
 const data=new Store().data,now=Date.parse('2026-12-06T12:00:00Z');
 for(const id of ['a','b'])data.profiles[id]={id,nickname:'private name',avatar:'owl',language:'tr'};
 data.follows={a:{b:{active:true,lastNotified:0}}};
 data.push={subscriptions:{b:[{endpoint:'https://fcm.googleapis.com/fcm/send/opaque',keys:{p256dh:'key',auth:'key'},created:now}]},preferences:{b:{...defaultPushPreferences,enabled:true,follows:true}},receipts:{}};
 const send=vi.fn().mockResolvedValue({}),expire=vi.fn();
 const service=pushService(data,{publicKey:'public',privateKey:'private',subject:'mailto:operator@example.com'},()=>now,expire,send);
 const jobs=service.prepare('b','a','follows','notice1');expect(jobs).toHaveLength(1);expect(service.prepare('b','a','follows','notice1')).toEqual([]);
 service.deliver(jobs);await vi.waitFor(()=>expect(send).toHaveBeenCalledOnce());
 expect(send.mock.calls[0]![1]).not.toContain('private name');expect(send.mock.calls[0]![2]).toMatchObject({TTL:120,vapidDetails:{publicKey:'public'}});
 service.prepare('b','a','follows','notice2');service.prepare('b','a','follows','notice3');expect(service.prepare('b','a','follows','notice4')).toEqual([]);
 service.close();
});
it('removes subscriptions after an expired push endpoint response',async()=>{
 const data=new Store().data,now=Date.parse('2026-12-06T12:00:00Z');for(const id of ['a','b'])data.profiles[id]={id,nickname:id,avatar:'owl',language:'tr'};
 data.follows={a:{b:{active:true,lastNotified:0}}};data.push={subscriptions:{b:[{endpoint:'https://fcm.googleapis.com/x',keys:{p256dh:'x',auth:'x'},created:now}]},preferences:{b:{...defaultPushPreferences,enabled:true,follows:true}},receipts:{}};
 const expired=vi.fn();const service=pushService(data,{publicKey:'public',privateKey:'private',subject:'mailto:operator@example.com'},()=>now,expired,vi.fn().mockRejectedValue({statusCode:410}));
 service.deliver(service.prepare('b','a','follows','1'));await vi.waitFor(()=>expect(expired).toHaveBeenCalledWith('b','https://fcm.googleapis.com/x'));service.close();
});
